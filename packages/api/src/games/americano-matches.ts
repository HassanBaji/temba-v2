import { asc, eq } from "drizzle-orm";

import {
  MatchStatusEnum,
  americanoFixedPairs,
  gamePlayers,
  matchSets,
  matches,
  type DbClient as RepoDbClient,
} from "@repo/db";

import { type AmericanoResult } from "@repo/domain/tournament-americano";
import { matchOutcome } from "@repo/domain/match-outcome";
import { compareCourtNumbers } from "@repo/domain/social-courts";
import { americanoPlannedRounds } from "@repo/domain/social-estimate";
import {
  roundOnCourt,
  socialMatchStarted,
  tournamentMatchState,
  type TournamentMatchState,
} from "@repo/domain/tournament-round-state";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import { loadSocialCourts } from "#src/games/social-courts";

type DbClient =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0]
  | RepoDbClient;

/**
 * An Americano Match seats its players directly, so its slots hold no Game
 * team (ADR-0094). A Knockout Match waiting for its qualifiers has empty
 * slots too, so callers read the seats and fall back when there are none.
 */
export function mayHaveAmericanoSeats(match: {
  slot1GameTeamId: string | null;
  slot2GameTeamId: string | null;
}) {
  return !match.slot1GameTeamId && !match.slot2GameTeamId;
}

export type AmericanoSeatPlayer = {
  gamePlayerId: string;
  userId: string | null;
  name: string;
  image: string | null;
};

/**
 * The Americano's players from its Game player rows, already ordered by when
 * each took a seat (`createdAt`, then `id`).
 */
export function americanoPlayersOf(
  rows: readonly {
    id: string;
    userId: string | null;
    user: { name: string; image: string | null } | null;
  }[],
): AmericanoSeatPlayer[] {
  return rows.flatMap((row) =>
    row.user
      ? [
          {
            gamePlayerId: row.id,
            userId: row.userId,
            name: row.user.name,
            image: row.user.image,
          },
        ]
      : [],
  );
}

/** Every player on an Americano, in the order they took a seat. */
export async function loadAmericanoPlayers(
  database: DbClient,
  gameId: string,
): Promise<AmericanoSeatPlayer[]> {
  const rows = await database.query.gamePlayers.findMany({
    where: eq(gamePlayers.gameId, gameId),
    orderBy: [asc(gamePlayers.createdAt), asc(gamePlayers.id)],
    columns: { id: true, userId: true },
    with: { user: { columns: { id: true, name: true, image: true } } },
  });
  return americanoPlayersOf(rows);
}

/**
 * An Americano's fixed pairs in pair-number order, each as its two Game
 * player ids (ADR-0113).
 */
export async function loadAmericanoFixedPairs(
  database: DbClient,
  gameId: string,
): Promise<[string, string][]> {
  const rows = await database.query.americanoFixedPairs.findMany({
    where: eq(americanoFixedPairs.gameId, gameId),
    orderBy: [asc(americanoFixedPairs.position)],
    columns: { firstGamePlayerId: true, secondGamePlayerId: true },
  });
  return rows.map((row) => [row.firstGamePlayerId, row.secondGamePlayerId]);
}

/**
 * An Americano's posted Matches, Round by Round and Court by Court, with each
 * Match's single Set and its seats (ADR-0094).
 */
export async function loadAmericanoMatches(database: DbClient, gameId: string) {
  const rows = await database.query.matches.findMany({
    where: eq(matches.gameId, gameId),
    orderBy: [asc(matches.roundNumber), asc(matches.courtNumber)],
    with: {
      sets: {
        columns: { slot1GamesWon: true, slot2GamesWon: true },
        orderBy: asc(matchSets.setNumber),
      },
      americanoSeats: {
        columns: { id: true, gamePlayerId: true, slot: true },
      },
      court: { columns: { id: true, name: true } },
    },
  });
  return americanoMatchesOf(rows);
}

type AmericanoMatchRow = {
  id: string;
  roundNumber: number | null;
  courtNumber: number | null;
  startTime: Date | null;
  americanoSeats: readonly { gamePlayerId: string; slot: number }[];
  court?: { name: string } | null;
};

/**
 * An Americano's posted Matches from its Match rows with their seats, Round by
 * Round and Court by Court; a row without seats is not an Americano Match.
 */
