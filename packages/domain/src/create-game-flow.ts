import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { formatDayMonth, formatWeekday } from "./format-game-start";
import { addProductDays } from "./product-timezone";
import {
  ASSIGNABLE_DISPLAY_LEVEL_BANDS,
  isAssignableDisplayLevelBand,
  type AssignableDisplayLevelBand,
} from "./level-bands";
import {
  LEVEL_BAND_SELECT_NONE,
  type LevelBandSelectValue,
} from "./level-range";
import {
  earliestGameWindowDay,
  formatDayLabel,
  formatDateInputValue,
  GAME_WINDOW_FINISH_SLOTS,
  GAME_WINDOW_TIME_SLOTS,
  GAME_WINDOW_TIME_STEP_MINUTES,
  parseDateInputValue,
  parseRequiredGameWindow,
  timeSlotFromMinutes,
  timeSlotMinutes,
  upcomingGameWindowTimeSlots,
} from "./game-window";
import { formatHeroKickoffTrailer, formatHomeKickoff } from "./home-countdown";
import {
  formatPricePerPlayerFils,
  parseOptionalPricePerPlayerFils,
} from "./price-per-player";
import {
  DEFAULT_QUALIFIERS_PER_POOL,
  defaultPoolCount,
  formatPoolSizeLine,
  TOURNAMENT_DEFAULT_TEAM_COUNT,
  TOURNAMENT_TEAM_MAX,
  TOURNAMENT_TEAM_MIN,
  TOURNAMENT_TEAM_STEP,
  type TournamentSizing,
} from "./tournament-sizing";
import {
  AMERICANO_PLAYER_MAX,
  AMERICANO_PLAYER_MIN,
  americanoTeamCountOfPlayers,
} from "./tournament-americano";
import {
  KING_COURT_MAX,
  KING_COURT_MIN,
  KING_TEAMS_PER_COURT,
} from "./tournament-king";
import { isMatchMinutes, matchMinutesStep } from "./match-minutes";
import { SOCIAL_TEAMS_PER_COURT, trimNamedCourts } from "./social-courts";
import type { CreateGameDraft } from "./create-game-draft";
import { courtCountLabel } from "./court-sport-copy";
import { footballSizeLabel } from "./football-size-copy";
import {
  FOOTBALL_SIDE_SIZES,
  footballPlayersAllowedBounds,
  isFootballSideSize,
} from "./game-shape";
import {
  gameRatingScopeLabel,
  groupRatingScopeNote,
  ratedScopeForGroup,
  ratingFlagsAtCreate,
  tembaRatingScopeNote,
  type GameRatingScope,
} from "./game-rating-scope";
import { DEFAULT_SPORT, SPORTS, sportOrDefault, type Sport } from "./sport";

export const CREATE_FLOW_STEP_COUNT = 4;

export type CreateFlowStep = 1 | 2 | 3 | 4;

export type CreateGameTypeId = "friendly_game" | "friendly_tournament";

export function createGameTypeCards(locale: Locale): readonly {
  id: CreateGameTypeId;
  title: string;
  description: string;
  rating: string;
}[] {
  const m = messagesFor(locale).createGame.typeCards;
  return [
    { id: "friendly_game", ...m.friendlyGame },
    { id: "friendly_tournament", ...m.friendlyTournament },
  ];
}

type CreateFlowLaterStep = {
  step: Exclude<CreateFlowStep, 1>;
  title: string;
};

export function createFlowLaterSteps(
  type: CreateGameTypeId | null,
  locale: Locale,
  sport: Sport = DEFAULT_SPORT,
): readonly CreateFlowLaterStep[] {
  const m = messagesFor(locale).createGame.steps;
  if (sport === "football") {
    return [
      { step: 2, title: m.where },
      { step: 3, title: m.when },
      { step: 4, title: m.sizeAndPrice },
    ];
  }
  if (type === "friendly_tournament") {
    return [
      { step: 2, title: m.whereAndWhen },
      { step: 3, title: m.formatAndPlayers },
      { step: 4, title: m.entryAndReview },
    ];
  }
  return [
    { step: 2, title: m.where },
    { step: 3, title: m.when },
    { step: 4, title: m.levelAndPrice },
  ];
}

/** A football Group only offers a Friendly game, so the Type step is skipped. */
export function createFlowFirstStep(sport: Sport): CreateFlowStep {
  return sport === "football" ? 2 : 1;
}

export function createFlowSeatsLabel(
  sport: Sport,
  size: { sideSize: number; playersAllowed: number },
  locale: Locale,
) {
  return sport === "football"
    ? footballSizeLabel(size.sideSize, size.playersAllowed, locale)
    : messagesFor(locale).createGame.openSeats;
}

export const FOOTBALL_SIDE_SIZE_PRESETS = [5, 7, 11] as const;

export function footballSideSizeStep(sideSize: number, direction: 1 | -1) {
  const index = FOOTBALL_SIDE_SIZES.findIndex((size) => size === sideSize);
  return FOOTBALL_SIDE_SIZES[index + direction] ?? sideSize;
}

