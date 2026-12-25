import { TRPCError } from "@trpc/server";
import type { Locale } from "@repo/i18n/locale";
import { asc, and, eq } from "drizzle-orm";

import {
  gameJoinRequests,
  GameJoinRequestStatusEnum,
  groupMembers,
  groups,
} from "@repo/db";

import { type db } from "#src/db";
import {
  type GameRow,
  isGameOrganizer,
  isGroupMember,
  isRegistrationOpen,
  lockGameForAdmit,
} from "#src/games/access";
import { admit } from "#src/games/admit";
import { isPoolDrawPosted } from "#src/games/assert-pool-draw-not-posted";
import { userAlreadyOnGame } from "#src/games/helpers/user-already-on-game";
import { userAlreadyWaitlisted } from "#src/games/helpers/user-already-waitlisted";
import {
  joinRequestTally,
  joinVotePassed,
} from "#src/games/join-request-votes";
import type { GameJoinRequestRow } from "#src/games/join-requests";
import { upsertApprovedLevelRangeWaiver } from "#src/games/level-range-requests";
import {
  type HeldSeatOutcome,
  seatRequesterOnGame,
} from "#src/games/seat-holds";
import {
  assertFullyVacantSide,
  firstFullyVacantSideIndex,
  remainingCapacity,
} from "#src/games/seats";
import { userAllowedByLevelRange } from "#src/games/user-allowed-by-level-range";
import { isBlockedFromGroup } from "#src/groups/helpers/is-blocked-from-group";
import { markPendingGroupJoinRequestApproved } from "#src/groups/helpers/mark-pending-group-join-request-approved";
import { notifyGroupJoined } from "#src/notifications/notify-group-joined";
import { notifyGameJoinDecided } from "#src/notifications/notify-requests";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A request that came through the Game's Invite link also opens the Group
 * door, as the link would have: the approver is a Group approver of a Group
 * Game, or the players on a Group the link opens by itself (ADR-0127). False when the requester may not be seated: blocked from the Group,
 * or outside it on a private Game with no link behind the request.
 */
async function openGroupDoorOnApproval(
  database: Tx,
  game: GameRow,
  request: GameJoinRequestRow,
  approverUserId: string,
) {
  if (
    !game.groupId ||
    (await isGroupMember(database, game.groupId, request.userId))
  ) {
    return true;
  }
  if (request.joinGroup === false && game.isPublic) {
    return true;
  }
  if (await isBlockedFromGroup(database, game.groupId, request.userId)) {
    return game.isPublic;
  }
  if (!request.inviteLinkId) {
    return game.isPublic;
  }
  const group = await database.query.groups.findFirst({
    where: eq(groups.id, game.groupId),
    columns: { id: true, createdBy: true },
  });
  if (!group) {
    return false;
  }
  await database
    .insert(groupMembers)
    .values({ groupId: group.id, userId: request.userId });
  await notifyGroupJoined(database, { group, joinerUserId: request.userId });
  await markPendingGroupJoinRequestApproved(database, {
    groupId: group.id,
    userId: request.userId,
    decidedBy: approverUserId,
  });
  return true;
}

/** A pair is never waitlisted: with no fully vacant side left the approval stands and seats nobody. */
async function seatRequesterPair(
  tx: Tx,
  args: {
    game: GameRow;
    request: GameJoinRequestRow;
    partnerUserId: string;
    approverUserId: string;
    locale: Locale;
    now: Date;
  },
): Promise<HeldSeatOutcome> {
  const { request, partnerUserId, locale, now } = args;
  const pair = [request.userId, partnerUserId] as const;
  const waivesLevelRange = await isGameOrganizer(
    tx,
    args.game,
    args.approverUserId,
  );
  for (const userId of pair) {
    if (
      waivesLevelRange &&
      !(await userAllowedByLevelRange(tx, args.game, userId))
    ) {
      await upsertApprovedLevelRangeWaiver(tx, {
        gameId: args.game.id,
        userId,
        decidedBy: args.approverUserId,
      });
    }
  }
  try {
    return await tx.transaction(async (savepoint) => {
      const game = await lockGameForAdmit(savepoint, args.game.id, locale);
      for (const userId of pair) {
        if (
          (await userAlreadyOnGame(savepoint, game.id, userId)) ||
          (await userAlreadyWaitlisted(savepoint, game.id, userId))
        ) {
          return "lapsed";
        }
      }
      if ((await remainingCapacity(savepoint, game)) < 2) {
        return "lapsed";
      }
      const held =
        request.heldSeat?.kind === "position" ? request.heldSeat : null;
      let sideIndex = held?.sideIndex ?? null;
      if (sideIndex != null) {
        try {
          await assertFullyVacantSide(savepoint, game, sideIndex, locale);
        } catch (error) {
          if (!(error instanceof TRPCError)) {
            throw error;
          }
          sideIndex = null;
        }
      }
      sideIndex ??= await firstFullyVacantSideIndex(savepoint, game);
      if (sideIndex == null) {
        return "lapsed";
      }
      const admitted = await admit(savepoint, {
        game,
        door: "register",
        party: {
          kind: "pair",
          userIds: pair,
          sideIndex,
          callerPosition: held?.position === "right" ? "right" : "left",
        },
        now,
        locale,
      });
      return admitted.ok ? "registered" : "lapsed";
    });
  } catch (error) {
    if (error instanceof TRPCError) {
      return "lapsed";
    }
    throw error;
  }
}

