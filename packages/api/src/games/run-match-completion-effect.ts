import { eq } from "drizzle-orm";

import { MatchStatusEnum, matches, matchSets } from "@repo/db";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import {
  advanceKnockoutWinner,
  knockoutMatchIsLevel,
  placeKnockoutQualifiers,
} from "#src/games/knockout-advance";
import { publicGameConfirmWindowClosed } from "#src/games/match-result-confirmations";
import { matchOutcome } from "@repo/domain/match-outcome";
import { scheduleMvpSettle } from "#src/marks/settle-mvp";
import { notifyIfGameFinished } from "#src/notifications/notify-game-finished";
import { applyRatedMatch } from "#src/ratings/apply-rated-match";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Completes a Match and applies its rating effect. This is the automatic
 * counterpart to the organizer's unilateral `completeMatch` door (ADR-0011):
 * it fires once one player from each side has confirmed (ADR-0114), from
 * either `scoreSet.ts` (a changed Set that leaves both sides confirmed) or
 * `confirmMatchResult.ts`. `completeMatch.ts` keeps its own, unchanged
 * organizer force-complete transaction — this is a separate trigger path,
 * not a call into that door.
 *
 * Idempotent: locks the Match row and no-ops if it is already
 * completed/cancelled or has no Match outcome yet (a level Knockout Match has
 * none), so a duplicate confirmation cannot double-fire the rating effect or
 * advance a Knockout winner twice.
 *
 * `stoodUnconfirmed` completes a Public Game's Match whose other side did
 * not confirm in time: it stays in Match history and moves no Level
 * (ADR-0071). `scoreStood` completes a Friendly game's Match the other side
 * did not answer in two hours: it counts as a confirmed one does (ADR-0123).
 */
export async function runMatchCompletionEffect(
  database: DbClient,
  game: GameRow,
  matchId: string,
  options: { stoodUnconfirmed?: boolean; scoreStood?: boolean } = {},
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
        stoodUnconfirmedAt: options.stoodUnconfirmed ? now : null,
        scoreStoodAt: options.scoreStood ? now : null,
        updatedAt: now,
      })
      .where(eq(matches.id, locked.id));
    if (!options.stoodUnconfirmed) {
      await applyRatedMatch(tx, game, locked, outcome.result);
    }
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

/**
 * Lets a Public Game's score stand without counting once its 24 hours have
 * run out, and says whether it did (ADR-0071). Every door that can complete
 * a Public Game's Match asks this before it records an agreement, so one that
 * arrives late never counts, however late the `match.confirm-window` Job is.
 */
export async function standUnconfirmedIfConfirmWindowClosed(
  database: DbClient,
  game: GameRow,
  matchId: string,
  now: Date,
): Promise<boolean> {
  if (!(await publicGameConfirmWindowClosed(database, game, matchId, now))) {
    return false;
  }
  await runMatchCompletionEffect(database, game, matchId, {
    stoodUnconfirmed: true,
  });
  return true;
}