export function changeFootballSideSize<
  T extends { sideSize: number; playersAllowed: number },
>(draft: T, sideSize: number): T {
  if (!isFootballSideSize(sideSize)) {
    return draft;
  }
  const oldBounds = footballPlayersAllowedBounds(draft.sideSize);
  const bounds = footballPlayersAllowedBounds(sideSize);
  const playersAllowed =
    draft.playersAllowed === oldBounds.min
      ? bounds.min
      : Math.min(Math.max(draft.playersAllowed, bounds.min), bounds.max);
  return { ...draft, sideSize, playersAllowed };
}

export function changeFootballPlayersAllowed<
  T extends { sideSize: number; playersAllowed: number },
>(draft: T, playersAllowed: number): T {
  const bounds = footballPlayersAllowedBounds(draft.sideSize);
  return {
    ...draft,
    playersAllowed: Math.min(Math.max(playersAllowed, bounds.min), bounds.max),
  };
}

/** A court price split across `players`, rounded up so the cap covers it. */
/**
 * The Rating choice on create (ADR-0066, ADR-0069). A Game rates on a
 * Verified Group (the Temba Level) and, on football, on a tier Group (Tier
 * points). A padel Group that is not Verified keeps only a Standing, so its
 * Games and every groupless Game skip the choice and stay Unrated.
 */
export function createRatingChoiceShown(args: {
  sport: Sport;
  hasGroup: boolean;
  groupVerified?: boolean;
}) {
  return (
    args.hasGroup && (args.sport === "football" || args.groupVerified === true)
  );
}

/**
 * Whether the create flow offers a Level range: always on padel, and on
 * football only for a Game that counts for Temba Level (ADR-0069), since the
 * range gates joining on that Level. A Public Game always has one: anyone may
 * take a seat on it (ADR-0122). `isPublic` is read only with no Group.
 */
export function createLevelRangeShown(args: {
  sport: Sport;
  hasGroup: boolean;
  groupVerified: boolean;
  rated: boolean;
  isPublic?: boolean;
}) {
  if (args.sport !== "football") {
    return true;
  }
  if (args.isPublic && !args.hasGroup) {
    return true;
  }
  return ratingFlagsAtCreate(args).rated;
}

export type CreateRatingOption = {
  rated: boolean;
  label: string;
  description: string | null;
};

export function createRatingChoice(args: {
  groupVerified: boolean;
  rated: boolean;
  locale: Locale;
  sport?: Sport;
}): {
  title: string;
  scope: GameRatingScope;
  scopeLabel: string;
  note: string;
  options: readonly CreateRatingOption[];
} {
  const m = messagesFor(args.locale).you.ratingScope;
  const ratedScope = ratedScopeForGroup(args.groupVerified, args.sport);
  const scope = args.rated ? ratedScope : "unrated";
  const notes: Record<GameRatingScope, string> = {
    temba: tembaRatingScopeNote(args.locale, args.sport),
    group: groupRatingScopeNote(args.locale, args.sport),
    unrated: m.unrated_note,
  };
  return {
    title: m.title,
    scope,
    scopeLabel: gameRatingScopeLabel(scope, args.locale, args.sport),
    note: notes[scope],
    options: [
      {
        rated: true,
        label: m.rated,
        description: gameRatingScopeLabel(ratedScope, args.locale, args.sport),
      },
      { rated: false, label: m.unrated, description: null },
    ],
  };
}

export function splitCostAcrossPlayers(priceFils: number, players: number) {
  return Math.ceil(priceFils / Math.max(players, 1));
}

export const CREATE_FLOW_DURATIONS = [60, 90, 120] as const;

export const CREATE_FLOW_MATCH_MINUTE_CHIPS = [20, 30, 45] as const;

/** Where the Game length field starts when the minus or plus is pressed on "Not set". */
export const CREATE_FLOW_MATCH_MINUTES_START = 30;

/** A Social's Game length is optional (ADR-0117): the empty string is "Not set". */
export const MATCH_MINUTES_NOT_SET = "";

export type CreateTournamentShape =
  | "groups_only"
  | "groups_then_knockout"
  | "knockout_only"
  | "king_of_the_court"
  | "rounds"
  | "americano";

export const DEFAULT_TOURNAMENT_SHAPE: CreateTournamentShape = "groups_only";

export function tournamentShapeOptions(locale: Locale): readonly {
  id: CreateTournamentShape;
  title: string;
  description: string;
}[] {
  const messages = messagesFor(locale);
  const m = messages.createGame.shapes;
  return [
    { id: "groups_only", ...m.groupsOnly },
    { id: "rounds", ...m.rounds },
    { id: "knockout_only", ...m.knockoutOnly },
    { id: "groups_then_knockout", ...m.groupsThenKnockout },
    { id: "king_of_the_court", ...messages.tournamentKing.shape },
    { id: "americano", ...messages.tournamentAmericano.shape },
  ];
}

