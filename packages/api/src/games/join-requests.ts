import type { DbClient, DbTx } from "@repo/db";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

import {
  gameJoinRequests,
  GameJoinRequestStatusEnum,
  groupMembers,
  groups,
  ratings,
  type GroupJoinRequestHeldSeat,
} from "@repo/db";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { type db } from "#src/db";
import {
  assertGameOrganizer,
  type GameRow,
  isGroupMember,
  isRegistrationOpen,
  lockGameForAdmit,
  requireGame,
  userClearedToJoin,
} from "#src/games/access";
import { admit } from "#src/games/admit";
import { isPoolDrawPosted } from "#src/games/assert-pool-draw-not-posted";
import { userAlreadyOnGame } from "#src/games/helpers/user-already-on-game";
import { userAlreadyWaitlisted } from "#src/games/helpers/user-already-waitlisted";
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
import {
  displayedLevelTenthsForUser,
  userAllowedByLevelRange,
} from "#src/games/user-allowed-by-level-range";
import { isBlockedFromGroup } from "#src/groups/helpers/is-blocked-from-group";
import { markPendingGroupJoinRequestApproved } from "#src/groups/helpers/mark-pending-group-join-request-approved";
import { notifyGroupJoined } from "#src/notifications/notify-group-joined";
import { notifyGameJoinRequested } from "#src/notifications/notify-requests";
import { readTembaLevelView } from "#src/ratings/level-confirmed";

type DbOrTx = DbClient | DbTx;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type GameJoinRequestRow = typeof gameJoinRequests.$inferSelect;

/** What the requester asked for, so approval seats them as their own door would have. */
export type GameJoinAsk = {
  heldSeat?: GroupJoinRequestHeldSeat | null;
  preferredSide?: "left" | "right" | null;
  partnerUserId?: string | null;
  inviteLinkId?: string | null;
  joinGroup?: boolean | null;
};

export function asJoinRequestStatus(status: string) {
  if (status === "approved" || status === "rejected") {
    return status;
  }
  return "pending" as const;
}

function askColumns(ask: GameJoinAsk) {
  return {
    heldSeat: ask.heldSeat ?? null,
    preferredSide: ask.preferredSide ?? null,
    partnerUserId: ask.partnerUserId ?? null,
    inviteLinkId: ask.inviteLinkId ?? null,
    joinGroup: ask.joinGroup ?? null,
  };
}

/**
 * The approval gate on a self-serve door (ADR-0121). Returns null when the
 * User may take the seat now. Otherwise it writes their Game join request,
 * or refreshes the one already waiting with what they ask for this time, and
 * returns it. The Level range is its own request and is asked first.
 */
export async function askToJoinIfApprovalRequired(
  database: Tx,
  args: {
    game: GameRow;
    userId: string;
    ask: GameJoinAsk;
    locale?: Locale;
  },
): Promise<{ id: string } | null> {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const { game, ask } = args;
  if (await userClearedToJoin(database, game, args.userId)) {
    return null;
  }
  if (!(await userAllowedByLevelRange(database, game, args.userId))) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).level.rangeOutside,
    });
  }
  if (
    ask.partnerUserId &&
    !(await userAllowedByLevelRange(database, game, ask.partnerUserId))
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).level.rangePartner,
    });
  }

  const existing = await database.query.gameJoinRequests.findFirst({
    where: and(
      eq(gameJoinRequests.gameId, game.id),
      eq(gameJoinRequests.userId, args.userId),
    ),
    columns: { id: true, status: true },
  });
  const now = new Date();
  if (existing?.status === "pending") {
    await database
      .update(gameJoinRequests)
      .set({ ...askColumns(ask), updatedAt: now })
      .where(eq(gameJoinRequests.id, existing.id));
    return { id: existing.id };
  }
  const [request] = existing
    ? await database
        .update(gameJoinRequests)
        .set({
          ...askColumns(ask),
          status: GameJoinRequestStatusEnum.PENDING,
          decidedBy: null,
          createdAt: now,
          updatedAt: now,
        })
        .where(eq(gameJoinRequests.id, existing.id))
        .returning({ id: gameJoinRequests.id })
    : await database
        .insert(gameJoinRequests)
        .values({
          gameId: game.id,
          userId: args.userId,
          status: GameJoinRequestStatusEnum.PENDING,
          ...askColumns(ask),
        })
        .returning({ id: gameJoinRequests.id });
  if (!request) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create Game join request",
    });
  }
  await notifyGameJoinRequested(database, {
    game,
    requesterUserId: args.userId,
  });
  return request;
}