export function americanoMatchesOf<Row extends AmericanoMatchRow>(
  rows: readonly Row[],
) {
  return rows
    .filter((row) => row.roundNumber != null && row.americanoSeats.length > 0)
    .map((row) => ({
      ...row,
      roundNumber: row.roundNumber ?? 0,
      slot1: row.americanoSeats
        .filter((seat) => seat.slot === 1)
        .map((seat) => seat.gamePlayerId)
        .sort(),
      slot2: row.americanoSeats
        .filter((seat) => seat.slot === 2)
        .map((seat) => seat.gamePlayerId)
        .sort(),
    }))
    .sort(
      (left, right) =>
        left.roundNumber - right.roundNumber ||
        compareCourtNumbers(left.courtNumber, right.courtNumber) ||
        (left.startTime?.getTime() ?? 0) - (right.startTime?.getTime() ?? 0) ||
        (left.court?.name ?? "").localeCompare(right.court?.name ?? "") ||
        left.id.localeCompare(right.id),
    );
}

export type AmericanoMatch = Awaited<
  ReturnType<typeof loadAmericanoMatches>
>[number];

export function americanoMatchState(
  row: Pick<AmericanoMatch, "status" | "notFinishedAt" | "sets">,
  started: boolean,
): TournamentMatchState {
  return tournamentMatchState({
    status: row.status,
    notFinishedAt: row.notFinishedAt,
    hasResult: matchOutcome(row.sets).result !== "none",
    started,
  });
}

/**
 * Says of each Match whether its Round has started: the Social has, and every
 * Round before it is settled (ADR-0117).
 */
export function americanoStartedRounds(
  rows: readonly Pick<
    AmericanoMatch,
    "roundNumber" | "status" | "notFinishedAt"
  >[],
  game: { windowStart: Date | null },
  now: Date,
) {
  const onCourt = roundOnCourt(rows);
  return (row: { roundNumber: number | null }) =>
    socialMatchStarted({
      windowStart: game.windowStart,
      now,
      roundNumber: row.roundNumber,
      roundOnCourt: onCourt,
    });
}

/** The Rounds an Americano's posted Matches make up. */
export function americanoPostedRoundCount(
  rows: readonly { roundNumber: number | null }[],
) {
  return rows.reduce((last, row) => Math.max(last, row.roundNumber ?? 0), 0);
}

/** The Rounds an Americano will play at `players`, before they are made. */
export async function americanoPlannedRoundCount(
  database: DbClient,
  game: Pick<
    GameRow,
    | "id"
    | "courtCount"
    | "teamsAllowed"
    | "roundCount"
    | "matchMinutes"
    | "windowStart"
    | "windowEnd"
  >,
  players: number,
) {
  const courts = await loadSocialCourts(database, game);
  return americanoPlannedRounds({
    roundCount: game.roundCount,
    players,
    courtCount: courts.courtCount,
    matchMinutes: game.matchMinutes,
    windowStart: game.windowStart,
    windowEnd: game.windowEnd,
  });
}

/** A Round with a score or a completed Match has started: its players stay put. */
export function americanoRoundHasScore(
  rows: readonly { sets: readonly unknown[]; status: string | null }[],
) {
  return rows.some(
    (row) => row.sets.length > 0 || row.status === MatchStatusEnum.COMPLETED,
  );
}

/**
 * The day is over once every Match is settled (completed, cancelled or did
 * not finish) and at least one completed. It then leaves My Games for Played.
 */
export function americanoDayFinished(
  rows: readonly { status: string | null; notFinishedAt?: Date | null }[],
) {
  return (
    rows.some((row) => row.status === MatchStatusEnum.COMPLETED) &&
    rows.every(
      (row) =>
        row.status === MatchStatusEnum.COMPLETED ||
        row.status === MatchStatusEnum.CANCELLED ||
        row.notFinishedAt != null,
    )
  );
}

/** The confirmed results the Americano table counts: completed Matches with a score. */
export function americanoResults(
  rows: readonly Pick<AmericanoMatch, "status" | "sets" | "slot1" | "slot2">[],
): AmericanoResult[] {
  return rows.flatMap((row) => {
    const slot1GamesWon = row.sets[0]?.slot1GamesWon;
    const slot2GamesWon = row.sets[0]?.slot2GamesWon;
    if (
      row.status !== MatchStatusEnum.COMPLETED ||
      slot1GamesWon == null ||
      slot2GamesWon == null ||
      matchOutcome(row.sets).result === "none"
    ) {
      return [];
    }
    return [
      { slot1: row.slot1, slot2: row.slot2, slot1GamesWon, slot2GamesWon },
    ];
  });
}
