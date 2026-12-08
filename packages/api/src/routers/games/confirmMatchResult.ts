import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { MatchStatusEnum, matchSets } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { requireGame } from "#src/games/access";
import { confirmsAsOrganizer } from "#src/games/confirms-as-organizer";
import {
  knockoutLevelMessage,
  knockoutMatchIsLevel,
} from "#src/games/knockout-advance";
import { matchOutcome } from "@repo/domain/match-outcome";
import { messagesFor } from "@repo/i18n/messages";
import {
  keepMatchResultConfirmation,
  matchSideSeats,
  matchSlotsActedFor,
  type MatchSlot,
} from "#src/games/match-result-confirmations";
import { requireMatchOnGame } from "#src/games/require-match-on-game";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A User's confirmation that a Match's entered Sets are correct. One
 * confirmation completes the Match (ADR-0123): from a seated User with an
 * account, from an Organizer, or, on a football Challenge Game, from whoever
 * acts for one of its Teams. A score saved whole is already confirmed by
 * whoever saved it, so this door is for a Match reopened by a wrong-score
 * report or an upheld dispute, which keeps its score except on a football
 * Challenge Game (ADR-0060), and for a score entered one Set at a time.
 * `slot` is kept for clients that still name the side an Organizer confirms
 * for; it is refused from anyone else. The Match must already have a result
 * and must not be cancelled. Idempotent: a tap after the Match completed
 * succeeds for anyone who may confirm it.
 */
export async function confirmMatchResult(
  database: DbClient,
  args: {
    gameId: string;
    matchId: string;
    userId: string;
    slot?: MatchSlot;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  const match = await requireMatchOnGame(
    database,
    game.id,
    args.matchId,
    locale,
  );

  if (match.status === MatchStatusEnum.CANCELLED) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.confirmCancelledMatch,
    });
  }
  const [sides, organizer] = await Promise.all([
    matchSideSeats(database, match),
    confirmsAsOrganizer(database, game, args.userId),
  ]);
  const seated = sides.some((side) =>
    side.accountHolderIds.includes(args.userId),
  );
  const actedFor = organizer
    ? []
    : await matchSlotsActedFor(database, match, args.userId);
  const confirmsForSide = seated || actedFor.length > 0;
  if (match.status === MatchStatusEnum.COMPLETED) {
    if (organizer || confirmsForSide) {
      return { ok: true as const };
    }
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.matchCompleted,
    });
  }
  if (!organizer) {
    if (args.slot !== undefined) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: messagesFor(locale).game.errors.confirmForSideOrganizer,
      });
    }
    if (!confirmsForSide) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: messagesFor(locale).game.errors.confirmSeatedOrOrganizer,
      });
    }
  }

  const sets = await database.query.matchSets.findMany({
    where: eq(matchSets.matchId, match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  const outcome = matchOutcome(sets);
  if (outcome.result === "none") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.noResultToConfirm,
    });
  }
  if (knockoutMatchIsLevel(match, outcome.result)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: knockoutLevelMessage(args.locale ?? DEFAULT_LOCALE),
    });
  }

  if (confirmsForSide) {
    await keepMatchResultConfirmation(database, match.id, args.userId);
  }
  await runMatchCompletionEffect(database, game, match.id);

  return { ok: true as const };
}

export const confirmMatchResultProcedure = protectedProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      matchId: z.string().uuid(),
      slot: z.union([z.literal(1), z.literal(2)]).optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return confirmMatchResult(ctx.db, {
      gameId: input.gameId,
      matchId: input.matchId,
      userId: appUser.id,
      slot: input.slot,
      locale: ctx.locale,
    });
  });