export function parseCreateTournamentShape(
  value: unknown,
): CreateTournamentShape | null {
  return value === "groups_only" ||
    value === "groups_then_knockout" ||
    value === "knockout_only" ||
    value === "king_of_the_court" ||
    value === "rounds" ||
    value === "americano"
    ? value
    : null;
}

export function createShapeHasPools(shape: CreateTournamentShape) {
  return (
    shape !== "knockout_only" &&
    shape !== "king_of_the_court" &&
    shape !== "americano"
  );
}

/** The Rounds shape is always one Pool, so it has no Groups control. */
export function createShapeChoosesPools(shape: CreateTournamentShape) {
  return createShapeHasPools(shape) && shape !== "rounds";
}

export type CreateFlowDuration = (typeof CREATE_FLOW_DURATIONS)[number];

export const VISIBLE_GROUP_CHIP_COUNT = 3;

export const VISIBLE_START_SLOT_COUNT = 7;

export const CREATE_FLOW_FIELD_IDS: Record<string, string> = {
  groupId: "game-group",
  venueId: "game-venue",
  courtId: "game-court",
  courtIds: "game-court",
  pricePerPlayerFils: "game-price-per-player",
  levelMinTenths: "game-level-min",
  levelMaxTenths: "game-level-max",
  windowStart: "game-window-start",
  windowEnd: "game-window-finish",
  teamCount: "tournament-team-count",
  tournamentShape: "tournament-shape",
  poolCount: "tournament-pool-count",
  roundCount: "tournament-round-count",
  qualifiersPerPool: "tournament-qualifiers-per-pool",
  matchMinutes: "tournament-match-minutes",
  name: "tournament-name",
  customName: "game-custom-name",
  sideSize: "game-side-size",
  playersAllowed: "game-players-allowed",
};

const WHERE_FIELDS = new Set(["groupId", "venueId", "courtId"]);

const SOCIAL_SHAPE_FIELDS = new Set([
  "tournamentShape",
  "teamCount",
  "courtIds",
  "poolCount",
  "roundCount",
  "qualifiersPerPool",
  "matchMinutes",
]);

/**
 * The step a server field belongs to. A Social sets its day and times with
 * the place on step 2 and its size and Courts with the format on step 3; a
 * Friendly game keeps its times on step 3.
 */
export function createFlowStepForField(
  field: string,
  type: CreateGameTypeId | null = "friendly_game",
): CreateFlowStep {
  if (WHERE_FIELDS.has(field)) {
    return 2;
  }
  if (field.startsWith("window")) {
    return type === "friendly_tournament" ? 2 : 3;
  }
  if (SOCIAL_SHAPE_FIELDS.has(field)) {
    return 3;
  }
  return 4;
}

export type FriendlyGameDraft = {
  groupId: string;
  venueId: string;
  day: string;
  startTime: string;
  finishTime: string;
  /** With no Group, the draft is a Public Game. */
  isPublic?: boolean;
};

/**
 * A Public Game is a groupless Friendly game (ADR-0071) that only an Operator
 * creates (ADR-0122), so the create flow offers it to an Operator, on the
 * Friendly game type, and never from inside a Group.
 */
export function publicGameOffered(
  type: CreateGameTypeId | null,
  viewer: { operator: boolean; fromGroup?: boolean } = { operator: true },
) {
  return type === "friendly_game" && viewer.operator && !viewer.fromGroup;
}

export function isPublicGameDraft(draft: {
  groupId: string;
  isPublic?: boolean;
}) {
  return !draft.groupId && draft.isPublic === true;
}

export type CreateFlowFieldIssue = {
  ok: false;
  field: string;
  message: string;
  elementId: string;
};

export function validateFriendlyGameWhere(
  groupId: string,
  venueId: string,
  locale: Locale,
  publicGame = false,
): { ok: true } | CreateFlowFieldIssue {
  const m = messagesFor(locale).createGame.validation;
  if (!groupId && !publicGame) {
    return {
      ok: false,
      field: "groupId",
      message: m.pickGroup,
      elementId: CREATE_FLOW_FIELD_IDS.groupId ?? "game-group",
    };
  }
  if (!venueId) {
    return {
      ok: false,
      field: "venueId",
      message: m.pickVenue,
      elementId: CREATE_FLOW_FIELD_IDS.venueId ?? "game-venue",
    };
  }
  return { ok: true };
}

