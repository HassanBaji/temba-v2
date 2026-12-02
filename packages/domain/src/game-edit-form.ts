/**
 * The Edit game sheet (design "Edit game flow"): one form, one Save. The
 * draft is compared with what the Game holds, and the sections that differ
 * become an ordered list of save steps the client sends one by one, each a
 * door the API already has.
 */

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { gameLevelRangeSaveInput, gameWindowSaveInput } from "./game-edit-save";
import { gameCustomName, normalizeGameCustomName } from "./game-custom-name";
import { isGameGenderTag, type GameGenderTag } from "./game-gender-tag";
import { gameSeasonFix } from "./game-season-link";
import {
  FOOTBALL_SIDE_SIZES,
  footballPlayersAllowedBounds,
  sideSizeLabel,
  type FootballSideSize,
} from "./game-shape";
import { parseGameDateTime, splitGameWindow } from "./game-window";
import {
  AMERICANO_PLAYER_STEP,
  isAmericanoPlayerCount,
} from "./tournament-americano";
import type { GroupSeasonData } from "./group-season";
import {
  parseLevelBandSelectTenths,
  tenthsToLevelBandSelectValue,
  type LevelBandSelectValue,
} from "./level-range";
import {
  filsToMajorInput,
  parseOptionalPricePerPlayerFils,
} from "./price-per-player";

/** `"Karbabad Turf, Pitch 2"`, or `null` without either. */
export function gamePlaceLine(
  venueName: string | null,
  courtName: string | null,
  locale: Locale,
) {
  const { common } = messagesFor(locale);
  const place = [venueName, courtName]
    .filter((part): part is string => Boolean(part))
    .map(common.isolate)
    .join(common.listSeparator);
  return place || null;
}

/** `"Karbabad Turf, Pitch 2. Venue can't change."` */
export function venueLockedLine(
  venueName: string | null,
  courtName: string | null,
  locale: Locale,
) {
  const m = messagesFor(locale).createGame.edit;
  const place = gamePlaceLine(venueName, courtName, locale);
  return place ? m.venueLocked(place) : m.venueLockedNoPlace;
}

export type GameEditDraft = {
  customName: string;
  day: string;
  startTime: string;
  finishTime: string;
  /** Major units as typed, `"2.000"`. */
  price: string;
  playersAllowed: number | null;
  sideSize: number | null;
  levelMin: LevelBandSelectValue;
  levelMax: LevelBandSelectValue;
  roundCount: number | null;
  seasonId: string | null;
  seriesId: string | null;
  venueId: string | null;
  courtId: string | null;
  /** A Friendly tournament's Game team count. */
  teamCount: number | null;
  /** A Social's named Courts, sorted: any number up to its Court count (ADR-0117). */
  courtIds: string[];
  /** A Social's Game length, or null for "Not set". */
  matchMinutes: number | null;
  genderTag: GameGenderTag | null;
  requiresApproval: boolean;
  isHidden: boolean;
};

export type GameEditSource = {
  name: string | null;
  hasCustomName?: boolean | null;
  format?: string | null;
  matchMinutes?: number | null;
  windowStart: Date | string | null;
  windowEnd: Date | string | null;
  pricePerPlayerFils: number | null;
  playersAllowed: number | null;
  teamsAllowed?: number | null;
  sideSize: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  genderTag?: string | null;
  requiresApproval?: boolean | null;
  isHidden?: boolean | null;
  roundCount: number | null;
  seasonId: string | null;
  series?: { id: string } | null;
  groupId?: string | null;
  sport?: string | null;
  venueId?: string | null;
  venue?: { name: string } | null;
  matches?: readonly { status: string | null; courtId: string | null }[] | null;
  recordedCourts?: readonly { id: string }[] | null;
};

/**
 * A Friendly game's one Court: on the Match for padel, recorded on the Game
 * for football until its teams are published and the Match carries it too.
 */
export function gameEditCourtId(
  game: Pick<GameEditSource, "matches" | "recordedCourts">,
): string | null {
  const match = game.matches?.find((row) => row.status !== "cancelled");
  return match?.courtId ?? game.recordedCourts?.[0]?.id ?? null;
}

