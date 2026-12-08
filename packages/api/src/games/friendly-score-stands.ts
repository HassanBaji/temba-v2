import { and, asc, eq, isNull } from "drizzle-orm";

import { MatchStatusEnum, games, matches, matchSets } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import {
  friendlyScoreStands,
  friendlyScoreStandsAt,
  matchResultFullyConfirmed,
} from "#src/games/match-result-confirmations";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { type MatchRow } from "#src/games/utils";
import { enqueueAt } from "#src/jobs/enqueue";
import { friendlyScoreStandsJob } from "#src/jobs/specs";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * When the score a Friendly game's Match waits on stands, or `null` when no
 * score waits on the other side: the Match is settled or was not finished,
 * has no result or no confirmation, or its Game is cancelled or is not one
 * whose score stands.
 */
async function waitingScoreStandsAt(
  database: DbClient,
  game: GameRow,
  match: MatchRow,
): Promise<Date | null> {
  if (
    match.status !== MatchStatusEnum.PENDING ||
    match.notFinishedAt != null ||
    !friendlyScoreStands(game) ||
    game.cancelledAt != null
  ) {
    return null;
  }
  const sets = await database.query.matchSets.findMany({
    where: eq(matchSets.matchId, match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  if (matchOutcome(sets).result === "none") {
    return null;
  }
  return friendlyScoreStandsAt(database, game, match.id);
}

/**
 * Lets a Friendly game's entered score stand once the other side's two
 * hours have run out, which completes the Match and counts (ADR-0123).
 * Returns the moment it stands while that is still ahead, and `null` once it
 * stood or when no score waits on the other side.
 */
export async function standFriendlyScoreIfDue(
  database: DbClient,
  game: GameRow,
  match: MatchRow,
  now: Date,
): Promise<Date | null> {
  const standsAt = await waitingScoreStandsAt(database, game, match);
  if (!standsAt || standsAt.getTime() > now.getTime()) {
    return standsAt;
  }
  await runMatchCompletionEffect(database, game, match.id, {
    scoreStood: !(await matchResultFullyConfirmed(database, match)),
  });
  return null;
}

/**
 * The read-time fallback for a late or failed Job, and for a score entered
 * before the Job existed: reading a Game lets its due scores stand first, so
 * nobody reads a Match as waiting past its two hours.
 */
export async function standFriendlyScoresIfDue(
  database: DbClient,
  game: GameRow,
  now: Date,
): Promise<void> {
  if (!friendlyScoreStands(game) || game.cancelledAt != null) {
    return;
  }
  const pending = await database.query.matches.findMany({
    where: and(
      eq(matches.gameId, game.id),
      eq(matches.status, MatchStatusEnum.PENDING),
    ),
  });
  for (const match of pending) {
    await standFriendlyScoreIfDue(database, game, match, now);
  }
}

export type WaitingFriendlyScore = {
  matchId: string;
  gameId: string;
  gameName: string | null;
  standsAt: Date;
  /** `stood`: its two hours had run out. `scheduled`: its Job runs when they do. */
  outcome: "stood" | "scheduled";
};

/**
 * The backfill for scores entered before the rule (ADR-0123), which have no
 * Job: every score still waiting on the other side stands when its two hours
 * have run out, and gets its Job when they have not. Oldest Game first, since
 * each Rated Match builds on the Ratings the one before it left. Without
 * `apply` it writes nothing and reports what it would do. Safe to rerun: a
 * score that stood is no longer waiting, and the Job replaces itself.
 */
export async function standWaitingFriendlyScores(
  database: DbClient,
  now: Date,
  options: { apply: boolean },
): Promise<WaitingFriendlyScore[]> {
  const rows = await database
    .select({ match: matches, game: games })
    .from(matches)
    .innerJoin(games, eq(games.id, matches.gameId))
    .where(
      and(
        eq(matches.status, MatchStatusEnum.PENDING),
        isNull(matches.notFinishedAt),
        eq(games.format, "friendly_game"),
        isNull(games.cancelledAt),
        isNull(games.challengeId),
      ),
    )
    .orderBy(asc(games.windowEnd), asc(matches.createdAt), asc(matches.id));

  const waiting: WaitingFriendlyScore[] = [];
  for (const { match, game } of rows) {
    const standsAt = await waitingScoreStandsAt(database, game, match);
    if (!standsAt) {
      continue;
    }
    const due = standsAt.getTime() <= now.getTime();
    if (options.apply && due) {
      await standFriendlyScoreIfDue(database, game, match, now);
    } else if (options.apply) {
      await enqueueAt(database, friendlyScoreStandsJob(match.id), standsAt);
    }
    waiting.push({
      matchId: match.id,
      gameId: game.id,
      gameName: game.name,
      standsAt,
      outcome: due ? "stood" : "scheduled",
    });
  }
  return waiting;
}