export function validateFriendlyGameWhen(
  day: string,
  startTime: string,
  finishTime: string,
  locale: Locale,
  now: Date = new Date(),
): { ok: true; windowStart: Date; windowEnd: Date } | CreateFlowFieldIssue {
  const m = messagesFor(locale).createGame.validation;
  if (!parseDateInputValue(day)) {
    return {
      ok: false,
      field: "windowStart",
      message: m.pickDay,
      elementId: "game-window-day",
    };
  }
  const slots = upcomingGameWindowTimeSlots(day, now);
  if (!startTime || !slots.includes(startTime)) {
    return {
      ok: false,
      field: "windowStart",
      message: m.pickStartTime,
      elementId: CREATE_FLOW_FIELD_IDS.windowStart ?? "game-window-start",
    };
  }
  if (!finishTime || !GAME_WINDOW_FINISH_SLOTS.includes(finishTime)) {
    return {
      ok: false,
      field: "windowEnd",
      message: m.pickFinishTime,
      elementId: CREATE_FLOW_FIELD_IDS.windowEnd ?? "game-window-finish",
    };
  }
  if (finishTime < startTime) {
    return {
      ok: false,
      field: "windowEnd",
      message: m.finishAfterStart,
      elementId: CREATE_FLOW_FIELD_IDS.windowEnd ?? "game-window-finish",
    };
  }
  const parsed = parseRequiredGameWindow(day, startTime, finishTime);
  if (!parsed) {
    return {
      ok: false,
      field: "windowEnd",
      message: m.pickFinishTime,
      elementId: CREATE_FLOW_FIELD_IDS.windowEnd ?? "game-window-finish",
    };
  }
  return { ok: true, ...parsed };
}

/** A Social's Game length as typed. Empty is "Not set", which is allowed. */
export function parseCreateMatchMinutes(
  value: string,
  locale: Locale,
): { ok: true; minutes: number | null } | { ok: false; message: string } {
  const message = messagesFor(locale).createGame.matchMinutes;
  const trimmed = value.trim();
  if (trimmed === MATCH_MINUTES_NOT_SET) {
    return { ok: true, minutes: null };
  }
  if (!/^\d+$/.test(trimmed) || !isMatchMinutes(Number(trimmed))) {
    return { ok: false, message };
  }
  return { ok: true, minutes: Number(trimmed) };
}

/** The minus and plus beside the Game length: five minutes at a time, starting from "Not set". */
export function nudgeCreateMatchMinutes(value: string, direction: 1 | -1) {
  const trimmed = value.trim();
  const minutes = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
  if (minutes == null || !isMatchMinutes(minutes)) {
    return String(CREATE_FLOW_MATCH_MINUTES_START);
  }
  return String(matchMinutesStep(minutes, direction) ?? minutes);
}

export type CreateSizeBounds = {
  /** An Americano counts players; every other shape counts Game teams. */
  unit: "teams" | "players";
  min: number;
  max: number;
  step: number;
};

/**
 * How big a Social of a shape may be, in the unit its stepper counts. King of
 * the court seats two Game teams a Court on two to six Courts; an Americano
 * plays in fours.
 */
export function createSizeBounds(
  shape: CreateTournamentShape,
): CreateSizeBounds {
  if (shape === "americano") {
    return {
      unit: "players",
      min: AMERICANO_PLAYER_MIN,
      max: AMERICANO_PLAYER_MAX,
      step: 4,
    };
  }
  if (shape === "king_of_the_court") {
    return {
      unit: "teams",
      min: KING_COURT_MIN * KING_TEAMS_PER_COURT,
      max: KING_COURT_MAX * KING_TEAMS_PER_COURT,
      step: KING_TEAMS_PER_COURT,
    };
  }
  return {
    unit: "teams",
    min: TOURNAMENT_TEAM_MIN,
    max: TOURNAMENT_TEAM_MAX,
    step: TOURNAMENT_TEAM_STEP,
  };
}

/** The number on the size stepper: players for an Americano, Game teams otherwise. */
export function createSizeValue(
  shape: CreateTournamentShape,
  teamCount: number,
) {
  return shape === "americano" ? teamCount * SOCIAL_TEAMS_PER_COURT : teamCount;
}

/** The Game team count a size on the stepper stands for, kept inside the shape's bounds. */
export function createTeamCountOfSize(
  shape: CreateTournamentShape,
  size: number,
) {
  const bounds = createSizeBounds(shape);
  const stepped =
    bounds.min + Math.round((size - bounds.min) / bounds.step) * bounds.step;
  const clamped = Math.min(bounds.max, Math.max(bounds.min, stepped));
  return shape === "americano" ? americanoTeamCountOfPlayers(clamped) : clamped;
}

export function validateTournamentName(
  name: string,
  locale: Locale,
): { ok: true; name: string } | CreateFlowFieldIssue {
  const trimmed = name.trim();
  if (!trimmed) {
    return {
      ok: false,
      field: "name",
      message: messagesFor(locale).createGame.validation.nameTournament,
      elementId: "tournament-name",
    };
  }
  return { ok: true, name: trimmed };
}

