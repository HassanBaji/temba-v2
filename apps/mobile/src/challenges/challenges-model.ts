import {
  challengeBoardFilterGroups,
  challengeBoardHasFilters,
  challengeBoardQuery,
  type ChallengeBoardFilters,
  type ChallengeCardInput,
} from "@repo/domain/challenge-card";
import { challengesTabQuery } from "@repo/domain/challenges-tab";
import { sportOrDefault, type Sport } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";

import { MAIDAN_PATH } from "../maidan/maidan-model";
import type { RouterOutputs } from "../trpc/react";

export const CHALLENGES_PATH = MAIDAN_PATH;
export const NEW_CHALLENGE_PATH = `${MAIDAN_PATH}/new`;
export const MINE_PATH = `${MAIDAN_PATH}${challengesTabQuery("mine")}`;

export function challengePath(challengeId: string) {
  return `${MAIDAN_PATH}/challenges/${challengeId}`;
}

/** The detail with the Accept sheet already up. */
export function challengeAcceptPath(challengeId: string) {
  return `${challengePath(challengeId)}?accept=1`;
}

/** Rematch: the post form for this Team, pre-filled from the Team it played. */
export function rematchPath(teamId: string, opponentTeamId: string) {
  return `${NEW_CHALLENGE_PATH}?${new URLSearchParams({ team: teamId, rematch: opponentTeamId }).toString()}`;
}

export type OpenChallenge =
  RouterOutputs["challenges"]["listOpen"]["challenges"][number];

export type MineChallenge =
  RouterOutputs["challenges"]["listMine"]["posted"][number];

export type MineItem = RouterOutputs["challenges"]["listMine"]["items"][number];

export type ChallengeDetail = RouterOutputs["challenges"]["byId"];

export type PostOptions = RouterOutputs["challenges"]["listPostOptions"];

export type PostableTeam = PostOptions["teams"][number];

/** A listed Challenge, or the detail's open state, as the card reads it. */
export function challengeCardInput(
  challenge: Pick<
    OpenChallenge,
    | "id"
    | "sport"
    | "sideSize"
    | "levelMinTenths"
    | "levelMaxTenths"
    | "days"
    | "timings"
    | "exactSlots"
    | "venues"
    | "note"
    | "proposalCount"
    | "expiresAt"
    | "team"
    | "viewer"
    | "nudgedTeam"
    | "viewerTeamIsNudged"
  >,
): ChallengeCardInput {
  return {
    id: challenge.id,
    sport: challenge.sport,
    sideSize: challenge.sideSize,
    levelMinTenths: challenge.levelMinTenths,
    levelMaxTenths: challenge.levelMaxTenths,
    days: challenge.days,
    timings: challenge.timings,
    exactSlots: challenge.exactSlots,
    venues: challenge.venues,
    note: challenge.note,
    proposalCount: challenge.proposalCount,
    expiresAt: challenge.expiresAt,
    team: challenge.team,
    viewer: { ineligibleReason: challenge.viewer.ineligibleReason },
    nudgedTeam: challenge.nudgedTeam,
    viewerTeamIsNudged: challenge.viewerTeamIsNudged,
  };
}

/** What the player may narrow the Open board by. Its sport is the Sport context's (ADR-0124). */
export type BoardFilters = Omit<ChallengeBoardFilters, "sport">;

export type BoardFilterKey = keyof BoardFilters;

export const NO_BOARD_FILTERS: BoardFilters = {
  level: null,
  area: null,
  day: null,
};

/** The player's filters, held with the sport they were picked in. */
export type BoardFilterState = { sport: Sport; filters: BoardFilters };

/** Filters picked in one sport do not follow the App into the other: its areas differ. */
export function boardFiltersIn(
  state: BoardFilterState | null,
  sport: Sport,
): BoardFilters {
  return state?.sport === sport ? state.filters : NO_BOARD_FILTERS;
}

/** Picking the selected value again clears the filter. */
export function setBoardFilter(
  filters: BoardFilters,
  key: BoardFilterKey,
  value: string | null,
): BoardFilters {
  return {
    ...filters,
    [key]: filters[key] === value ? null : value,
  };
}

/** The `challenges.listOpen` input: the active sport and the picked filters. */
export function boardQuery(filters: BoardFilters, sport: Sport) {
  return challengeBoardQuery({ ...filters, sport });
}

/** Level, Area and Day; Level reads as OVR spans in football. */
export function boardFilterGroups(
  filters: BoardFilters,
  sport: Sport,
  areas: readonly string[],
  locale: Locale,
) {
  return challengeBoardFilterGroups(
    { ...filters, sport },
    areas,
    locale,
  ).flatMap((group) =>
    group.key === "sport" ? [] : [{ ...group, key: group.key }],
  );
}

export function boardHasFilters(filters: BoardFilters) {
  return challengeBoardHasFilters({ ...filters, sport: null });
}

/** The Mine rows of one sport. A posted Challenge carries its sport on its card. */
export function mineItemsInSport(
  items: readonly MineItem[],
  sport: Sport,
): MineItem[] {
  return items.filter(
    (item) =>
      sportOrDefault(
        item.kind === "posted" ? item.challenge.sport : item.sport,
      ) === sport,
  );
}

/** The Mine segment's count: everything still live, as `challenges.listMine` counts it. */
export function mineLiveCount(items: readonly MineItem[]) {
  return items.filter((item) => item.kind !== "played").length;
}

/** Add a value to a multi-pick, or take it out when it is already there. */
export function toggleValue<T>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((candidate) => candidate !== value)
    : [...values, value];
}
