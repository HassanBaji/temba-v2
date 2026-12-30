import type { DbClient } from "@repo/db";
/**
 * Home hero carousel list: Games the signed-in User has Game admit on. A Game
 * they organize without playing is not theirs to be ready for, so it stays in
 * the Games hub and its Group (ADR-0129). Live Games stay for the whole
 * window. After it, a Game stays for 24 hours while one of the viewer's own
 * Matches waits on them for a score or an answer to one; then it waits in
 * their Score reminders. Dedicated to Home — not the Games hub My Groups
 * filter. Hub lists and `isGameLive` stay unchanged. One row per Game: a
 * drawn Friendly tournament is never split into the viewer's Matches here,
 * unlike the Games hub.
 */

import { and, eq, inArray, isNull } from "drizzle-orm";

import { gamePlayers, games, groups } from "@repo/db";
import { homeScorePromptOpen } from "@repo/domain/score-reminders";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import {
  FRIENDLY_PLAYERS_ALLOWED,
  FRIENDLY_TEAMS_ALLOWED,
} from "#src/games/access";
import { appointedOrganizerGroupIds } from "#src/groups/helpers/appointed-organizers";
import {
  queryHubGames,
  toHubListRow,
  viewerHubContext,
  type HubQueryRow,
} from "#src/games/helpers/hub-list";
import {
  loadMatchSides,
  matchScoreStep,
  type MatchScoreStep,
  type MatchSides,
} from "#src/games/match-score-step";
import type { HubListRow } from "#src/games/utils";
import {
  gameListTime,
  isGameLive,
  type GameListCandidate,
} from "#src/home/upcoming-games";

export type HomeCarouselPhase = "upcoming" | "ongoing" | "needs_results";

export type HomeCarouselCandidate = GameListCandidate & {
  createdBy: string;
  viewerHasGameAdmit: boolean;
  viewerIsOrganizer: boolean;
  registrationMode: string;
  playersAllowed: number | null;
  teamsAllowed: number | null;
  registeredUserCount: number;
  registeredTeamCount: number;
};

/** A candidate with what its ended Matches still ask of the viewer. */
export type HomeCarouselViewerCandidate = HomeCarouselCandidate & {
  viewerScoreStep: MatchScoreStep | null;
};

export type HomeCarouselGame = HubListRow & {
  phase: HomeCarouselPhase;
  canAddResults: boolean;
  /** What an ended Game asks the viewer for; null until it ends. */
  viewerScoreStep: MatchScoreStep | null;
  viewerIsOrganizer: boolean;
};

const PHASE_ORDER: Record<HomeCarouselPhase, number> = {
  needs_results: 0,
  ongoing: 1,
  upcoming: 2,
};

function matchIsOpenForSets(status: string | null) {
  return status !== "completed" && status !== "cancelled";
}

export function isHomeCarouselAtCap(game: {
  registrationMode: string;
  playersAllowed: number | null;
  teamsAllowed: number | null;
  registeredUserCount: number;
  registeredTeamCount: number;
}) {
  if (game.registrationMode === "team_only") {
    return (
      game.registeredTeamCount >= (game.teamsAllowed ?? FRIENDLY_TEAMS_ALLOWED)
    );
  }
  return (
    game.registeredUserCount >=
    (game.playersAllowed ?? FRIENDLY_PLAYERS_ALLOWED)
  );
}

export function isHomeCarouselNeedsResults(
  game: HomeCarouselCandidate,
  now: Date,
): boolean {
  if (game.cancelledAt !== null) {
    return false;
  }
  if (isGameLive(game, now)) {
    return false;
  }
  if (game.format === "americano") {
    return false;
  }
  if (!isHomeCarouselAtCap(game)) {
    return false;
  }
  return game.matches.some((match) => matchIsOpenForSets(match.status));
}

export function homeCarouselPhase(
  game: HomeCarouselCandidate,
  now: Date,
): HomeCarouselPhase | null {
  if (isHomeCarouselNeedsResults(game, now)) {
    return "needs_results";
  }
  if (!isGameLive(game, now)) {
    return null;
  }
  const start = game.windowStart ?? gameListTime(game);
  if (start.getTime() > now.getTime()) {
    return "upcoming";
  }
  return "ongoing";
}

/** Where a Game stands on the viewer's Home; null when it is not on it. */
export function homeCarouselViewerPhase(
  game: HomeCarouselViewerCandidate,
  now: Date,
): HomeCarouselPhase | null {
  if (!game.viewerHasGameAdmit || game.cancelledAt !== null) {
    return null;
  }
  if (isGameLive(game, now)) {
    return homeCarouselPhase(game, now);
  }
  return game.viewerScoreStep != null &&
    game.windowEnd != null &&
    homeScorePromptOpen(game.windowEnd, now)
    ? "needs_results"
    : null;
}