/** Football calls its Court a Pitch; a football Game always has a side size. */
export function gameEditCourtCopy(sideSize: number | null, locale: Locale) {
  const m = messagesFor(locale).createGame.edit;
  return sideSize != null ? m.pitch : m.court;
}

export type GameEditVenueChoice = {
  id: string;
  name: string;
  courts: { id: string; name: string }[];
};

/**
 * The Venues the place section offers: those that offer the Game's sport,
 * each with its Courts of that sport. The Game's own Venue stays listed even
 * when it no longer takes new Games or no longer offers the sport, so the
 * draft never points at a Venue the picker cannot show.
 */
export function gameEditVenueChoices(
  venues: readonly {
    id: string;
    name: string;
    sports: readonly string[];
    courts: readonly { id: string; name: string; sport: string }[];
  }[],
  sport: string,
  current: { id: string | null; name: string | null },
): GameEditVenueChoice[] {
  const offering = venues.filter(
    (venue) => venue.sports.includes(sport) || venue.id === current.id,
  );
  const choices = offering.map((venue) => ({
    id: venue.id,
    name: venue.name,
    courts: venue.courts
      .filter((court) => court.sport === sport)
      .map(({ id, name }) => ({ id, name })),
  }));
  if (current.id && !choices.some((venue) => venue.id === current.id)) {
    choices.unshift({ id: current.id, name: current.name ?? "", courts: [] });
  }
  return choices;
}

function sortedCourtIds(ids: readonly string[] | undefined) {
  return [...(ids ?? [])].sort();
}

function sameCourtIds(left: readonly string[], right: readonly string[]) {
  const sortedLeft = sortedCourtIds(left);
  const sortedRight = sortedCourtIds(right);
  return (
    sortedLeft.length === sortedRight.length &&
    sortedLeft.every((id, index) => id === sortedRight[index])
  );
}

/** A Social keeps the name it was given at create; it has no window label. */
function editableName(game: GameEditSource) {
  if (game.format === "friendly_tournament") {
    return game.name ?? "";
  }
  return gameCustomName(game) ?? "";
}

export function gameEditDraftFrom(game: GameEditSource): GameEditDraft {
  const window = splitGameWindow(game.windowStart, game.windowEnd);
  return {
    customName: editableName(game),
    day: window.day,
    startTime: window.startTime,
    finishTime: window.finishTime,
    price: filsToMajorInput(game.pricePerPlayerFils),
    playersAllowed: game.playersAllowed,
    sideSize: game.sideSize,
    levelMin: tenthsToLevelBandSelectValue(game.levelMinTenths),
    levelMax: tenthsToLevelBandSelectValue(game.levelMaxTenths),
    roundCount: game.roundCount,
    seasonId: game.seasonId,
    seriesId: game.series?.id ?? null,
    venueId: game.venueId ?? null,
    courtId: gameEditCourtId(game),
    teamCount: game.teamsAllowed ?? null,
    courtIds: sortedCourtIds(game.recordedCourts?.map((court) => court.id)),
    matchMinutes: game.matchMinutes ?? null,
    genderTag: isGameGenderTag(game.genderTag) ? game.genderTag : null,
    requiresApproval: game.requiresApproval ?? false,
    isHidden: game.isHidden ?? false,
  };
}

export const GAME_EDIT_SECTION_KEYS = [
  "name",
  "window",
  "place",
  "caps",
  "teams",
  "players",
  "courts",
  "matchLength",
  "price",
  "level",
  "genderTag",
  "approval",
  "hidden",
  "rounds",
  "season",
  "series",
] as const;

export type GameEditSectionKey = (typeof GAME_EDIT_SECTION_KEYS)[number];

/**
 * Which sections the sheet shows for this Game. A Social's name is required,
 * a Friendly game's may be cleared back to its window label.
 */
export type GameEditSections = Record<GameEditSectionKey, boolean> & {
  nameRequired?: boolean;
};

