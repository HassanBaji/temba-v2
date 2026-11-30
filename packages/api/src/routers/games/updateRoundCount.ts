import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { games } from "@repo/db";

import {
  americanoRoundMax,
  isAmericano,
} from "@repo/domain/tournament-americano";
import { hasPools, isRoundsShape } from "@repo/domain/tournament-rounds";
import {
  sizeFriendlyTournament,
  validateRoundCount,
  validateRoundsShapeRoundCount,
} from "@repo/domain/tournament-sizing";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  assertGameOrganizer,
  requireGame,
  type GameRow,
} from "#src/games/access";
import { assertPoolDrawNotPosted } from "#src/games/assert-pool-draw-not-posted";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function updateGameRoundCount(
  database: DbClient,
  args: {
    gameId: string;
    userId: string;
    roundCount: number | null;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  await assertGameOrganizer(database, game, args.userId, locale);

  if (game.cancelledAt) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.editCancelled,
    });
  }
  if (isAmericano(game.format, game.tournamentShape)) {
    return updateAmericanoRoundCount(database, game, args.roundCount, locale);
  }
  if (!hasPools(game.format, game.poolCount) || game.poolCount == null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.roundCountFriendly,
    });
  }
  assertPoolDrawNotPosted(game, locale);

  const sized = sizeFriendlyTournament(game.teamsAllowed ?? 0, game.poolCount);
  if (!sized.ok) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: sized.issue.message,
    });
  }
  const rounds = isRoundsShape(game.format, game.tournamentShape)
    ? validateRoundsShapeRoundCount(sized.sizing.poolSizes, args.roundCount)
    : validateRoundCount(sized.sizing.poolSizes, args.roundCount);
  if (!rounds.ok) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: rounds.issue.message,
    });
  }

  await database
    .update(games)
    .set({ roundCount: rounds.roundCount, updatedAt: new Date() })
    .where(eq(games.id, game.id));

  return { ok: true as const, roundCount: rounds.roundCount };
}

/**
 * An Americano's Round count is not asked at create (ADR-0117). The Organizer
 * may pick one until the Rounds are made, or clear it back to the Rounds that
 * fit the window.
 */
async function updateAmericanoRoundCount(
  database: DbClient,
  game: GameRow,
  roundCount: number | null,
  locale: Locale,
) {
  const m = messagesFor(locale).tournamentAmericano.errors;
  if (game.drawPostedAt) {
    throw new TRPCError({ code: "FORBIDDEN", message: m.roundsMade });
  }
  const roundMax = americanoRoundMax(game.playersAllowed ?? 0);
  if (
    roundCount != null &&
    (!Number.isInteger(roundCount) || roundCount < 1 || roundCount > roundMax)
  ) {
    throw new TRPCError({ code: "BAD_REQUEST", message: m.rounds(roundMax) });
  }
  await database
    .update(games)
    .set({ roundCount, updatedAt: new Date() })
    .where(eq(games.id, game.id));
  return { ok: true as const, roundCount };
}

export const updateRoundCount = protectedProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      roundCount: z.number().int().nullable(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return updateGameRoundCount(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      roundCount: input.roundCount,
      locale: ctx.locale,
    });
  });
