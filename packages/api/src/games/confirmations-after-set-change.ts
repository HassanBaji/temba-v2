import { eq } from "drizzle-orm";

import { matchScoreChanges, matchSets } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import { knockoutMatchIsLevel } from "#src/games/knockout-advance";
import {
  clearMatchResultConfirmations,
  clearMatchResultConfirmationsExceptUser,
  keepMatchResultConfirmation,
  recordMatchResultConfirmation,
} from "#src/games/match-result-confirmations";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { type MatchRow } from "#src/games/utils";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * The note of what a changed score replaced describes the score as it
 * stands (ADR-0115), so it goes with that score.
 */
export async function clearMatchScoreChange(tx: Tx, matchId: string) {
  await tx
    .delete(matchScoreChanges)
    .where(eq(matchScoreChanges.matchId, matchId));
}

/**
 * A score saved whole is confirmed by whoever saves it: their confirmation
 * is recorded, every other one goes, and the Match completes at once
 * (ADR-0123). Saving the score a Match already holds agrees with it, which
 * completes a Match reopened by a wrong-score report or an upheld dispute.
 * A level Knockout Match, or one with no result left, has nothing to
 * confirm. The per-Set door cannot tell a whole score from its first Set, so
 * a Set changed there records who entered it and completes nothing: one
 * confirmation does.
 */
export async function settleConfirmationsAfterSetChange(
  tx: Tx,
  args: {
    game: GameRow;
    match: MatchRow;
    userId: string;
    scoreChanged: boolean;
    wholeScore: boolean;
  },
) {
  const sets = await tx.query.matchSets.findMany({
    where: eq(matchSets.matchId, args.match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  if (args.scoreChanged) {
    await clearMatchScoreChange(tx, args.match.id);
  }
  const outcome = matchOutcome(sets);
  if (
    outcome.result === "none" ||
    knockoutMatchIsLevel(args.match, outcome.result)
  ) {
    await clearMatchResultConfirmations(tx, args.match.id);
    return;
  }
  if (args.scoreChanged) {
    await clearMatchResultConfirmationsExceptUser(
      tx,
      args.match.id,
      args.userId,
    );
    await recordMatchResultConfirmation(tx, args.match.id, args.userId);
  } else if (args.wholeScore) {
    await keepMatchResultConfirmation(tx, args.match.id, args.userId);
  }
  if (args.wholeScore) {
    await runMatchCompletionEffect(tx, args.game, args.match.id);
  }
}
