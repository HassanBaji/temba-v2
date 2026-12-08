import { eq } from "drizzle-orm";
import { z } from "zod";

import { games, matches, type Db } from "@repo/db";

import { standFriendlyScoreIfDue } from "#src/games/friendly-score-stands";
import { enqueueAt } from "#src/jobs/enqueue";
import { JOB, MAX_ATTEMPTS, friendlyScoreStandsJob } from "#src/jobs/specs";

export const jobName = JOB.friendlyScoreStands;
export const payloadSchema = z.object({ matchId: z.string().uuid() });
export const maxAttempts = MAX_ATTEMPTS.friendlyScoreStands;

/**
 * A Friendly game's score the other side has not answered stands two hours
 * after the Game's finish time, or after its entry when that is later, and
 * counts (ADR-0123). A changed score or a later finish time moves that
 * moment, so a Job that wakes early moves itself to it.
 */
export async function handle(
  db: Db,
  payload: z.infer<typeof payloadSchema>,
  _helpers?: unknown,
  now: Date = new Date(),
): Promise<void> {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, payload.matchId),
  });
  if (!match) {
    return;
  }
  const game = await db.query.games.findFirst({
    where: eq(games.id, match.gameId),
  });
  if (!game) {
    return;
  }
  const standsAt = await standFriendlyScoreIfDue(db, game, match, now);
  if (standsAt) {
    await enqueueAt(db, friendlyScoreStandsJob(match.id), standsAt);
  }
}
