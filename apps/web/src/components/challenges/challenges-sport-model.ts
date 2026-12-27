import {
  challengeBoardFilterGroups,
  challengeBoardHasFilters,
  challengeBoardQuery,
  type ChallengeBoardFilters,
} from "@repo/domain/challenge-card";
import { sportOrDefault, type Sport } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";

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

type MineItemSport =
  | { kind: "posted"; challenge: { sport?: string | null } }
  | {
      kind: "waiting" | "pending" | "accepted" | "played";
      sport?: string | null;
    };

/** The Mine rows of one sport. A posted Challenge carries its sport on its card. */
export function mineItemsInSport<T extends MineItemSport>(
  items: readonly T[],
  sport: Sport,
): T[] {
  return items.filter(
    (item) =>
      sportOrDefault(
        item.kind === "posted" ? item.challenge.sport : item.sport,
      ) === sport,
  );
}

/** The Mine segment's count: everything still live, as `challenges.listMine` counts it. */
export function mineLiveCount(items: readonly { kind: string }[]) {
  return items.filter((item) => item.kind !== "played").length;
}
