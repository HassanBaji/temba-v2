import {
  homeGroupTierView,
  type HomeGroupTierView,
} from "@repo/domain/home-group-tier";
import {
  latestMark,
  latestSeriesWin,
  latestUpdate,
  type Latest,
  type LatestCabinet,
  type LatestSeriesWins,
} from "@repo/domain/home-latest";
import type { HomeLevelInput } from "@repo/domain/home-level";
import type { HomeNoGamesCreateAction } from "@repo/domain/home-no-games";
import type { HomeTarget } from "@repo/domain/home-next-game";
import type { HomeStandingRow } from "@repo/domain/home-standing";
import type { MyGroupTierData } from "@repo/domain/ratings-screen";
import { sportOrDefault, type Sport } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { gameHomeIntentHref } from "~/lib/game-home-tab";
import type { RouterOutputs } from "~/trpc/react";

export type Slot<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; value: T };

export type HomeLevel =
  | { kind: "rated"; input: HomeLevelInput }
  | { kind: "none" };

/**
 * Home's rating section: the Group tier card for a football player in a tier
 * Group, else the Temba Level card (ADR-0124).
 */
export type HomeRating =
  | { kind: "groupTier"; view: HomeGroupTierView }
  | { kind: "level"; level: HomeLevel };

type ApiRating = RouterOutputs["ratings"]["me"];

export function slotOf<T, U>(
  query: {
    data: T | undefined;
    error: { message: string } | null;
    isLoading: boolean;
  },
  map: (data: T) => U,
): Slot<U> {
  if (query.error) {
    return { status: "error", message: query.error.message };
  }
  if (query.data === undefined || query.isLoading) {
    return { status: "loading" };
  }
  return { status: "ready", value: map(query.data) };
}

export function levelFromApi(data: ApiRating): HomeLevel {
  if (!data.rating) {
    return { kind: "none" };
  }
  return {
    kind: "rated",
    input: {
      sport: data.face === "ovr" ? "football" : "padel",
      face: data.face,
      levelValue: data.levelValue,
      rating: {
        levelBand: data.rating.levelBand,
        provisional: data.rating.provisional,
        ratedMatchesRemaining: data.rating.ratedMatchesRemaining,
        ceilingBand: data.rating.ceilingBand,
        atCeiling: data.rating.atCeiling,
      },
      ratedMatchCount: data.ratedMatchCount,
      changeOverLast: data.changeOverLast,
      lastMatch: data.lastMatch,
      history: data.history,
      historySteps: data.historySteps,
      historyMatchCount: data.historyMatchCount,
    },
  };
}

/**
 * Football waits for the tier Groups before it draws, so the Level card never
 * flashes ahead of the Group tier card. Padel has no tier (ADR-0066).
 */
export function homeRating(
  sport: Sport,
  level: Slot<HomeLevel>,
  groupTiers: Slot<readonly MyGroupTierData[]>,
  locale: Locale,
): Slot<HomeRating> {
  if (sport === "football") {
    if (groupTiers.status !== "ready") {
      return groupTiers;
    }
    const view = homeGroupTierView(groupTiers.value, locale);
    if (view) {
      return { status: "ready", value: { kind: "groupTier", view } };
    }
  }
  return level.status === "ready"
    ? { status: "ready", value: { kind: "level", level: level.value } }
    : level;
}

/**
 * Home's Latest row: the newer of the active sport's newest Mark and the
 * newest Series win, each while it is at most 14 days old, unless this browser
 * has opened it already. A Series win does not carry its sport, so it shows in
 * both.
 */
export function homeLatest(
  input: {
    cabinet: LatestCabinet | undefined;
    seriesWins: LatestSeriesWins | undefined;
    sport: Sport;
    seen: string | null;
    now: Date;
  },
  locale: Locale,
): Latest | null {
  const newest = latestUpdate(
    latestMark(input.cabinet, [input.sport], input.now, locale),
    latestSeriesWin(input.seriesWins, input.now, locale),
  );
  return newest && newest.key !== input.seen ? newest : null;
}

export function noLevelCopy(sport: Sport, locale: Locale): string {
  return messagesFor(locale).webAuth.home.noLevel[sport];
}

export function standingInSport(
  rows: readonly HomeStandingRow[],
  sport: Sport,
): HomeStandingRow[] {
  return rows.filter((row) => sportOrDefault(row.sport) === sport);
}

export function gameHref(target: HomeTarget): string {
  return target.intent
    ? gameHomeIntentHref(target.gameId, target.intent)
    : `/dashboard/games/${target.gameId}`;
}

export function createHref(action: HomeNoGamesCreateAction): string {
  return action.kind === "group"
    ? "/dashboard/groups/new"
    : "/dashboard/games/new";
}

/** Google Maps directions to a Venue by name and city; it opens the maps app on phones. */
export function directionsHref(venue: { name: string; city: string }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${venue.name}, ${venue.city}`,
  )}`;
}