export function gameEditSectionsFor(game: {
  format: string;
  sport?: string | null;
  groupId: string | null;
  tournamentRounds: boolean;
  /** A Game made from a Booking keeps the Booking's Venue and Court. */
  booked?: boolean;
  /** A Challenge Game plays where its Challenge confirmed. */
  challenge?: boolean;
  /** A posted Pool draw, Knockout draw or Starting courts freezes the seats. */
  drawPosted?: boolean;
  /** An Americano counts players, not Game teams, and has no Pool Rounds. */
  americano?: boolean;
  /** King of the court has no Rounds, so no Game length to time them on a Live board. */
  king?: boolean;
  /** The caller decides whether the Game's Series can be shown or changed. */
  series?: boolean;
}): GameEditSections {
  const friendly = game.format === "friendly_game";
  const tournament = game.format === "friendly_tournament";
  const football = game.sport === "football";
  const beforeDraw = tournament && !game.drawPosted;
  return {
    name: friendly || tournament,
    nameRequired: tournament,
    window: true,
    place:
      (friendly && !game.booked && !game.challenge) ||
      (beforeDraw && !game.challenge),
    caps: friendly && football,
    teams: beforeDraw && !game.americano,
    players: beforeDraw && game.americano === true,
    courts: tournament,
    // The Game length only runs the Live board's Round clock, so it stays open after the draw.
    matchLength: tournament && !game.king,
    price: true,
    level: !football,
    // Nobody joins a Challenge Game, so it has nobody to tell who it is for.
    genderTag: !game.challenge,
    // The join settings need someone joining, and a Hidden Game a Group to be left off (ADR-0121).
    approval: !game.challenge,
    hidden: !game.challenge && game.groupId != null,
    rounds: game.tournamentRounds && !game.americano,
    season: game.groupId != null,
    series: game.series === true,
  };
}

export type GameEditStep =
  | { kind: "name"; customName: string | null }
  | {
      kind: "window";
      name: string;
      windowStart: Date;
      windowEnd: Date;
      seasonId?: string | null;
    }
  | {
      kind: "place";
      venueId: string;
      courtId: string | null;
      /** A Social moves its Courts with its Venue. */
      courtIds?: string[];
    }
  | { kind: "caps"; playersAllowed?: number; sideSize?: number }
  | { kind: "teams"; teamCount: number }
  | { kind: "players"; playersAllowed: number }
  | { kind: "courts"; courtIds: string[] }
  | { kind: "matchLength"; matchMinutes: number | null }
  | { kind: "price"; pricePerPlayerFils: number | null }
  | {
      kind: "level";
      levelMinTenths: number | null;
      levelMaxTenths: number | null;
    }
  | { kind: "genderTag"; genderTag: GameGenderTag | null }
  | { kind: "joinSettings"; requiresApproval?: boolean; isHidden?: boolean }
  | { kind: "rounds"; roundCount: number | null }
  | { kind: "season"; seasonId: string | null }
  | { kind: "series"; seriesId: string | null };

export type GameEditPlan =
  | { ok: true; steps: GameEditStep[]; changed: GameEditSectionKey[] }
  | {
      ok: false;
      field: "name" | "window" | "courts" | "price" | "level";
      message: string;
    };

function sameLevel(saved: GameEditDraft, draft: GameEditDraft) {
  return (
    parseLevelBandSelectTenths(saved.levelMin, "min") ===
      parseLevelBandSelectTenths(draft.levelMin, "min") &&
    parseLevelBandSelectTenths(saved.levelMax, "max") ===
      parseLevelBandSelectTenths(draft.levelMax, "max")
  );
}