// The step helpers below read only `.ok`, so the message's language is moot.
export function firstIncompleteFriendlyTournamentStep(
  draft: FriendlyGameDraft & { matchMinutes: string },
  now: Date = new Date(),
): 2 | 3 | 4 {
  if (!draft.groupId || !draft.venueId) {
    return 2;
  }
  if (
    !validateFriendlyGameWhen(
      draft.day,
      draft.startTime,
      draft.finishTime,
      DEFAULT_LOCALE,
      now,
    ).ok
  ) {
    return 2;
  }
  if (!parseCreateMatchMinutes(draft.matchMinutes, DEFAULT_LOCALE).ok) {
    return 3;
  }
  return 4;
}

export function firstIncompleteFriendlyGameStep(
  draft: FriendlyGameDraft,
  now: Date = new Date(),
): 2 | 3 | 4 {
  if ((!draft.groupId && !isPublicGameDraft(draft)) || !draft.venueId) {
    return 2;
  }
  if (
    !validateFriendlyGameWhen(
      draft.day,
      draft.startTime,
      draft.finishTime,
      DEFAULT_LOCALE,
      now,
    ).ok
  ) {
    return 3;
  }
  return 4;
}

export function resolveCreateFlowStep(input: {
  type: CreateGameTypeId | null;
  requestedStep: CreateFlowStep | null;
  draft: FriendlyGameDraft & { matchMinutes?: string };
  now?: Date;
}): CreateFlowStep {
  if (input.type == null) {
    return 1;
  }
  if (input.requestedStep == null) {
    return 2;
  }
  if (input.requestedStep === 1) {
    return 1;
  }
  const first =
    input.type === "friendly_tournament"
      ? firstIncompleteFriendlyTournamentStep(
          {
            ...input.draft,
            matchMinutes: input.draft.matchMinutes ?? MATCH_MINUTES_NOT_SET,
          },
          input.now,
        )
      : firstIncompleteFriendlyGameStep(input.draft, input.now);
  return input.requestedStep > first ? first : input.requestedStep;
}

export function parseCreateFlowType(
  value: string | null,
): CreateGameTypeId | null {
  if (value === "friendly_game" || value === "friendly_tournament") {
    return value;
  }
  return null;
}

export function parseCreateFlowStep(
  value: string | null,
): CreateFlowStep | null {
  if (value === "1" || value === "2" || value === "3" || value === "4") {
    return Number(value) as CreateFlowStep;
  }
  return null;
}

export type CreateGameFlowTarget = {
  groupId: string | null;
  type: CreateGameTypeId | null;
  step: CreateFlowStep | null;
};

export function createGameFlowTarget(
  input: Partial<CreateGameFlowTarget>,
): CreateGameFlowTarget {
  return {
    groupId: input.groupId === "" ? null : (input.groupId ?? null),
    type: input.type ?? null,
    step: input.step ?? null,
  };
}

export function friendlyTournamentCreateTarget(
  groupId?: string | null,
): CreateGameFlowTarget {
  return createGameFlowTarget({ groupId, type: "friendly_tournament" });
}

export function createVenueCopy(
  picker: {
    locked: boolean;
    groupKind: "club" | "loose" | "none";
    venues: { archivedAt: Date | string | null }[];
  },
  locale: Locale,
  options?: { manyCourts?: boolean; sport?: Sport },
) {
  const m = messagesFor(locale).createGame.venue;
  const football = options?.sport === "football";
  const optional = options?.manyCourts
    ? m.courtsOptional
    : football
      ? m.pitchOptional
      : m.courtOptional;
  const skip = options?.manyCourts
    ? m.skipCourts
    : football
      ? m.skipPitch
      : m.skipCourt;
  if (picker.locked) {
    if (picker.venues[0]?.archivedAt) {
      return m.lockedArchived(skip);
    }
    return m.lockedLinked(optional);
  }
  return m.pick(optional);
}

export function venueCardMeta(
  courtCount: number,
  city: string,
  locale: Locale,
  sport: Sport = DEFAULT_SPORT,
) {
  const m = messagesFor(locale).createGame;
  const courts =
    sport === "football"
      ? courtCountLabel(courtCount, sport, locale)
      : m.court.venueCount(courtCount);
  return m.venue.cardMeta(courts, city);
}

export function venueMatchesQuery(
  venue: { name: string; city: string },
  query: string,
) {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return [venue.name, venue.city].some((part) =>
    part.toLowerCase().includes(needle),
  );
}

export function visibleCreateGroups<T extends { id: string }>(
  groups: readonly T[],
  selectedId: string,
  count = VISIBLE_GROUP_CHIP_COUNT,
): T[] {
  const head = groups.slice(0, count);
  if (!selectedId || head.some((group) => group.id === selectedId)) {
    return [...head];
  }
  const selected = groups.find((group) => group.id === selectedId);
  if (!selected) {
    return [...head];
  }
  return [selected, ...head.filter((group) => group.id !== selected.id)].slice(
    0,
    count,
  );
}

export function createFlowDayOptions(
  now: Date = new Date(),
  count = 5,
): Date[] {
  const start = earliestGameWindowDay(now);
  return Array.from({ length: count }, (_, index) =>
    addProductDays(start, index),
  );
}

