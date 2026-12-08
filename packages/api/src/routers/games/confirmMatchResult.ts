import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { MatchStatusEnum, matchSets } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { requireGame } from "#src/games/access";
import {
  keepFriendlyGameConfirmation,
  keepPublicGameConfirmation,
} from "#src/games/confirmations-after-set-change";
import { confirmsAsOrganizer } from "#src/games/confirms-as-organizer";
import {
  knockoutLevelMessage,
  knockoutMatchIsLevel,
} from "#src/games/knockout-advance";
import { isPublicGame } from "@repo/domain/game-rating-scope";
import { matchOutcome } from "@repo/domain/match-outcome";
import { messagesFor } from "@repo/i18n/messages";
import {
  friendlyScoreStands,
  keepMatchResultConfirmation,
  matchResultFullyConfirmed,
  matchSideSeats,
  matchSlotsActedFor,
  matchSlotsConfirmed,
  type MatchSlot,
} from "#src/games/match-result-confirmations";
import { requireMatchOnGame } from "#src/games/require-match-on-game";
import {
  runMatchCompletionEffect,
  standUnconfirmedIfConfirmWindowClosed,
} from "#src/games/run-match-completion-effect";
import { seatedSlot } from "#src/games/tournament-score";
import { userIsOnMatchSlots } from "#src/games/user-is-on-match-slots";
import { type MatchRow } from "#src/games/utils";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * A Match is agreed by one player from each side, so a side that already agreed
 * has nothing to add: another tap from it must not move the moment its score
 * stands from (ADR-0062). The User's side is the one they are seated on or,
 * on a football Challenge Game they are not named to, each side whose Team
 * they act for.
 */
async function sideAlreadyAgreed(
  database: DbClient,
  match: MatchRow,
  userId: string,
  actedFor: readonly MatchSlot[],
) {
  const seated = seatedSlot(await matchSideSeats(database, match), userId);
  const slots = seated == null ? actedFor : [seated];
  if (slots.length === 0) {
    return false;
  }
  const agreed = await matchSlotsConfirmed(database, match);
  return slots.every((slot) => (slot === 1 ? agreed.slot1 : agreed.slot2));
}

/**
 * A User's confirmation that a Match's entered Sets are correct (ADR-0011).
 * A seated User confirms for their side, and the Match completes once one
 * player from each side has agreed (ADR-0114). An Organizer's confirmation is final: it completes the
 * Match at once, without waiting on the players (ADR-0044); the players of a
 * padel Challenge Game organize it but confirm as players, and on a football
 * Challenge Game that counts for Temba Level whoever acts for a Team
 * confirms for that Team's side only, and someone who acts for both Teams
 * for one side, so the Match waits for a second User on the other Team
 * (ADR-0069). On a Public Game one player from each side confirms and
 * nobody's word is final; the first confirmation on a reopened Match starts
 * the other side's 24 hours, and a confirmation after them lets the score
 * stand without counting (ADR-0071). On any other Friendly game but a
 * Challenge Game the first confirmation on a reopened Match starts the two
 * hours after which the score stands and counts (ADR-0123). `slot` is kept for
 * clients that still name the side an Organizer confirms for; it is refused
 * from anyone else. The Match must already have a result and must not be
 * cancelled. Idempotent per Match+User: a repeat changes nothing, and a
 * tap after the Match completed succeeds when the caller's side already
 * agreed or the caller is an Organizer.
 */
export async function confirmMatchResult(
  database: DbClient,
  args: {
    gameId: string;
    matchId: string;
    userId: string;
    slot?: MatchSlot;
    locale?: Locale;
    now?: Date;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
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
  const [seated, organizer] = await Promise.all([
    userIsOnMatchSlots(database, match, args.userId),
    confirmsAsOrganizer(database, game, args.userId),
  ]);
  const actedFor = organizer
    ? []
    : await matchSlotsActedFor(database, match, args.userId);
  const confirmsForSide = seated || actedFor.length > 0;
  if (match.status === MatchStatusEnum.COMPLETED) {
    if (
      organizer ||
      (confirmsForSide &&
        (await sideAlreadyAgreed(database, match, args.userId, actedFor)))
    ) {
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

  if (
    await standUnconfirmedIfConfirmWindowClosed(database, game, match.id, now)
  ) {
    return { ok: true as const };
  }

  if (
    confirmsForSide &&
    !(await sideAlreadyAgreed(database, match, args.userId, actedFor))
  ) {
    if (isPublicGame(game)) {
      await database.transaction((tx) =>
        keepPublicGameConfirmation(tx, { game, match, userId: args.userId }),
      );
    } else if (friendlyScoreStands(game) && !organizer) {
      await database.transaction((tx) =>
        keepFriendlyGameConfirmation(tx, { game, match, userId: args.userId }),
      );
    } else {
      await keepMatchResultConfirmation(database, match.id, args.userId);
    }
  }

  if (organizer || (await matchResultFullyConfirmed(database, match))) {
    await runMatchCompletionEffect(database, game, match.id);
  }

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
