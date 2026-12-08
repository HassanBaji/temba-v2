import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import {
  MatchStatusEnum,
  games,
  matchResultConfirmations,
  matchSets,
  matches,
} from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";

import { type db } from "#src/db";
import { knockoutMatchIsLevel } from "#src/games/knockout-advance";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type EnteredScore = {
  matchId: string;
  gameId: string;
  gameName: string | null;
  sport: string;
  startsAt: Date | null;
  enteredAt: Date;
};

export type ScoreWithNoConfirmation = {
  matchId: string;
  gameId: string;
  gameName: string | null;
};

export type EnteredScoresReport = {
  /** Pending Matches with a result somebody entered, oldest entry first. */
  entered: EnteredScore[];
  /**
   * Pending Matches with a result nobody stands behind: reopened by a
   * wrong-score report or an upheld dispute, or entered by an Organizer who
   * was not playing. They are left for one confirmation.
   */
  unconfirmed: ScoreWithNoConfirmation[];
};

export type ConfirmEnteredScoresResult = EnteredScoresReport & {
  confirmed: string[];
  failed: { matchId: string; error: string }[];
};

/**
 * The scores entered before one entry was enough (ADR-0123): every pending
 * Match of a Game that is not cancelled, with a result its players could
 * have confirmed and at least one confirmation. A Match marked not finished,
 * one with no result and a level Knockout Match have nothing to confirm.
 */
export async function enteredScoresToConfirm(
  database: DbClient,
): Promise<EnteredScoresReport> {
  const pending = await database
    .select({
      match: matches,
      gameName: games.name,
      sport: games.sport,
      startsAt: games.windowStart,
    })
    .from(matches)
    .innerJoin(games, eq(games.id, matches.gameId))
    .where(
      and(
        eq(matches.status, MatchStatusEnum.PENDING),
        isNull(matches.notFinishedAt),
        isNull(games.cancelledAt),
      ),
    );
  if (pending.length === 0) {
    return { entered: [], unconfirmed: [] };
  }
  const matchIds = pending.map((row) => row.match.id);
  const [sets, confirmations] = await Promise.all([
    database.query.matchSets.findMany({
      where: inArray(matchSets.matchId, matchIds),
      columns: { matchId: true, slot1GamesWon: true, slot2GamesWon: true },
    }),
    database.query.matchResultConfirmations.findMany({
      where: inArray(matchResultConfirmations.matchId, matchIds),
      columns: { matchId: true, confirmedAt: true },
      orderBy: asc(matchResultConfirmations.confirmedAt),
    }),
  ]);
  const enteredAtByMatch = new Map<string, Date>();
  for (const confirmation of confirmations) {
    if (!enteredAtByMatch.has(confirmation.matchId)) {
      enteredAtByMatch.set(confirmation.matchId, confirmation.confirmedAt);
    }
  }

  const report: EnteredScoresReport = { entered: [], unconfirmed: [] };
  for (const row of pending) {
    const outcome = matchOutcome(
      sets.filter((set) => set.matchId === row.match.id),
    );
    if (
      outcome.result === "none" ||
      knockoutMatchIsLevel(row.match, outcome.result)
    ) {
      continue;
    }
    const base = {
      matchId: row.match.id,
      gameId: row.match.gameId,
      gameName: row.gameName,
    };
    const enteredAt = enteredAtByMatch.get(row.match.id);
    if (enteredAt) {
      report.entered.push({
        ...base,
        sport: row.sport,
        startsAt: row.startsAt,
        enteredAt,
      });
    } else {
      report.unconfirmed.push(base);
    }
  }
  report.entered.sort(
    (left, right) => left.enteredAt.getTime() - right.enteredAt.getTime(),
  );
  return report;
}

/**
 * Completes every entered score, oldest entry first, so Ratings move in the
 * order the scores came in. Each Match completes in its own transaction
 * through the door's own completion effect: one that fails is reported and
 * the rest go on. Running it again finds only what is still pending.
 */
export async function confirmEnteredScores(
  database: DbClient,
): Promise<ConfirmEnteredScoresResult> {
  const report = await enteredScoresToConfirm(database);
  const confirmed: string[] = [];
  const failed: { matchId: string; error: string }[] = [];
  for (const entry of report.entered) {
    try {
      const game = await database.query.games.findFirst({
        where: eq(games.id, entry.gameId),
      });
      if (!game) {
        continue;
      }
      await runMatchCompletionEffect(database, game, entry.matchId);
      confirmed.push(entry.matchId);
    } catch (error) {
      failed.push({
        matchId: entry.matchId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { ...report, confirmed, failed };
}
