import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { MatchStatusEnum, matches, matchSets } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { isGameOrganizer, requireGame } from "#src/games/access";
import { lockMatch } from "#src/games/lock-rows";
import { matchSideSeats } from "#src/games/match-result-confirmations";
import { requireMatchOnGame } from "#src/games/require-match-on-game";
import { notify } from "#src/notifications/notify";

type DbClient = typeof db;

/**
 * Records that a Match whose Game is over was never played, which takes its
 * Score reminder away from every player (ADR-0129). It is a mark, not a
 * cancellation: a score entered later replaces it, so one player cannot
 * settle it for the rest. The other players are told, and the one who marked
 * it keeps a line of it in their own Notifications.
 */
export async function markMatchNotPlayed(
  database: DbClient,
  args: {
    gameId: string;
    matchId: string;
    userId: string;
    locale?: Locale;
    now?: Date;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
  const errors = messagesFor(locale).reminders.errors;
  const game = await requireGame(database, args.gameId, locale);
  if (game.format === "americano") {
    throw new TRPCError({ code: "BAD_REQUEST", message: errors.noScoreKept });
  }
  if (game.cancelledAt || !game.windowEnd || game.windowEnd > now) {
    throw new TRPCError({ code: "BAD_REQUEST", message: errors.notEnded });
  }
  const match = await requireMatchOnGame(
    database,
    game.id,
    args.matchId,
    locale,
  );

  await database.transaction(async (tx) => {
    const locked = await lockMatch(tx, match.id, locale);
    const sides = await matchSideSeats(tx, locked);
    const seated = sides.some((side) => side.userIds.includes(args.userId));
    if (!seated && !(await isGameOrganizer(tx, game, args.userId))) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: errors.playersOrOrganizer,
      });
    }
    if (locked.notFinishedAt) {
      return;
    }
    const sets = await tx.query.matchSets.findMany({
      where: eq(matchSets.matchId, locked.id),
      columns: { slot1GamesWon: true, slot2GamesWon: true },
    });
    if (
      locked.status !== MatchStatusEnum.PENDING ||
      matchOutcome(sets).result !== "none"
    ) {
      throw new TRPCError({ code: "BAD_REQUEST", message: errors.hasScore });
    }
    await tx
      .update(matches)
      .set({ notFinishedAt: now, updatedAt: now })
      .where(eq(matches.id, locked.id));

    const about = {
      type: "match_not_played" as const,
      actorUserId: args.userId,
      groupId: game.groupId,
      gameId: game.id,
      matchId: locked.id,
    };
    await notify(tx, {
      ...about,
      recipients: sides.flatMap((side) =>
        side.accountHolderIds.map((userId) => ({
          userId,
          audience: "player" as const,
        })),
      ),
      excludeUserIds: [args.userId],
    });
    await notify(tx, {
      ...about,
      recipients: [
        { userId: args.userId, audience: seated ? "player" : "admin" },
      ],
      excludeUserIds: [],
      emailedAt: now,
    });
  });
  return { ok: true as const };
}

export const markMatchNotPlayedProcedure = protectedProcedure
  .input(z.object({ gameId: z.string().uuid(), matchId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return markMatchNotPlayed(ctx.db, {
      gameId: input.gameId,
      matchId: input.matchId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
