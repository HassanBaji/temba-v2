import { TRPCError } from "@trpc/server";
import { and, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { z } from "zod";

import { type Locale, DEFAULT_LOCALE } from "@repo/i18n/locale";

import {
  MatchStatusEnum,
  gameJoinRequests,
  gameLevelRangeRequests,
  gamePlayers,
  gameTeamPlayers,
  gameWaitlist,
  matches,
} from "@repo/db";

import { isDrawnTournament } from "@repo/domain/tournament-rounds";
import { messagesFor } from "@repo/i18n/messages";
import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  assertGameOrganizer,
  type GameRow,
  requireGame,
  requireNotChallengeGame,
} from "#src/games/access";
import { isPoolDrawPosted } from "#src/games/assert-pool-draw-not-posted";
import { isAmericano } from "@repo/domain/tournament-americano";
import { placeKnockoutQualifiers } from "#src/games/knockout-advance";
import { recountJoinRequestVotes } from "#src/games/approve-game-join";
import { leaveRegisteredSeat } from "#src/games/leave-registered-seat";
import { notifyIfGameFinished } from "#src/notifications/notify-game-finished";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

async function registeredGameTeamId(
  database: DbClient,
  gameId: string,
  userId: string,
) {
  const player = await database.query.gamePlayers.findFirst({
    where: and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)),
    columns: { id: true },
  });
  if (!player) {
    return null;
  }
  const link = await database.query.gameTeamPlayers.findFirst({
    where: eq(gameTeamPlayers.gamePlayerId, player.id),
    columns: { gameTeamId: true },
  });
  return link?.gameTeamId ?? null;
}

async function cancelUnplayedPoolMatchesForGameTeam(
  database: DbClient,
  args: { gameId: string; gameTeamId: string },
) {
  const now = new Date();
  const cancelled = await database
    .update(matches)
    .set({ status: MatchStatusEnum.CANCELLED, updatedAt: now })
    .where(
      and(
        eq(matches.gameId, args.gameId),
        isNull(matches.knockoutRound),
        ne(matches.status, MatchStatusEnum.COMPLETED),
        or(
          eq(matches.slot1GameTeamId, args.gameTeamId),
          eq(matches.slot2GameTeamId, args.gameTeamId),
        ),
      ),
    )
    .returning({ id: matches.id });
  return cancelled.length > 0;
}

/**
 * Leaves the Game team's place in each unsettled Knockout Match empty; the
 * Organizer resolves that Match by cancelling it as a Walkover.
 */
async function vacateUnplayedKnockoutSlotsForGameTeam(
  database: DbClient,
  args: { gameId: string; gameTeamId: string },
) {
  const now = new Date();
  const unsettledKnockout = and(
    eq(matches.gameId, args.gameId),
    isNotNull(matches.knockoutRound),
    ne(matches.status, MatchStatusEnum.COMPLETED),
    ne(matches.status, MatchStatusEnum.CANCELLED),
  );
  await database
    .update(matches)
    .set({ slot1GameTeamId: null, updatedAt: now })
    .where(
      and(unsettledKnockout, eq(matches.slot1GameTeamId, args.gameTeamId)),
    );
  await database
    .update(matches)
    .set({ slot2GameTeamId: null, updatedAt: now })
    .where(
      and(unsettledKnockout, eq(matches.slot2GameTeamId, args.gameTeamId)),
    );
}

/**
 * A kicked player's approval goes with them, so on a Game that requires
 * approval they ask again rather than walk back in (ADR-0121). There a Game
 * Level waiver clears approval too, so it is taken back as well.
 */
async function forgetJoinApproval(
  database: DbClient,
  game: Pick<GameRow, "id" | "requiresApproval">,
  userId: string,
) {
  await database
    .delete(gameJoinRequests)
    .where(
      and(
        eq(gameJoinRequests.gameId, game.id),
        eq(gameJoinRequests.userId, userId),
      ),
    );
  if (!game.requiresApproval) {
    return;
  }
  await database
    .delete(gameLevelRangeRequests)
    .where(
      and(
        eq(gameLevelRangeRequests.gameId, game.id),
        eq(gameLevelRangeRequests.userId, userId),
      ),
    );
}

export async function kick(
  database: DbClient,
  args: {
    gameId: string;
    organizerUserId: string;
    userId?: string;
    waitlistId?: string;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  requireNotChallengeGame(game, args.locale);
  await assertGameOrganizer(database, game, args.organizerUserId, locale);
  if (args.waitlistId) {
    const deleted = await database
      .delete(gameWaitlist)
      .where(
        and(
          eq(gameWaitlist.id, args.waitlistId),
          eq(gameWaitlist.gameId, game.id),
        ),
      )
      .returning({ id: gameWaitlist.id, userId: gameWaitlist.userId });
    const [entry] = deleted;
    if (!entry) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: messagesFor(locale).game.errors.waitlistEntryNotFound,
      });
    }
    if (entry.userId) {
      await forgetJoinApproval(database, game, entry.userId);
    }
    return { ok: true as const };
  }
  if (!args.userId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.kickTarget,
    });
  }
  const userId = args.userId;
  // Every player of an Americano sits in every Round once they are made.
  if (
    isAmericano(game.format, game.tournamentShape) &&
    isPoolDrawPosted(game)
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).tournamentAmericano.errors.kickAfterRounds,
    });
  }
  const removesDrawnTeam =
    isDrawnTournament(game.format, game.poolCount, game.tournamentShape) &&
    isPoolDrawPosted(game);
  await database.transaction(async (tx) => {
    let cancelledPoolMatches = false;
    if (removesDrawnTeam) {
      const gameTeamId = await registeredGameTeamId(tx, game.id, userId);
      if (gameTeamId) {
        cancelledPoolMatches = await cancelUnplayedPoolMatchesForGameTeam(tx, {
          gameId: game.id,
          gameTeamId,
        });
        await vacateUnplayedKnockoutSlotsForGameTeam(tx, {
          gameId: game.id,
          gameTeamId,
        });
      }
    }
    await leaveRegisteredSeat(
      tx,
      game,
      userId,
      messagesFor(locale).game.errors.userNotRegistered,
      locale,
    );
    await forgetJoinApproval(tx, game, userId);
    await recountJoinRequestVotes(tx, { game, locale, now: new Date() });
    if (removesDrawnTeam) {
      await placeKnockoutQualifiers(tx, game, { knockoutRound: null });
    }
    if (cancelledPoolMatches) {
      await notifyIfGameFinished(tx, game);
    }
  });
  return { ok: true as const };
}

export const kickProcedure = protectedProcedure
  .input(
    z
      .object({
        gameId: z.string().uuid(),
        userId: z.string().uuid().optional(),
        waitlistId: z.string().uuid().optional(),
      })
      .refine((value) => Boolean(value.userId) !== Boolean(value.waitlistId), {
        message: "Kick a registered User or a waitlist entry",
      }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return kick(ctx.db, {
      gameId: input.gameId,
      organizerUserId: appUser.id,
      userId: input.userId,
      waitlistId: input.waitlistId,
      locale: ctx.locale,
    });
  });
