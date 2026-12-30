import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { formatOvr, ovrFromLevel } from "./football-ovr";
import { formatTierPoints } from "./group-members-table";
import { formatPadelLevel } from "./level";
import { displayLabelFromStoredBand } from "./level-bands";
import type { MyGroupTierData, RatingsLevelData } from "./ratings-screen";
import { isSport, sportOrDefault, type Sport } from "./sport";

/** Football leads wherever the Sport context lists the two sports (ADR-0124). */
export const SPORT_CONTEXT_ORDER = [
  "football",
  "padel",
] as const satisfies readonly Sport[];

/**
 * The User's sports for the Sport context: their Sports played and the sport
 * of every Group they belong to, so joining a Group of the other sport is
 * enough. The sport the device is already in stays listed, so a player who
 * followed a link into the other sport can switch back. With nothing to go on
 * they have both.
 */
export function sportContextSports(input: {
  played: readonly string[] | null | undefined;
  groupSports: readonly (string | null | undefined)[];
  stored?: string | null;
}): Sport[] {
  const known = new Set<string | null | undefined>([
    ...(input.played ?? []),
    ...input.groupSports,
  ]);
  const own = SPORT_CONTEXT_ORDER.filter((sport) => known.has(sport));
  if (own.length === 0) {
    return [...SPORT_CONTEXT_ORDER];
  }
  return SPORT_CONTEXT_ORDER.filter(
    (sport) => own.includes(sport) || sport === input.stored,
  );
}

/** The sport stored on this device while it is one of the User's, else their first. */
export function activeSport(
  stored: string | null | undefined,
  sports: readonly Sport[],
): Sport {
  if (isSport(stored) && sports.includes(stored)) {
    return stored;
  }
  return sports[0] ?? SPORT_CONTEXT_ORDER[0];
}

/**
 * The sport the App moves to when something that belongs to one sport is
 * opened: null when it is already there, or when the thing has no sport.
 */
export function sportOnOpen(
  active: Sport,
  opened: string | null | undefined,
): Sport | null {
  return isSport(opened) && opened !== active ? opened : null;
}

export function switchedToSportMessage(sport: Sport, locale: Locale): string {
  const m = messagesFor(locale);
  return m.sportContext.switched(m.common[sport]);
}

/** The rows of one list that belong to the active sport. */
export function inSport<T extends { sport?: string | null }>(
  rows: readonly T[],
  sport: Sport,
): T[] {
  return rows.filter((row) => sportOrDefault(row.sport) === sport);
}

export type SportSheetHeadline = { value: string; caption: string };

export type SportSheetRow = {
  sport: Sport;
  name: string;
  groups: string;
  /** Null before the first Rating and the first Tier points. */
  headline: SportSheetHeadline | null;
  active: boolean;
  spoken: string;
};

type SheetLevel =
  | Pick<RatingsLevelData, "face" | "levelValue" | "rating">
  | null
  | undefined;

/**
 * The lead tier Group's points, as the Group tier card leads with them: the
 * first Group out of Provisional, in the order `ratings.myGroupTiers` reads.
 */
export function leadGroupTier<T extends MyGroupTierData>(
  tiers: readonly T[] | null | undefined,
): T | null {
  return (
    tiers?.find((tier) => !tier.provisional && tier.points != null) ?? null
  );
}

function footballHeadline(
  level: SheetLevel,
  tiers: readonly MyGroupTierData[] | null | undefined,
  locale: Locale,
): SportSheetHeadline | null {
  const m = messagesFor(locale).sportContext.sheet;
  const lead = leadGroupTier(tiers);
  if (lead?.points != null) {
    return { value: formatTierPoints(lead.points), caption: m.groupTier };
  }
  if (level?.rating && level.levelValue != null) {
    return {
      value: formatOvr(ovrFromLevel(level.levelValue)),
      caption: m.ovr,
    };
  }
  return null;
}

function padelHeadline(
  level: SheetLevel,
  locale: Locale,
): SportSheetHeadline | null {
  if (!level?.rating || level.levelValue == null) {
    return null;
  }
  return {
    value: displayLabelFromStoredBand(level.rating.levelBand),
    caption: messagesFor(locale).sportContext.sheet.level(
      formatPadelLevel(level.levelValue, 1),
    ),
  };
}

/**
 * The "Your sports" sheet: one row per sport with its Group count and its
 * headline rating. Football leads with the Tier points of its lead tier Group
 * and falls back to the OVR; padel shows the band over the Level.
 */
export function sportSheetRows(
  input: {
    sports: readonly Sport[];
    active: Sport;
    groupSports: readonly (string | null | undefined)[];
    levels: Partial<Record<Sport, SheetLevel>>;
    groupTiers: readonly MyGroupTierData[] | null | undefined;
  },
  locale: Locale,
): SportSheetRow[] {
  const all = messagesFor(locale);
  const m = all.sportContext.sheet;
  return input.sports.map((sport) => {
    const name = all.common[sport];
    const groups = m.groups(
      input.groupSports.filter((value) => value === sport).length,
    );
    const headline =
      sport === "football"
        ? footballHeadline(input.levels.football, input.groupTiers, locale)
        : padelHeadline(input.levels.padel, locale);
    const active = sport === input.active;
    return {
      sport,
      name,
      groups,
      headline,
      active,
      spoken: m.rowSpoken(
        [
          name,
          groups,
          headline ? `${headline.value} ${headline.caption}` : null,
          active ? m.active : null,
        ].filter((part): part is string => part != null),
      ),
    };
  });
}

/**
 * The sport a Notification belongs to, for the mark on its row: the Game's,
 * else the Level's, else the Group's or the Team's. An account row has none.
 */
export function notificationSport(item: {
  game?: { sport?: string | null } | null;
  levelSet?: { sport?: string | null } | null;
  group?: { sport?: string | null } | null;
  team?: { sport?: string | null } | null;
}): Sport | null {
  const sport =
    item.game?.sport ??
    item.levelSet?.sport ??
    item.group?.sport ??
    item.team?.sport;
  return isSport(sport) ? sport : null;
}