/**
 * Seats an approved requester as their own door would have. Best effort: a
 * seat that went meanwhile falls back to any vacant one, a full Game to its
 * Waitlist, and a refusal leaves the approval standing, so the requester may
 * still take a seat themselves.
 */
async function seatApprovedJoinRequest(
  tx: Tx,
  args: {
    game: GameRow;
    request: GameJoinRequestRow;
    approverUserId: string;
    locale: Locale;
    now: Date;
  },
): Promise<HeldSeatOutcome> {
  const { game, request, approverUserId, locale, now } = args;
  if (!isRegistrationOpen(game, now) || isPoolDrawPosted(game)) {
    return "lapsed";
  }
  if (!(await openGroupDoorOnApproval(tx, game, request, approverUserId))) {
    return "lapsed";
  }
  if (request.partnerUserId) {
    return seatRequesterPair(tx, {
      game,
      request,
      partnerUserId: request.partnerUserId,
      approverUserId,
      locale,
      now,
    });
  }
  return seatRequesterOnGame(tx, {
    gameId: game.id,
    userId: request.userId,
    heldSeat: request.heldSeat,
    preferredSide: request.preferredSide,
    approverUserId,
    locale,
    now,
  });
}

/** Approves a waiting Game join request, seats its requester and tells them who decided. */
export async function approveGameJoinRequest(
  tx: Tx,
  args: {
    game: GameRow;
    request: GameJoinRequestRow;
    approverUserId: string;
    locale: Locale;
    now: Date;
  },
): Promise<HeldSeatOutcome> {
  const { game, request, approverUserId, now } = args;
  const [updated] = await tx
    .update(gameJoinRequests)
    .set({
      status: GameJoinRequestStatusEnum.APPROVED,
      decidedBy: approverUserId,
      updatedAt: now,
    })
    .where(eq(gameJoinRequests.id, request.id))
    .returning();
  if (!updated) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to approve Game join request",
    });
  }
  const outcome = await seatApprovedJoinRequest(tx, args);
  await notifyGameJoinDecided(tx, {
    game,
    requesterUserId: request.userId,
    deciderUserId: approverUserId,
    approved: true,
  });
  return outcome;
}

/**
 * Counts the votes again after a player left the Game: the players still
 * registered may all have approved already (ADR-0127). Each approval may seat
 * a new voter, so every request is counted on the roster it finds.
 */
export async function recountJoinRequestVotes(
  tx: Tx,
  args: { game: GameRow; locale: Locale; now: Date },
) {
  const { game } = args;
  if (!isRegistrationOpen(game, args.now)) {
    return;
  }
  const pending = await tx.query.gameJoinRequests.findMany({
    where: and(
      eq(gameJoinRequests.gameId, game.id),
      eq(gameJoinRequests.status, GameJoinRequestStatusEnum.PENDING),
    ),
    orderBy: (table) => [asc(table.createdAt), asc(table.id)],
  });
  for (const request of pending) {
    const tally = await joinRequestTally(tx, game, request);
    if (tally?.lastApproverId && joinVotePassed(tally)) {
      await approveGameJoinRequest(tx, {
        ...args,
        request,
        approverUserId: tally.lastApproverId,
      });
    }
  }
}