export function gameEditChangedSections(
  saved: GameEditDraft,
  draft: GameEditDraft,
  sections: GameEditSections,
): GameEditSectionKey[] {
  const changed: GameEditSectionKey[] = [];
  if (
    sections.name &&
    normalizeGameCustomName(saved.customName) !==
      normalizeGameCustomName(draft.customName)
  ) {
    changed.push("name");
  }
  if (
    sections.window &&
    (saved.day !== draft.day ||
      saved.startTime !== draft.startTime ||
      saved.finishTime !== draft.finishTime)
  ) {
    changed.push("window");
  }
  if (
    sections.place &&
    (saved.venueId !== draft.venueId ||
      (!sections.courts && saved.courtId !== draft.courtId))
  ) {
    changed.push("place");
  }
  if (
    sections.caps &&
    (saved.playersAllowed !== draft.playersAllowed ||
      saved.sideSize !== draft.sideSize)
  ) {
    changed.push("caps");
  }
  if (sections.teams && saved.teamCount !== draft.teamCount) {
    changed.push("teams");
  }
  if (sections.players && saved.playersAllowed !== draft.playersAllowed) {
    changed.push("players");
  }
  if (sections.courts && !sameCourtIds(saved.courtIds, draft.courtIds)) {
    changed.push("courts");
  }
  if (sections.matchLength && saved.matchMinutes !== draft.matchMinutes) {
    changed.push("matchLength");
  }
  if (sections.price) {
    // Only `.ok` and the fils are read here, so the message's language is moot.
    const before = parseOptionalPricePerPlayerFils(saved.price, DEFAULT_LOCALE);
    const after = parseOptionalPricePerPlayerFils(draft.price, DEFAULT_LOCALE);
    if (!after.ok || !before.ok || before.fils !== after.fils) {
      changed.push("price");
    }
  }
  if (sections.level && !sameLevel(saved, draft)) {
    changed.push("level");
  }
  if (sections.genderTag && saved.genderTag !== draft.genderTag) {
    changed.push("genderTag");
  }
  if (sections.approval && saved.requiresApproval !== draft.requiresApproval) {
    changed.push("approval");
  }
  if (sections.hidden && saved.isHidden !== draft.isHidden) {
    changed.push("hidden");
  }
  if (sections.rounds && saved.roundCount !== draft.roundCount) {
    changed.push("rounds");
  }
  if (sections.season && saved.seasonId !== draft.seasonId) {
    changed.push("season");
  }
  if (sections.series && saved.seriesId !== draft.seriesId) {
    changed.push("series");
  }
  return changed;
}

/**
 * The save steps in the order the API wants them: the window carries a
 * season change so the server checks the link against the new day.
 */