export function previewStartSlots(
  slots: readonly string[],
  selected: string,
  expanded: boolean,
): readonly string[] {
  if (expanded || slots.length <= VISIBLE_START_SLOT_COUNT) {
    return slots;
  }
  const head = slots.slice(0, VISIBLE_START_SLOT_COUNT);
  if (selected && slots.includes(selected) && !head.includes(selected)) {
    return [...head.slice(0, VISIBLE_START_SLOT_COUNT - 1), selected];
  }
  return head;
}

export function finishSlotForDuration(
  startTime: string,
  minutes: number,
): string | null {
  const startMinutes = timeSlotMinutes(startTime);
  if (
    startMinutes == null ||
    !GAME_WINDOW_TIME_SLOTS.includes(startTime) ||
    minutes % GAME_WINDOW_TIME_STEP_MINUTES !== 0
  ) {
    return null;
  }
  const finish = timeSlotFromMinutes(startMinutes + minutes);
  return GAME_WINDOW_FINISH_SLOTS.includes(finish) ? finish : null;
}

export function matchingDurationPreset(
  startTime: string,
  finishTime: string,
): CreateFlowDuration | null {
  const startMinutes = timeSlotMinutes(startTime);
  const finishMinutes = timeSlotMinutes(finishTime);
  if (
    startMinutes == null ||
    finishMinutes == null ||
    !GAME_WINDOW_TIME_SLOTS.includes(startTime) ||
    !GAME_WINDOW_FINISH_SLOTS.includes(finishTime)
  ) {
    return null;
  }
  const minutes = finishMinutes - startMinutes;
  return CREATE_FLOW_DURATIONS.find((preset) => preset === minutes) ?? null;
}

export function friendlyGameKickoff(
  day: string,
  startTime: string,
  finishTime: string,
  locale: Locale,
): { time: string; trailer: string } | null {
  const parsed = parseRequiredGameWindow(day, startTime, finishTime);
  if (!parsed || parsed.windowEnd.getTime() < parsed.windowStart.getTime()) {
    return null;
  }
  const kickoff = formatHomeKickoff(parsed.windowStart, locale);
  return {
    time: kickoff.time,
    trailer: formatHeroKickoffTrailer(
      parsed.windowStart,
      parsed.windowEnd,
      locale,
    ),
  };
}

/** The date on one line and the place on the next, so neither needs a separator. */
export function friendlyGamePreviewLines(input: {
  day: string;
  groupName: string | null;
  venueName: string | null;
  courtName: string | null;
  locale: Locale;
}): string[] {
  const dayLabel = input.day ? formatDayLabel(input.day, input.locale) : null;
  const place = [input.venueName ?? input.groupName, input.courtName]
    .filter((part): part is string => Boolean(part))
    .join(messagesFor(input.locale).createGame.edit.listSeparator);
  return [dayLabel, place].filter((line): line is string => Boolean(line));
}

export function levelBandIndex(value: string): number | null {
  if (!isAssignableDisplayLevelBand(value)) {
    return null;
  }
  return ASSIGNABLE_DISPLAY_LEVEL_BANDS.indexOf(value);
}

export function applyLevelBoundChange(
  current: { min: LevelBandSelectValue; max: LevelBandSelectValue },
  bound: "min" | "max",
  next: LevelBandSelectValue,
): { min: LevelBandSelectValue; max: LevelBandSelectValue } {
  const min = bound === "min" ? next : current.min;
  const max = bound === "max" ? next : current.max;
  const minIndex = levelBandIndex(min);
  const maxIndex = levelBandIndex(max);
  if (minIndex == null || maxIndex == null || minIndex <= maxIndex) {
    return { min, max };
  }
  return { min: next, max: next };
}

export function isLevelBoundDisabled(
  bound: "min" | "max",
  band: AssignableDisplayLevelBand,
  other: LevelBandSelectValue,
): boolean {
  const bandIndex = levelBandIndex(band);
  const otherIndex = levelBandIndex(other);
  if (bandIndex == null || otherIndex == null) {
    return false;
  }
  return bound === "min" ? bandIndex > otherIndex : bandIndex < otherIndex;
}

export function createFlowPriceChips(locale: Locale): readonly {
  label: string;
  value: string;
}[] {
  return [
    { label: messagesFor(locale).createGame.price.free, value: "0" },
    { label: "3.500", value: "3.50" },
    { label: "4.250", value: "4.25" },
    { label: "4.500", value: "4.50" },
    { label: "5.250", value: "5.25" },
    { label: "6.000", value: "6.00" },
    { label: "6.500", value: "6.50" },
    { label: "7.000", value: "7.00" },
    { label: "7.500", value: "7.50" },
  ];
}

export function priceChipIsSelected(chipValue: string, input: string) {
  // Only `.ok` and the fils are read here, so the message's language is moot.
  const chip = parseOptionalPricePerPlayerFils(chipValue, DEFAULT_LOCALE);
  const current = parseOptionalPricePerPlayerFils(input, DEFAULT_LOCALE);
  if (!chip.ok || !current.ok || chip.fils == null || current.fils == null) {
    return false;
  }
  return chip.fils === current.fils;
}