export async function requirePendingGameJoinRequest(
  database: DbOrTx,
  requestId: string,
  actorUserId: string,
  action: "approve" | "reject",
  locale: Locale = DEFAULT_LOCALE,
) {
  const request = await database.query.gameJoinRequests.findFirst({
    where: eq(gameJoinRequests.id, requestId),
  });
  if (!request) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).game.errors.joinRequestNotFound,
    });
  }
  const game = await requireGame(database, request.gameId, locale);
  await assertGameOrganizer(database, game, actorUserId, locale);
  if (game.cancelledAt) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.joinRequestClosed[action],
    });
  }
  if (request.status !== "pending") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.joinRequestNotPending,
    });
  }
  return { request, game };
}

/**
 * A request that came through the Game's Invite link also opens the Group
 * door, as the link would have: the approver is a Group approver of a Group
 * Game. False when the requester may not be seated: blocked from the Group,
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
  for (const userId of pair) {
    if (!(await userAllowedByLevelRange(tx, args.game, userId))) {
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
export async function seatApprovedJoinRequest(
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

/** The viewer's own standing on a Game that requires approval, for its details and Invite link screens. */
export async function viewerJoinApprovalFields(
  database: DbOrTx,
  game: GameRow,
  userId: string,
) {
  const request = await database.query.gameJoinRequests.findFirst({
    where: and(
      eq(gameJoinRequests.gameId, game.id),
      eq(gameJoinRequests.userId, userId),
    ),
    columns: { id: true, status: true },
  });
  return {
    requiresApproval: game.requiresApproval,
    /** Joining sends a Game join request instead of taking the seat. */
    viewerNeedsApproval: !(await userClearedToJoin(database, game, userId)),
    joinRequest:
      request && request.status !== "approved"
        ? { id: request.id, status: asJoinRequestStatus(request.status) }
        : null,
  };
}

/** The Game join requests waiting on a Game, oldest first, as its Organizers read them. */
export async function listGameJoinRequests(database: DbOrTx, game: GameRow) {
  const rows = await database.query.gameJoinRequests.findMany({
    where: and(
      eq(gameJoinRequests.gameId, game.id),
      eq(gameJoinRequests.status, GameJoinRequestStatusEnum.PENDING),
    ),
    with: {
      user: { columns: { id: true, name: true, image: true } },
      partner: { columns: { id: true, name: true } },
      inviteLink: {
        columns: { id: true },
        with: { createdBy: { columns: { id: true, name: true } } },
      },
    },
    orderBy: (table, { asc }) => [asc(table.createdAt), asc(table.id)],
  });
  const ratingSport = game.sport === "football" ? "football" : "padel";
  return Promise.all(
    rows.map(async (row) => {
      const rating = await database.query.ratings.findFirst({
        where: and(
          eq(ratings.userId, row.userId),
          eq(ratings.sport, ratingSport),
        ),
      });
      return {
        id: row.id,
        createdAt: row.createdAt,
        user: row.user,
        partner: row.partner,
        invitedBy: row.inviteLink?.createdBy ?? null,
        levelTenths: await displayedLevelTenthsForUser(
          database,
          row.userId,
          game.sport,
        ),
        provisional: rating
          ? (await readTembaLevelView(database, rating)).provisional
          : false,
        heldSeat: row.heldSeat,
      };
    }),
  );
}