function compareHomeCarouselCandidates(
  a: HomeCarouselViewerCandidate,
  b: HomeCarouselViewerCandidate,
  now: Date,
): number {
  const phaseA = homeCarouselViewerPhase(a, now);
  const phaseB = homeCarouselViewerPhase(b, now);
  const orderA = phaseA ? PHASE_ORDER[phaseA] : 99;
  const orderB = phaseB ? PHASE_ORDER[phaseB] : 99;
  if (orderA !== orderB) {
    return orderA - orderB;
  }
  return gameListTime(a).getTime() - gameListTime(b).getTime();
}

export function filterAndSortHomeCarouselGames<
  T extends HomeCarouselViewerCandidate,
>(games: readonly T[], now: Date): T[] {
  return games
    .filter((game) => homeCarouselViewerPhase(game, now) != null)
    .sort((a, b) => compareHomeCarouselCandidates(a, b, now));
}

async function organizerGroupIdsForViewer(
  database: DbClient,
  userId: string,
): Promise<Set<string>> {
  const created = await database.query.groups.findMany({
    where: and(eq(groups.createdBy, userId), isNull(groups.deletedAt)),
    columns: { id: true },
  });
  return new Set([
    ...created.map((row) => row.id),
    ...(await appointedOrganizerGroupIds(database, userId)),
  ]);
}

async function admittedGameIdsForViewer(
  database: DbClient,
  userId: string,
): Promise<Set<string>> {
  const players = await database.query.gamePlayers.findMany({
    where: eq(gamePlayers.userId, userId),
    columns: { gameId: true },
  });
  return new Set(players.map((row) => row.gameId));
}

function viewerIsOrganizerOnRow(
  row: Pick<HubQueryRow, "groupId" | "createdBy">,
  userId: string,
  organizerGroupIds: ReadonlySet<string>,
) {
  if (row.groupId == null) {
    return row.createdBy === userId;
  }
  return organizerGroupIds.has(row.groupId);
}

function occupancyFromRow(row: HubQueryRow) {
  return {
    registrationMode: row.registrationMode,
    playersAllowed: row.playersAllowed,
    teamsAllowed: row.teamsAllowed,
    registeredUserCount: row.players.length,
    registeredTeamCount: row.teams.length,
  };
}

/** Entering a score comes before answering one, when a Social leaves both. */
function rowScoreStep(
  row: HubQueryRow,
  sidesOf: (
    row: HubQueryRow,
    match: HubQueryRow["matches"][number],
  ) => MatchSides,
  userId: string,
): MatchScoreStep | null {
  const steps = row.matches.map((match) =>
    matchScoreStep(row, match, sidesOf(row, match), userId),
  );
  return steps.includes("enter")
    ? "enter"
    : steps.includes("confirm")
      ? "confirm"
      : null;
}

export async function listHomeCarouselGames(
  database: DbClient,
  userId: string,
  now: Date = new Date(),
  locale: Locale = DEFAULT_LOCALE,
): Promise<HomeCarouselGame[]> {
  const admittedGameIds = await admittedGameIdsForViewer(database, userId);
  if (admittedGameIds.size === 0) {
    return [];
  }
  const organizerGroupIds = await organizerGroupIdsForViewer(database, userId);
  const rows = (await queryHubGames(
    database,
    and(isNull(games.cancelledAt), inArray(games.id, [...admittedGameIds])),
  )) as HubQueryRow[];
  const endedOnHome = rows.filter(
    (row) =>
      !isGameLive(row, now) &&
      row.windowEnd != null &&
      homeScorePromptOpen(row.windowEnd, now),
  );
  const sidesOf = await loadMatchSides(database, endedOnHome);
  const endedOnHomeIds = new Set(endedOnHome.map((row) => row.id));
  const viewer = await viewerHubContext(database, userId, locale);
  const candidates = rows.map((row) => ({
    ...row,
    viewerHasGameAdmit: row.players.some((player) => player.userId === userId),
    viewerIsOrganizer: viewerIsOrganizerOnRow(row, userId, organizerGroupIds),
    viewerScoreStep: endedOnHomeIds.has(row.id)
      ? rowScoreStep(row, sidesOf, userId)
      : null,
    ...occupancyFromRow(row),
  }));
  return filterAndSortHomeCarouselGames(candidates, now).map((row) => {
    const phase = homeCarouselViewerPhase(row, now) ?? "upcoming";
    return {
      ...toHubListRow(row, viewer, now),
      phase,
      canAddResults: phase === "needs_results",
      viewerScoreStep: row.viewerScoreStep,
      viewerIsOrganizer: row.viewerIsOrganizer,
    };
  });
}
