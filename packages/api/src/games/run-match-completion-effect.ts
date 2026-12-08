import { eq } from "drizzle-orm";

import { MatchStatusEnum, matches, matchSets } from "@repo/db";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import {
  advanceKnockoutWinner,
  knockoutMatchIsLevel,
  placeKnockoutQualifiers,
} from "#src/games/knockout-advance";
import { matchOutcome } from "@repo/domain/match-outcome";
import { scheduleMvpSettle } from "#src/marks/settle-mvp";
import { notifyIfGameFinished } from "#src/notifications/notify-game-finished";
import { applyRatedMatch } from "#src/ratings/apply-rated-match";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Completes a Match and applies its rating effect. A score is confirmed by
 * whoever enters it (ADR-0123), so every door that saves a whole score, a
 * confirmation and a Verifier stamp all end here. `completeMatch.ts` keeps
 * its own organizer force-complete transaction.
 *
 * Idempotent: locks the Match row and no-ops if it is already
 * completed/cancelled or has no Match outcome yet (a level Knockout Match has
 * none), so a duplicate confirmation cannot double-fire the rating effect or
 * advance a Knockout winner twice.
 */
export async function runMatchCompletionEffect(
  database: DbClient,
  game: GameRow,
  matchId: string,
): Promise<void> {
  await database.transaction(async (tx) => {
    const [locked] = await tx
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .for("update");
    if (!locked) {
      return;
    }
    if (locked.status === MatchStatusEnum.CANCELLED) {
      return;
    }
    if (locked.status === MatchStatusEnum.COMPLETED) {
      return;
    }

    const sets = await tx.query.matchSets.findMany({
      where: eq(matchSets.matchId, locked.id),
      columns: { slot1GamesWon: true, slot2GamesWon: true },
    });
    const outcome = matchOutcome(sets);
    if (
      outcome.result === "none" ||
      knockoutMatchIsLevel(locked, outcome.result)
    ) {
      return;
    }

    const now = new Date();
    await tx
      .update(matches)
      .set({
        status: MatchStatusEnum.COMPLETED,
        completedAt: now,
        stoodUnconfirmedAt: null,
        updatedAt: now,
      })
      .where(eq(matches.id, locked.id));
    await applyRatedMatch(tx, game, locked, outcome.result);
    await scheduleMvpSettle(tx, {
      gameId: game.id,
      matchId: locked.id,
      completedAt: now,
    });
    await advanceKnockoutWinner(tx, locked, outcome.result);
    await placeKnockoutQualifiers(tx, game, locked);
    await notifyIfGameFinished(tx, game);
  });
}
