import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { AMERICANO_PLAYERS_PER_COURT } from "./tournament-americano";

/** A Social seats two Game teams on a Court (ADR-0117). */
export const SOCIAL_TEAMS_PER_COURT = 2;

const AMERICANO_SHAPE = "americano";
const KING_OF_THE_COURT_SHAPE = "king_of_the_court";

/**
 * The Courts a Social's size fills, before the Venue caps it. An Americano
 * keeps its size as the pairs on court, so two a Court holds for it too.
 */
export function socialCourtsNeeded(teamCount: number | null | undefined) {
  if (teamCount == null || !Number.isFinite(teamCount) || teamCount < 1) {
    return 0;
  }
  return Math.ceil(teamCount / SOCIAL_TEAMS_PER_COURT);
}

/**
 * A Social's Court count: what its size needs, capped by the Courts the Venue
 * has on record. A Venue with none on record caps nothing, and King of the
 * court is never capped: two Game teams start on every Court.
 */
export function socialCourtCount(input: {
  tournamentShape: string | null | undefined;
  teamCount: number | null | undefined;
  venueCourtCount: number;
}) {
  const needed = socialCourtsNeeded(input.teamCount);
  if (
    input.tournamentShape === KING_OF_THE_COURT_SHAPE ||
    input.venueCourtCount < 1
  ) {
    return needed;
  }
  return Math.min(needed, input.venueCourtCount);
}

/**
 * The Court count a stored Social plays on. One from before the count was
 * stored reads the Courts it recorded, or what its size needs.
 */
export function resolveSocialCourtCount(game: {
  courtCount: number | null | undefined;
  teamsAllowed: number | null | undefined;
  recordedCourtCount: number;
}) {
  if (game.courtCount != null) {
    return game.courtCount;
  }
  return game.recordedCourtCount > 0
    ? game.recordedCourtCount
    : socialCourtsNeeded(game.teamsAllowed);
}

/** Game teams left without a Court in a Round. */
export function socialTeamsWaiting(teamCount: number, courtCount: number) {
  return Math.max(0, teamCount - courtCount * SOCIAL_TEAMS_PER_COURT);
}

/**
 * The Court number of each Match position in a Round, from Court 1. A
 * position past the Court count has none: that Match waits for a free Court.
 */
export function roundCourtNumbers(
  matchCount: number,
  courtCount: number,
): (number | null)[] {
  return Array.from({ length: Math.max(matchCount, 0) }, (_, position) =>
    position < courtCount ? position + 1 : null,
  );
}

/** How many times the Courts turn over in one Round. */
export function roundWaves(matchCount: number, courtCount: number) {
  if (matchCount < 1 || courtCount < 1) {
    return 0;
  }
  return Math.ceil(matchCount / courtCount);
}

/** Courts first, in number order; the Matches waiting for one after them. */
export function compareCourtNumbers(
  left: number | null | undefined,
  right: number | null | undefined,
) {
  return (left ?? Number.MAX_SAFE_INTEGER) - (right ?? Number.MAX_SAFE_INTEGER);
}

/** Drops the named Courts past the Court count, keeping the first ones picked. */
export function trimNamedCourts(
  courtIds: readonly string[],
  courtCount: number,
): string[] {
  return courtIds.slice(0, Math.max(courtCount, 0));
}

/** Naming is a toggle that never goes past the Court count. */
export function toggleNamedCourt(
  courtIds: readonly string[],
  courtId: string,
  courtCount: number,
): string[] {
  if (courtIds.includes(courtId)) {
    return courtIds.filter((id) => id !== courtId);
  }
  return courtIds.length >= courtCount ? [...courtIds] : [...courtIds, courtId];
}

/**
 * The Court a Social's Match reads. A named Court reads its name. Without
 * one, the number reads "Court 3" while the Social names no Court at all,
 * since a number next to real Court names could be taken for one of them. A
 * Match with neither waits for a Court; on a Social from before Court numbers
 * it reads nothing.
 */
export function socialMatchCourtLabel(
  match: { courtName: string | null; courtNumber: number | null },
  social: { namedCourtCount: number; numbersCourts: boolean },
  locale: Locale,
): string | null {
  if (match.courtName) {
    return match.courtName;
  }
  const m = messagesFor(locale).socialCreate.matchCourt;
  if (match.courtNumber != null) {
    return social.namedCourtCount > 0
      ? m.onTheDay
      : m.numbered(match.courtNumber);
  }
  return social.numbersCourts ? m.nextFree : null;
}

export type SocialCourtsCard = {
  title: string;
  from: string;
  note: string;
  courtCount: number;
  waiting: number;
  /** Naming needs Courts on record to pick from. */
  canName: boolean;
};

/**
 * The Court count card on the create flow: the number, what it came from, and
 * who waits when the Venue has fewer Courts than the size needs.
 */
export function socialCourtsCard(
  input: {
    tournamentShape: string | null | undefined;
    teamCount: number;
    venueCourtCount: number;
  },
  locale: Locale,
): SocialCourtsCard {
  const m = messagesFor(locale).socialCreate.courts;
  const americano = input.tournamentShape === AMERICANO_SHAPE;
  const courtCount = socialCourtCount(input);
  const waitingTeams = socialTeamsWaiting(input.teamCount, courtCount);
  const waiting = americano
    ? waitingTeams * (AMERICANO_PLAYERS_PER_COURT / SOCIAL_TEAMS_PER_COURT)
    : waitingTeams;
  const capped = waiting > 0 && courtCount === input.venueCourtCount;
  const lead = capped
    ? m.allVenueHas(courtCount)
    : americano
      ? m.fourPlayersACourt
      : m.twoTeamsACourt;
  const waits =
    waiting === 0
      ? m.nobodyWaits
      : americano
        ? m.playersWait(waiting)
        : m.teamsWait(waiting);
  const note = [lead, waits, input.venueCourtCount < 1 ? m.venueHasNone : null]
    .filter((part): part is string => part !== null)
    .join(" ");
  return {
    title: m.count(courtCount),
    from: americano
      ? m.fromPlayers(input.teamCount * SOCIAL_TEAMS_PER_COURT)
      : m.fromTeams(input.teamCount),
    note,
    courtCount,
    waiting,
    canName: input.venueCourtCount > 0,
  };
}

/** "3 of 6 named. The rest are settled at the venue." */
export function namedCourtsNote(
  named: number,
  courtCount: number,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.courts;
  if (named === 0) {
    return m.nameHint(courtCount);
  }
  return named >= courtCount ? m.allNamedNote : m.namedNote(named, courtCount);
}

/** The value on the "Name the courts" row. */
export function namedCourtsValue(
  named: number,
  courtCount: number,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.courts;
  return named === 0 ? m.optional : m.namedOf(named, courtCount);
}

/** "6, worked out" or "6, 3 named" on the review. */
export function reviewCourtsValue(
  courtCount: number,
  named: number,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.courts;
  return named === 0
    ? m.reviewWorkedOut(courtCount)
    : m.reviewNamed(courtCount, named);
}
