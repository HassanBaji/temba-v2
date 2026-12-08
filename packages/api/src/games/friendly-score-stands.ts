import { and, eq } from "drizzle-orm";

import { MatchStatusEnum, matches, matchSets } from "@repo/db";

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

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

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
  const standsAt = await friendlyScoreStandsAt(database, game, match.id);
  if (!standsAt) {
    return null;
  }
  if (standsAt.getTime() > now.getTime()) {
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