export function dayChipValue(date: Date) {
  return formatDateInputValue(date);
}

export function earliestCreateDay(now: Date = new Date()) {
  return formatDateInputValue(earliestGameWindowDay(now));
}

export function openLevelRange(): {
  min: LevelBandSelectValue;
  max: LevelBandSelectValue;
} {
  return { min: LEVEL_BAND_SELECT_NONE, max: LEVEL_BAND_SELECT_NONE };
}

export function friendlyTournamentDayLabel(day: string, locale: Locale) {
  const date = parseDateInputValue(day);
  if (!date) {
    return null;
  }
  return formatDayMonth(date, locale, { weekday: "short" });
}

export function friendlyTournamentDefaultName(day: string, locale: Locale) {
  const m = messagesFor(locale).createGame.tournament;
  const label = friendlyTournamentDayLabel(day, locale);
  return label ? m.defaultName(label) : m.defaultNameNoDay;
}

export function friendlyTournamentGroupsLine(
  sizing: TournamentSizing,
  locale: Locale,
) {
  return formatPoolSizeLine(sizing, locale);
}

export function friendlyTournamentFormatLabel(
  poolCount: number,
  locale: Locale,
  thenKnockout = false,
) {
  const m = messagesFor(locale).createGame.tournament;
  const groups = m.groups(poolCount);
  return thenKnockout ? m.groupsThenKnockout(groups) : groups;
}

export function knockoutMatchCountLabel(matches: number, locale: Locale) {
  return messagesFor(locale).createGame.tournament.knockoutMatches(matches);
}

export function friendlyTournamentMatchCountLabel(
  poolMatches: number,
  locale: Locale,
) {
  return messagesFor(locale).createGame.tournament.groupMatches(poolMatches);
}

