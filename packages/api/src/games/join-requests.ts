import type { DbClient, DbTx } from "@repo/db";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

import {
  gameJoinRequests,
  GameJoinRequestStatusEnum,
  ratings,
  type GroupJoinRequestHeldSeat,
} from "@repo/db";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { type db } from "#src/db";
import {
  type GameRow,
  isGameOrganizer,
  lockGameForAdmit,
  userClearedToJoin,
} from "#src/games/access";
import {
  clearJoinRequestVotes,
  joinRequestTally,
  joinRequestVoteFor,
  votersOnJoinRequest,
} from "#src/games/join-request-votes";
import {
  displayedLevelTenthsForUser,
  userAllowedByLevelRange,
} from "#src/games/user-allowed-by-level-range";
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
 * User, and the partner they name, may take the seat now: approval is each
 * player's, so a cleared caller does not bring an unapproved partner in.
 * Otherwise it writes their Game join request,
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
  const partyUserIds = ask.partnerUserId
    ? [args.userId, ask.partnerUserId]
    : [args.userId];
  const cleared = await Promise.all(
    partyUserIds.map((userId) => userClearedToJoin(database, game, userId)),
  );
  if (cleared.every(Boolean)) {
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
    columns: { id: true, status: true, partnerUserId: true },
  });
  const now = new Date();
  // The votes given so far were for the last ask: another request, or another pair.
  if (
    existing &&
    (existing.status !== "pending" ||
      existing.partnerUserId !== (ask.partnerUserId ?? null))
  ) {
    await clearJoinRequestVotes(database, existing.id);
  }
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
  const voters = await votersOnJoinRequest(database, game, {
    userId: args.userId,
    inviteLinkId: ask.inviteLinkId ?? null,
    joinGroup: ask.joinGroup ?? null,
  });
  await notifyGameJoinRequested(database, {
    game,
    requesterUserId: args.userId,
    voterUserIds: voters.map((voter) => voter.id),
  });
  return request;
}

/**
 * The waiting request, for someone who may answer it: an Organizer, who
 * decides, or a registered player, who votes. Locks the Game, so the votes
 * and decisions on its requests are counted one after another.
 */
export async function requirePendingGameJoinRequest(
  database: Tx,
  requestId: string,
  actorUserId: string,
  action: "approve" | "reject",
  locale: Locale = DEFAULT_LOCALE,
): Promise<{
  request: GameJoinRequestRow;
  game: GameRow;
  decidesAs: "organizer" | "player";
}> {
  const errors = messagesFor(locale).game.errors;
  const findRequest = () =>
    database.query.gameJoinRequests.findFirst({
      where: eq(gameJoinRequests.id, requestId),
    });
  const found = await findRequest();
  if (!found) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: errors.joinRequestNotFound,
    });
  }
  const game = await lockGameForAdmit(database, found.gameId, locale);
  const request = await findRequest();
  if (!request) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: errors.joinRequestNotFound,
    });
  }
  const organizes = await isGameOrganizer(database, game, actorUserId);
  if (!organizes) {
    const voters = await votersOnJoinRequest(database, game, request);
    if (!voters.some((voter) => voter.id === actorUserId)) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: errors.organizerOnly,
      });
    }
  }
  if (game.cancelledAt) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: errors.joinRequestClosed[action],
    });
  }
  if (request.status !== "pending") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: errors.joinRequestNotPending,
    });
  }
  return { request, game, decidesAs: organizes ? "organizer" : "player" };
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
    // With approval off the join action is back, so a request left waiting is not the viewer's standing.
    joinRequest:
      game.requiresApproval && request && request.status !== "approved"
        ? { id: request.id, status: asJoinRequestStatus(request.status) }
        : null,
  };
}

/** The Game join requests waiting on a Game, oldest first, as its Organizers and registered players read them. */
export async function listGameJoinRequests(
  database: DbOrTx,
  game: GameRow,
  viewerUserId: string,
) {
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
        vote: joinRequestVoteFor(
          await joinRequestTally(database, game, row),
          viewerUserId,
        ),
      };
    }),
  );
}