export function gameEditPlan(
  saved: GameEditDraft,
  draft: GameEditDraft,
  sections: GameEditSections,
  locale: Locale,
): GameEditPlan {
  const changed = gameEditChangedSections(saved, draft, sections);
  const steps: GameEditStep[] = [];
  const has = (key: GameEditSectionKey) => changed.includes(key);

  if (has("name")) {
    const customName = normalizeGameCustomName(draft.customName);
    if (sections.nameRequired && customName == null) {
      return {
        ok: false,
        field: "name",
        message: messagesFor(locale).createGame.validation.nameTournament,
      };
    }
    steps.push({ kind: "name", customName });
  }
  if (has("window")) {
    const input = gameWindowSaveInput(
      draft.day,
      draft.startTime,
      draft.finishTime,
      locale,
    );
    if (!input) {
      return {
        ok: false,
        field: "window",
        message: messagesFor(locale).createGame.edit.windowIncomplete,
      };
    }
    steps.push({
      kind: "window",
      ...input,
      ...(has("season") ? { seasonId: draft.seasonId } : {}),
    });
  }
  // The size goes first: it sets the Court count the named Courts are held to.
  if (has("teams") && draft.teamCount != null) {
    steps.push({ kind: "teams", teamCount: draft.teamCount });
  }
  if (has("players") && draft.playersAllowed != null) {
    steps.push({ kind: "players", playersAllowed: draft.playersAllowed });
  }
  // A Social's named Courts belong to its Venue, so a new Venue carries them.
  const placeCarriesCourts = has("place") && sections.courts;
  if (has("place") && draft.venueId) {
    steps.push({
      kind: "place",
      venueId: draft.venueId,
      courtId: placeCarriesCourts ? null : draft.courtId,
      ...(placeCarriesCourts
        ? { courtIds: sortedCourtIds(draft.courtIds) }
        : {}),
    });
  }
  if (has("caps")) {
    steps.push({
      kind: "caps",
      ...(draft.playersAllowed != null &&
      draft.playersAllowed !== saved.playersAllowed
        ? { playersAllowed: draft.playersAllowed }
        : {}),
      ...(draft.sideSize != null && draft.sideSize !== saved.sideSize
        ? { sideSize: draft.sideSize }
        : {}),
    });
  }
  if (has("courts") && !placeCarriesCourts) {
    steps.push({ kind: "courts", courtIds: sortedCourtIds(draft.courtIds) });
  }
  if (has("matchLength")) {
    steps.push({ kind: "matchLength", matchMinutes: draft.matchMinutes });
  }
  if (has("price")) {
    const parsed = parseOptionalPricePerPlayerFils(draft.price, locale);
    if (!parsed.ok) {
      return { ok: false, field: "price", message: parsed.message };
    }
    steps.push({ kind: "price", pricePerPlayerFils: parsed.fils });
  }
  if (has("level")) {
    const result = gameLevelRangeSaveInput(
      draft.levelMin,
      draft.levelMax,
      locale,
    );
    if (!result.ok) {
      return { ok: false, field: "level", message: result.message };
    }
    steps.push({ kind: "level", ...result.input });
  }
  if (has("genderTag")) {
    steps.push({ kind: "genderTag", genderTag: draft.genderTag });
  }
  if (has("approval") || has("hidden")) {
    steps.push({
      kind: "joinSettings",
      ...(has("approval") ? { requiresApproval: draft.requiresApproval } : {}),
      ...(has("hidden") ? { isHidden: draft.isHidden } : {}),
    });
  }
  if (has("rounds")) {
    steps.push({ kind: "rounds", roundCount: draft.roundCount });
  }
  if (has("season") && !has("window")) {
    steps.push({ kind: "season", seasonId: draft.seasonId });
  }
  if (has("series")) {
    steps.push({ kind: "series", seriesId: draft.seriesId });
  }
  return { ok: true, steps, changed };
}

function changePhrase(
  key: GameEditSectionKey,
  saved: GameEditDraft,
  draft: GameEditDraft,
  locale: Locale,
): string[] {
  const m = messagesFor(locale).createGame.edit.change;
  switch (key) {
    case "name":
      return [m.name];
    case "window":
      return [saved.day !== draft.day ? m.dayMoved : m.timeChanged];
    case "place":
      if (saved.venueId !== draft.venueId) {
        return [m.venue];
      }
      return [draft.sideSize != null ? m.pitch : m.court];
    case "caps": {
      const phrases: string[] = [];
      if (saved.playersAllowed !== draft.playersAllowed) {
        phrases.push(m.players);
      }
      if (saved.sideSize !== draft.sideSize) {
        phrases.push(m.aside);
      }
      return phrases;
    }
    case "teams":
      return [m.teams];
    case "players":
      return [m.players];
    case "courts":
      return [m.courts];
    case "matchLength":
      return [m.matchLength];
    case "price":
      return [m.price];
    case "level":
      return [m.levelRange];
    case "genderTag":
      return [m.genderTag];
    case "approval":
      return [m.approval];
    case "hidden":
      return [m.hidden];
    case "rounds":
      return [m.rounds];
    case "season":
      return [
        draft.seasonId === null
          ? m.seasonUnlinked
          : saved.seasonId === null
            ? m.seasonLinked
            : m.seasonChanged,
      ];
    case "series":
      return [
        draft.seriesId === null
          ? m.seriesRemoved
          : saved.seriesId === null
            ? m.seriesAdded
            : m.seriesChanged,
      ];
  }
}

/**
 * The line beside Save (design 1a, 1c, 1d): `"None yet"`, `"Season linked"`,
 * `"Day moved. Season needs a fix."`.
 */