export function friendlyTournamentPreviewDetail(input: {
  day: string;
  venueName: string | null;
  courtNames: readonly string[];
  locale: Locale;
}) {
  const dayLabel = input.day
    ? friendlyTournamentDayLabel(input.day, input.locale)
    : null;
  const { common } = messagesFor(input.locale);
  const courts =
    input.courtNames.length > 0
      ? input.courtNames.map(common.isolate).join(common.listSeparator)
      : null;
  return [dayLabel, input.venueName, courts]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

export function friendlyTournamentCourtsLabel(
  names: readonly string[],
  locale: Locale,
) {
  const { common } = messagesFor(locale);
  if (names.length === 0) {
    return common.none;
  }
  return names.map(common.isolate).join(common.listSeparator);
}

export function gameTeamOfTwoCopy(price: string, locale: Locale) {
  const m = messagesFor(locale).createGame.price;
  const parsed = parseOptionalPricePerPlayerFils(price, locale);
  if (!parsed.ok || parsed.fils == null) {
    return null;
  }
  const doubled = parsed.fils * 2;
  if (doubled === 0) {
    return m.teamOfTwo(m.amount("0.000"));
  }
  const formatted = formatPricePerPlayerFils(doubled, locale);
  if (!formatted) {
    return null;
  }
  return m.teamOfTwo(formatted);
}

export type CreateWindowTimes = { startTime: string; finishTime: string };

export function reconcileWindowForDay(
  current: CreateWindowTimes,
  day: string,
  now: Date,
  finishAtStart: "allowed" | "blocked",
): CreateWindowTimes {
  const slots = upcomingGameWindowTimeSlots(day, now);
  if (current.startTime && !slots.includes(current.startTime)) {
    return { startTime: "", finishTime: "" };
  }
  const finishTooEarly =
    finishAtStart === "allowed"
      ? current.finishTime < current.startTime
      : current.finishTime <= current.startTime;
  if (
    current.finishTime &&
    (!GAME_WINDOW_FINISH_SLOTS.includes(current.finishTime) ||
      (current.startTime && finishTooEarly))
  ) {
    return { startTime: current.startTime, finishTime: "" };
  }
  return current;
}

export function selectStartSlot(
  current: CreateWindowTimes,
  slot: string,
  keepDuration: boolean,
): CreateWindowTimes {
  const preset = keepDuration
    ? matchingDurationPreset(current.startTime, current.finishTime)
    : null;
  if (preset) {
    return {
      startTime: slot,
      finishTime: finishSlotForDuration(slot, preset) ?? "",
    };
  }
  return {
    startTime: slot,
    finishTime:
      current.finishTime && current.finishTime <= slot
        ? ""
        : current.finishTime,
  };
}

export function selectDurationFinish(
  startTime: string,
  minutes: number,
): string {
  return finishSlotForDuration(startTime, minutes) ?? "";
}

export function resetCreateBranch(
  draft: CreateGameDraft,
  type: CreateGameTypeId,
  locale: Locale,
): CreateGameDraft {
  if (type === "friendly_game") {
    return {
      ...draft,
      courtIds: [],
      teamCount: TOURNAMENT_DEFAULT_TEAM_COUNT,
      tournamentShape: DEFAULT_TOURNAMENT_SHAPE,
      poolCount: defaultPoolCount(TOURNAMENT_DEFAULT_TEAM_COUNT),
      qualifiersPerPool: DEFAULT_QUALIFIERS_PER_POOL,
      matchMinutes: MATCH_MINUTES_NOT_SET,
      nameTouched: false,
      name: friendlyTournamentDefaultName(draft.day, locale),
      isPublic: false,
      allowSoloRegister: true,
      organizerMakesTeams: false,
    };
  }
  return {
    ...draft,
    courtId: "none",
    customName: "",
    isPublic: isPublicGameDraft(draft) ? false : draft.isPublic,
  };
}

export function changeCreateDay<
  T extends { day: string; name: string; nameTouched: boolean },
>(draft: T, day: string, locale: Locale): T {
  return {
    ...draft,
    day,
    name: draft.nameTouched
      ? draft.name
      : friendlyTournamentDefaultName(day, locale),
  };
}

export function changeCreateGroup(
  draft: CreateGameDraft,
  groupId: string,
): CreateGameDraft {
  return {
    ...draft,
    groupId,
    venueId: "",
    courtId: "none",
    courtIds: [],
    isPublic: false,
    newPlayersAsk: true,
  };
}

/**
 * Show it in Public too: a Verified Group's Game listed in Public, where a
 * new player joins the Group to take a seat (ADR-0122). Such a Game cannot
 * be a Hidden Game, so turning it on drops that setting.
 */
export function showGroupGameInPublic(
  draft: CreateGameDraft,
  shown: boolean,
): CreateGameDraft {
  if (!draft.groupId) {
    return draft;
  }
  return {
    ...draft,
    isPublic: shown,
    isHidden: shown ? false : draft.isHidden,
  };
}

/** Whether the draft is a Group's Game that is also shown in Public. */
export function isGroupGameShownInPublic(draft: {
  groupId: string;
  isPublic?: boolean;
}) {
  return Boolean(draft.groupId) && draft.isPublic === true;
}

/** Picking Public game drops the Group and its Venue: a Public Game has none. */
export function choosePublicGame(draft: CreateGameDraft): CreateGameDraft {
  return { ...changeCreateGroup(draft, ""), isPublic: true };
}

/**
 * A Public Game's sport is the creator's pick. The partner Venues on offer
 * depend on it, so a new sport drops the Venue and its Court.
 */
export function choosePublicGameSport(
  draft: CreateGameDraft,
  sport: Sport,
): CreateGameDraft {
  if (sport === draft.publicSport) {
    return draft;
  }
  return {
    ...draft,
    publicSport: sport,
    venueId: "",
    courtId: "none",
    courtIds: [],
  };
}

/** The sport being created: a Public Game's pick, else the Group's. */
export function createDraftSport(
  draft: Pick<CreateGameDraft, "groupId" | "isPublic" | "publicSport">,
  groupSport: string | null | undefined,
): Sport {
  return isPublicGameDraft(draft)
    ? draft.publicSport
    : sportOrDefault(groupSport);
}

/** The sport chips under the Public game choice. */
export function publicGameSportOptions(selected: Sport, locale: Locale) {
  const m = messagesFor(locale).common;
  return SPORTS.map((sport) => ({
    sport,
    label: m[sport],
    selected: sport === selected,
  }));
}

export function changeCreateVenue(
  draft: CreateGameDraft,
  venueId: string,
): CreateGameDraft {
  if (venueId === draft.venueId) {
    return draft;
  }
  return { ...draft, venueId, courtId: "none", courtIds: [] };
}

/** A new Court count keeps the Courts already named, up to the count. */
export function keepNamedCourts<T extends { courtIds: readonly string[] }>(
  draft: T,
  courtCount: number,
): T {
  return draft.courtIds.length <= courtCount
    ? draft
    : { ...draft, courtIds: trimNamedCourts(draft.courtIds, courtCount) };
}

export function createDayChipLabel(
  option: Date,
  now: Date,
  locale: Locale,
): string {
  return dayChipValue(option) === formatDateInputValue(now)
    ? messagesFor(locale).common.today
    : formatWeekday(option, "short", locale);
}

export type CreateGroupOption = {
  id: string;
  name: string | null;
  venueName: string | null;
  sport?: string | null;
  verified: boolean;
  memberCount?: number;
};

export type CreateVenuePicker = {
  locked: boolean;
  groupKind: "club" | "loose" | "none";
  venues: {
    id: string;
    name: string;
    city: string;
    archivedAt: Date | string | null;
    /** A partner Venue: a Public Game played here counts (ADR-0122). */
    isPartner?: boolean;
    courts: { id: string; name: string }[];
  }[];
  recentCourtIds: readonly string[];
};
