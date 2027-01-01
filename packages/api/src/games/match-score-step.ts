import type { DbClient } from "@repo/db";
import { inArray } from "drizzle-orm";

import { americanoSeats } from "@repo/db";
import { isFootballGame } from "@repo/domain/game-shape";
import { matchOutcome } from "@repo/domain/match-outcome";

import { mayHaveAmericanoSeats } from "#src/games/americano-matches";
import type { HubQueryRow } from "#src/games/helpers/hub-list";

/** What a Match asks its players for once its Game is over: a score, or an answer to the one entered. */
export type MatchScoreStep = "enter" | "confirm";

export type MatchSidePlayer = { userId: string; name: string };

export type MatchSides = [MatchSidePlayer[], MatchSidePlayer[]];

type HubMatch = HubQueryRow["matches"][number];

const PADEL_SIDE_PLAYERS = 2;

function teamPlayers(
  row: HubQueryRow,
  gameTeamId: string | null,
): MatchSidePlayer[] {
  const team = row.teams.find((item) => item.id === gameTeamId);
  return (team?.players ?? []).flatMap((link) =>
    link.gamePlayer?.user
      ? [{ userId: link.gamePlayer.user.id, name: link.gamePlayer.user.name }]
      : [],
  );
}

/**
 * The players on each side of the rows' Matches. An Americano Match seats its
 * players directly, so its sides are read from its seats (ADR-0094).
 */
export async function loadMatchSides(
  database: DbClient,
  rows: readonly HubQueryRow[],
): Promise<(row: HubQueryRow, match: HubMatch) => MatchSides> {
  const seatedMatchIds = rows.flatMap((row) =>
    row.matches.filter(mayHaveAmericanoSeats).map((match) => match.id),
  );
  const seats =
    seatedMatchIds.length === 0
      ? []
      : await database.query.americanoSeats.findMany({
          where: inArray(americanoSeats.matchId, seatedMatchIds),
          columns: { matchId: true, slot: true },
          with: {
            gamePlayer: {
              columns: { userId: true },
              with: { user: { columns: { name: true } } },
            },
          },
        });
  return (row, match) => {
    if (!mayHaveAmericanoSeats(match)) {
      return [
        teamPlayers(row, match.slot1GameTeamId),
        teamPlayers(row, match.slot2GameTeamId),
      ];
    }
    const onSlot = (slot: number) =>
      seats.flatMap((seat) =>
        seat.matchId === match.id &&
        seat.slot === slot &&
        seat.gamePlayer.userId &&
        seat.gamePlayer.user
          ? [
              {
                userId: seat.gamePlayer.userId,
                name: seat.gamePlayer.user.name,
              },
            ]
          : [],
      );
    return [onSlot(1), onSlot(2)];
  };
}

function sidesCanScore(row: HubQueryRow, sides: MatchSides) {
  return isFootballGame(row)
    ? sides.every((side) => side.length > 0)
    : sides.every((side) => side.length === PADEL_SIDE_PLAYERS);
}

/**
 * What a Match still asks of a User who played it: `enter` while it has no
 * score, `confirm` while the entered score waits on their side. Null for a
 * Match that is settled, was marked as not played, cannot be scored yet, that
 * they did not play, or whose Game an Admin closed as Played without a score.
 */
export function matchScoreStep(
  row: HubQueryRow,
  match: HubMatch,
  sides: MatchSides,
  userId: string,
): MatchScoreStep | null {
  if (
    row.cancelledAt != null ||
    row.format === "americano" ||
    match.status === "completed" ||
    match.status === "cancelled" ||
    match.notFinishedAt != null ||
    !sidesCanScore(row, sides)
  ) {
    return null;
  }
  const viewerSide = sides.find((side) =>
    side.some((player) => player.userId === userId),
  );
  if (!viewerSide) {
    return null;
  }
  if (matchOutcome(match.sets).result === "none") {
    return row.playedWithoutScoreAt ? null : "enter";
  }
  const confirmed = new Set(
    (match.confirmations ?? []).map((confirmation) => confirmation.userId),
  );
  return viewerSide.some((player) => confirmed.has(player.userId))
    ? null
    : "confirm";
}
