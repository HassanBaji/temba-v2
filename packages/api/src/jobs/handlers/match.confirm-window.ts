import { eq } from "drizzle-orm";
import { z } from "zod";

import { MatchStatusEnum, games, matches, matchSets, type Db } from "@repo/db";

import { isPublicGame } from "@repo/domain/game-rating-scope";
import { matchOutcome } from "@repo/domain/match-outcome";

import { matchResultConfirmedUserIds } from "#src/games/match-result-confirmations";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { JOB, MAX_ATTEMPTS } from "#src/jobs/specs";

export const jobName = JOB.confirmWindow;
export const payloadSchema = z.object({ matchId: z.string().uuid() });
export const maxAttempts = MAX_ATTEMPTS.confirmWindow;

/**
 * A Job left from when a Public Game's entered score waited 24 hours for the
 * other side (ADR-0071). No door enqueues it now: a score is confirmed by
 * whoever enters it (ADR-0123), so one still waiting when the Job wakes is
 * completed the same way.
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
  const game = await db.query.games.findFirst({
    where: eq(games.id, match.gameId),
  });
  if (!game || !isPublicGame(game) || game.cancelledAt != null) {
    return;
  }
  const sets = await db.query.matchSets.findMany({
    where: eq(matchSets.matchId, match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  if (matchOutcome(sets).result === "none") {
    return;
  }
  if ((await matchResultConfirmedUserIds(db, match.id)).length === 0) {
    return;
  }
  await runMatchCompletionEffect(db, game, match.id);
}