export function gameEditChangeNote(
  saved: GameEditDraft,
  draft: GameEditDraft,
  sections: GameEditSections,
  locale: Locale,
  options: { seasonNeedsFix?: boolean; extraPhrases?: readonly string[] } = {},
) {
  const m = messagesFor(locale).createGame.edit;
  const phrases = [
    ...gameEditChangedSections(saved, draft, sections).flatMap((key) =>
      changePhrase(key, saved, draft, locale),
    ),
    ...(options.extraPhrases ?? []),
  ];
  const list = phrases.join(m.listSeparator);
  const sentence = list.charAt(0).toUpperCase() + list.slice(1);
  if (options.seasonNeedsFix) {
    return sentence ? m.withSeasonFix(sentence) : m.seasonNeedsFix;
  }
  return sentence || m.noChanges;
}

/** The fix the Season section asks for once the day leaves the linked Season. */
export function gameEditSeasonFix(
  draft: Pick<GameEditDraft, "day" | "seasonId">,
  seasons: readonly GroupSeasonData[],
  now: Date,
  locale: Locale,
) {
  if (!draft.day) {
    return null;
  }
  const linked = seasons.find((season) => season.id === draft.seasonId) ?? null;
  return gameSeasonFix(linked, seasons, draft.day, now, locale);
}

/** `"90 min"` from the draft's times, or `null` while they are incomplete. */
export function windowDurationLabel(
  day: string,
  startTime: string,
  finishTime: string,
  locale: Locale,
): string | null {
  const start = parseGameDateTime(day || "2000-01-01", startTime);
  const end = parseGameDateTime(day || "2000-01-01", finishTime);
  if (!start || !end) {
    return null;
  }
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
  return minutes > 0 ? messagesFor(locale).dates.minutes(minutes) : null;
}

export function joinedCountLabel(count: number, locale: Locale) {
  return messagesFor(locale).createGame.edit.joined(count);
}

/** `"6-a-side, 12 on the pitch, 2 subs"` */
export function footballFormatNote(
  sideSize: number,
  playersAllowed: number,
  locale: Locale,
) {
  const m = messagesFor(locale).createGame.edit;
  const onPitch = sideSize * 2;
  const subs = playersAllowed - onPitch;
  const side = sideSizeLabel(sideSize, locale);
  if (subs <= 0) {
    return m.footballNote(side, onPitch);
  }
  return m.footballNoteWithSubs(side, onPitch, subs);
}

/** `"3 of the 9 joined move to the waiting list, latest to join first."` */
export function playersCapWaitNote(
  playersAllowed: number,
  joined: number,
  locale: Locale,
) {
  const m = messagesFor(locale).createGame.edit;
  if (playersAllowed >= joined) {
    return m.everyoneKeepsSpot;
  }
  return m.capWait(joined - playersAllowed, joined);
}

/** `"2 of the 9 teams that joined move to the waiting list, latest to join first."` */
export function teamsCapWaitNote(
  teamCount: number,
  joinedTeams: number,
  locale: Locale,
) {
  const m = messagesFor(locale).createGame.edit;
  if (teamCount >= joinedTeams) {
    return m.everyoneKeepsSpot;
  }
  return m.teamsCapWait(joinedTeams - teamCount, joinedTeams);
}

/** An Americano's seats move in fours and never under the players in. */
export function americanoPlayersEditStep(
  players: number,
  direction: 1 | -1,
  joined: number,
): number | null {
  const next = players + direction * AMERICANO_PLAYER_STEP;
  return isAmericanoPlayerCount(next) && next >= joined ? next : null;
}

export function asideLabel(sideSize: number) {
  return `${sideSize}v${sideSize}`;
}

export function footballSideSizeStep(
  sideSize: number,
  direction: 1 | -1,
): FootballSideSize | null {
  const index = FOOTBALL_SIDE_SIZES.indexOf(sideSize as FootballSideSize);
  if (index === -1) {
    return null;
  }
  return FOOTBALL_SIDE_SIZES[index + direction] ?? null;
}

/** Players allowed never drops under two full sides when the side grows. */
export function playersAllowedForSideSize(
  playersAllowed: number | null,
  sideSize: number,
) {
  const bounds = footballPlayersAllowedBounds(sideSize);
  return Math.min(
    Math.max(playersAllowed ?? bounds.min, bounds.min),
    bounds.max,
  );
}
