import { eq } from "drizzle-orm";
import { z } from "zod";

import { MatchStatusEnum, games, matches, matchSets, type Db } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";

import { enteredScore } from "#src/games/tournament-score";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { JOB, MAX_ATTEMPTS } from "#src/jobs/specs";

export const jobName = JOB.scoreStands;
export const payloadSchema = z.object({ matchId: z.string().uuid() });
export const maxAttempts = MAX_ATTEMPTS.scoreStands;

/**
 * A Job left from when a tournament score waited ten minutes for the other
 * team (ADR-0062). No door enqueues it now: a score is confirmed by whoever
 * enters it (ADR-0123), so one still waiting when the Job wakes is completed
 * the same way.
 */
export async function handle(
  db: Db,
  payload: z.infer<typeof payloadSchema>,
): Promise<void> {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, payload.matchId),
  });
  if (
    match?.status !== MatchStatusEnum.PENDING ||
    match.notFinishedAt != null
  ) {
    return;
  }
  const sets = await db.query.matchSets.findMany({
    where: eq(matchSets.matchId, match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  if (matchOutcome(sets).result === "none") {
    return;
  }
  if (!(await enteredScore(db, match))) {
    return;
  }
  const game = await db.query.games.findFirst({
    where: eq(games.id, match.gameId),
  });
  if (!game) {
    return;
  }
  await runMatchCompletionEffect(db, game, match.id);
}
