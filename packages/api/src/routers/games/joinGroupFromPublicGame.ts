import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import {
  groupJoinRequests,
  GroupJoinRequestStatusEnum,
  groupMembers,
} from "@repo/db";

import type { PublicGameJoinOutcome } from "@repo/domain/game-audience";
import { isSeatHoldLive } from "@repo/domain/invites";
import { messagesFor } from "@repo/i18n/messages";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  isRegistrationOpen,
  requireGame,
  userClearedToJoin,
  type GameRow,
} from "#src/games/access";
import {
  gameInviteGroupJoinMode,
  type GameInviteLinkGroupRow,
} from "#src/games/invite-link-group";
import {
  loadPublicDoorGroup,
  publicSeatHoldExpiry,
} from "#src/games/public-door";
import { seatRequesterOnGame } from "#src/games/seat-holds";
import { markPendingGroupJoinRequestApproved } from "#src/groups/helpers/mark-pending-group-join-request-approved";
import { notifyGroupJoined } from "#src/notifications/notify-group-joined";
import { notifyGroupJoinRequested } from "#src/notifications/notify-requests";

type DbClient = typeof db;

export type JoinGroupFromPublicGameArgs = {
  gameId: string;
  userId: string;
  /** Join the group and play: also ask for a seat on this Game. */
  takeSeat: boolean;
  locale?: Locale;
  now?: Date;
};

/**
 * Join straight away: the new player is a member at once, and seated where
 * they asked to play. Best effort, as an approved Seat hold is: any vacant
 * seat, a full Game's Waitlist, and no seat where the Level range or Game
 * approval still stands between them and one.
 */
async function joinStraightAway(
  database: DbClient,
  game: GameRow,
  group: GameInviteLinkGroupRow,
  args: JoinGroupFromPublicGameArgs,
  locale: Locale,
  now: Date,
): Promise<PublicGameJoinOutcome> {
  const seat = await database.transaction(async (tx) => {
    await tx
      .insert(groupMembers)
      .values({ groupId: group.id, userId: args.userId });
    await notifyGroupJoined(tx, { group, joinerUserId: args.userId });
    await markPendingGroupJoinRequestApproved(tx, {
      groupId: group.id,
      userId: args.userId,
      decidedBy: args.userId,
    });
    if (!args.takeSeat || !(await userClearedToJoin(tx, game, args.userId))) {
      return null;
    }
    const outcome = await seatRequesterOnGame(tx, {
      gameId: game.id,
      userId: args.userId,
      heldSeat: null,
      approverUserId: args.userId,
      locale,
      now,
    });
    return outcome === "registered" || outcome === "waitlisted"
      ? outcome
      : null;
  });
  return { outcome: "joined", groupId: group.id, seat };
}

/**
 * The Group door of a Group's Game shown in Public (ADR-0122): a new player
 * takes a seat by joining the Group. Where the Game asks first, this sends a
 * Group join request from Public, with a Seat hold when they asked to play;
 * where it lets them in straight away, they join and are seated. Either
 * request names the Game, so it waits in that Game's Requests queue.
 */
export async function joinGroupFromPublicGame(
  database: DbClient,
  args: JoinGroupFromPublicGameArgs,
): Promise<PublicGameJoinOutcome> {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
  const game = await requireGame(database, args.gameId, locale);
  const group = game.cancelledAt
    ? null
    : await loadPublicDoorGroup(database, game);
  if (!group) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).publicGames.errors.notShownInPublic,
    });
  }
  const { mode, pending } = await gameInviteGroupJoinMode(
    database,
    group,
    args.userId,
  );
  if (mode === "member") {
    return { outcome: "already_member", groupId: group.id };
  }
  if (mode === "blocked") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).group.errors.cannotJoin,
    });
  }
  if (args.takeSeat && !isRegistrationOpen(game, now)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.notOpen,
    });
  }

  if (!game.newPlayersAsk) {
    return joinStraightAway(database, game, group, args, locale, now);
  }

  const holdsThisSeat =
    pending?.heldGameId === game.id &&
    isSeatHoldLive(pending.seatHeldUntil, now);
  if (pending && holdsThisSeat && !args.takeSeat) {
    return {
      outcome: "requested",
      groupId: group.id,
      requestId: pending.id,
      holdsSeat: true,
    };
  }
  const existing =
    pending ??
    (await database.query.groupJoinRequests.findFirst({
      where: and(
        eq(groupJoinRequests.groupId, group.id),
        eq(groupJoinRequests.userId, args.userId),
      ),
    }));
  const details = {
    status: GroupJoinRequestStatusEnum.PENDING,
    decidedBy: null,
    source: "public_game" as const,
    invitedBy: null,
    heldGameId: game.id,
    seatHeldUntil: args.takeSeat ? publicSeatHoldExpiry(game, now) : null,
    heldSeat: null,
  };
  const request = await database.transaction(async (tx) => {
    const [row] = existing
      ? await tx
          .update(groupJoinRequests)
          .set({
            ...details,
            ...(pending ? {} : { note: null }),
            updatedAt: now,
          })
          .where(eq(groupJoinRequests.id, existing.id))
          .returning()
      : await tx
          .insert(groupJoinRequests)
          .values({ groupId: group.id, userId: args.userId, ...details })
          .returning();
    if (!row) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to create join request",
      });
    }
    if (!pending || (args.takeSeat && !holdsThisSeat)) {
      await notifyGroupJoinRequested(tx, {
        group,
        requesterUserId: args.userId,
        gameId: game.id,
      });
    }
    return row;
  });
  return {
    outcome: "requested",
    groupId: group.id,
    requestId: request.id,
    holdsSeat: args.takeSeat,
  };
}

export const joinGroupFromPublicGameProcedure = protectedProcedure
  .input(z.object({ gameId: z.string().uuid(), takeSeat: z.boolean() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return joinGroupFromPublicGame(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      takeSeat: input.takeSeat,
      locale: ctx.locale,
    });
  });
