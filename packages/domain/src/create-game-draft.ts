import type { Locale } from "@repo/i18n/locale";

import {
  DEFAULT_TOURNAMENT_SHAPE,
  MATCH_MINUTES_NOT_SET,
  earliestCreateDay,
  friendlyTournamentDefaultName,
  parseCreateTournamentShape,
  type CreateGameTypeId,
  type CreateTournamentShape,
} from "./create-game-flow";
import { parseDateInputValue } from "./game-window";
import { isGameGenderTag, type GameGenderTag } from "./game-gender-tag";
import { DEFAULT_FOOTBALL_SIDE_SIZE, isFootballSideSize } from "./game-shape";
import { isAssignableDisplayLevelBand, LEVEL_BANDS } from "./level-bands";
import {
  LEVEL_BAND_SELECT_NONE,
  type LevelBandSelectValue,
} from "./level-range";
import { DEFAULT_SPORT, isSport, type Sport } from "./sport";
import {
  DEFAULT_QUALIFIERS_PER_POOL,
  defaultPoolCount,
  TOURNAMENT_DEFAULT_TEAM_COUNT,
} from "./tournament-sizing";

export type CreateGameDraft = {
  groupId: string;
  venueId: string;
  courtId: string;
  courtIds: string[];
  day: string;
  startTime: string;
  finishTime: string;
  pricePerPlayer: string;
  levelMin: LevelBandSelectValue;
  levelMax: LevelBandSelectValue;
  preferLevelRange: boolean;
  teamCount: number;
  tournamentShape: CreateTournamentShape;
  poolCount: number;
  qualifiersPerPool: number;
  /** A Social's Game length as typed; empty is "Not set" (ADR-0117). */
  matchMinutes: string;
  name: string;
  nameTouched: boolean;
  customName: string;
  /** With no Group, a Public Game; with one, the Group's Game is also shown in Public (ADR-0122). */
  isPublic: boolean;
  /** Shown in Public: a new player asks the Group first, or joins it straight away. */
  newPlayersAsk: boolean;
  /** A Public Game has no Group to take its sport from, so the creator picks it. */
  publicSport: Sport;
  allowSoloRegister: boolean;
  /** Alone only: everyone signs up alone and the Organizer makes the teams (ADR-0096). */
  organizerMakesTeams: boolean;
  sideSize: number;
  playersAllowed: number;
  /** False when the creator picked Unrated (ADR-0053). */
  rated: boolean;
  /** Sent only with a price above zero. */
  trackPayments: boolean;
  /** Football only, read while payments are tracked. */
  keepersPlayFree: boolean;
  /** A label for who the Game is meant for; null leaves it untagged. */
  genderTag: GameGenderTag | null;
  /** Organizers approve who joins (ADR-0121). */
  requiresApproval: boolean;
  /** A Hidden Game; read only where the Game has a Group (ADR-0121). */
  isHidden: boolean;
};

type DraftStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

// 2: a Social sets its day on step 2, and its Round count is no longer asked (ADR-0117).
const DRAFT_VERSION = 2;

const CREATE_GAME_TYPES: readonly CreateGameTypeId[] = [
  "friendly_game",
  "friendly_tournament",
];

export function initialCreateGameDraft(
  now: Date,
  locale: Locale,
): CreateGameDraft {
  const day = earliestCreateDay(now);
  return {
    groupId: "",
    venueId: "",
    courtId: "none",
    courtIds: [],
    day,
    startTime: "",
    finishTime: "",
    pricePerPlayer: "",
    levelMin: LEVEL_BAND_SELECT_NONE,
    levelMax: LEVEL_BAND_SELECT_NONE,
    preferLevelRange: false,
    teamCount: TOURNAMENT_DEFAULT_TEAM_COUNT,
    tournamentShape: DEFAULT_TOURNAMENT_SHAPE,
    poolCount: defaultPoolCount(TOURNAMENT_DEFAULT_TEAM_COUNT),
    qualifiersPerPool: DEFAULT_QUALIFIERS_PER_POOL,
    matchMinutes: MATCH_MINUTES_NOT_SET,
    name: friendlyTournamentDefaultName(day, locale),
    nameTouched: false,
    customName: "",
    isPublic: false,
    newPlayersAsk: true,
    publicSport: DEFAULT_SPORT,
    allowSoloRegister: true,
    organizerMakesTeams: false,
    sideSize: DEFAULT_FOOTBALL_SIDE_SIZE,
    playersAllowed: 2 * DEFAULT_FOOTBALL_SIDE_SIZE,
    rated: true,
    trackPayments: false,
    keepersPlayFree: true,
    genderTag: null,
    requiresApproval: false,
    isHidden: false,
  };
}

export function createGameDraftStorageKey(type: CreateGameTypeId) {
  return `temba:create-game-draft:${type}`;
}

export function serializeCreateGameDraft(draft: CreateGameDraft) {
  return JSON.stringify({
    version: DRAFT_VERSION,
    groupId: draft.groupId,
    venueId: draft.venueId,
    courtId: draft.courtId,
    courtIds: draft.courtIds,
    day: draft.day,
    startTime: draft.startTime,
    finishTime: draft.finishTime,
    pricePerPlayer: draft.pricePerPlayer,
    levelMin: draft.levelMin,
    levelMax: draft.levelMax,
    preferLevelRange: draft.preferLevelRange,
    teamCount: draft.teamCount,
    tournamentShape: draft.tournamentShape,
    poolCount: draft.poolCount,
    qualifiersPerPool: draft.qualifiersPerPool,
    matchMinutes: draft.matchMinutes,
    name: draft.name,
    nameTouched: draft.nameTouched,
    customName: draft.customName,
    isPublic: draft.isPublic,
    newPlayersAsk: draft.newPlayersAsk,
    publicSport: draft.publicSport,
    allowSoloRegister: draft.allowSoloRegister,
    organizerMakesTeams: draft.organizerMakesTeams,
    sideSize: draft.sideSize,
    playersAllowed: draft.playersAllowed,
    rated: draft.rated,
    trackPayments: draft.trackPayments,
    keepersPlayFree: draft.keepersPlayFree,
    genderTag: draft.genderTag,
    requiresApproval: draft.requiresApproval,
    isHidden: draft.isHidden,
  });
}

function isLevelBandSelectValue(value: unknown): value is LevelBandSelectValue {
  return (
    typeof value === "string" &&
    (value === LEVEL_BAND_SELECT_NONE ||
      LEVEL_BANDS.some((band) => band === value) ||
      isAssignableDisplayLevelBand(value))
  );
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

export function parseCreateGameDraft(
  raw: string | null,
): CreateGameDraft | null {
  if (!raw) {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const tournamentShape =
    record.tournamentShape === undefined
      ? DEFAULT_TOURNAMENT_SHAPE
      : parseCreateTournamentShape(record.tournamentShape);
  const qualifiersPerPool =
    record.qualifiersPerPool === undefined
      ? DEFAULT_QUALIFIERS_PER_POOL
      : record.qualifiersPerPool;
  const sideSize =
    record.sideSize === undefined
      ? DEFAULT_FOOTBALL_SIDE_SIZE
      : record.sideSize;
  const playersAllowed =
    record.playersAllowed === undefined
      ? 2 * DEFAULT_FOOTBALL_SIDE_SIZE
      : record.playersAllowed;
  const customName = record.customName === undefined ? "" : record.customName;
  const rated = record.rated === undefined ? true : record.rated;
  const trackPayments =
    record.trackPayments === undefined ? false : record.trackPayments;
  const keepersPlayFree =
    record.keepersPlayFree === undefined ? true : record.keepersPlayFree;
  const publicSport =
    record.publicSport === undefined ? DEFAULT_SPORT : record.publicSport;
  const genderTag = record.genderTag === undefined ? null : record.genderTag;
  const requiresApproval =
    record.requiresApproval === undefined ? false : record.requiresApproval;
  const isHidden = record.isHidden === undefined ? false : record.isHidden;
  const newPlayersAsk =
    record.newPlayersAsk === undefined ? true : record.newPlayersAsk;
  const strings = [
    "groupId",
    "venueId",
    "courtId",
    "day",
    "startTime",
    "finishTime",
    "pricePerPlayer",
    "matchMinutes",
    "name",
  ] as const;
  const booleans = [
    "preferLevelRange",
    "nameTouched",
    "isPublic",
    "allowSoloRegister",
  ] as const;
  if (
    record.version !== DRAFT_VERSION ||
    strings.some((key) => typeof record[key] !== "string") ||
    booleans.some((key) => typeof record[key] !== "boolean") ||
    !Array.isArray(record.courtIds) ||
    !record.courtIds.every((id) => typeof id === "string") ||
    !isLevelBandSelectValue(record.levelMin) ||
    !isLevelBandSelectValue(record.levelMax) ||
    !isCount(record.teamCount) ||
    tournamentShape == null ||
    !isCount(record.poolCount) ||
    !isCount(qualifiersPerPool) ||
    !isFootballSideSize(sideSize) ||
    !isCount(playersAllowed) ||
    typeof customName !== "string" ||
    typeof rated !== "boolean" ||
    typeof trackPayments !== "boolean" ||
    typeof keepersPlayFree !== "boolean" ||
    !isSport(publicSport) ||
    !(genderTag === null || isGameGenderTag(genderTag)) ||
    typeof requiresApproval !== "boolean" ||
    typeof isHidden !== "boolean" ||
    typeof newPlayersAsk !== "boolean" ||
    parseDateInputValue(record.day as string) === undefined
  ) {
    return null;
  }
  return {
    groupId: record.groupId as string,
    venueId: record.venueId as string,
    courtId: record.courtId as string,
    courtIds: record.courtIds,
    day: record.day as string,
    startTime: record.startTime as string,
    finishTime: record.finishTime as string,
    pricePerPlayer: record.pricePerPlayer as string,
    levelMin: record.levelMin,
    levelMax: record.levelMax,
    preferLevelRange: record.preferLevelRange as boolean,
    teamCount: record.teamCount,
    tournamentShape,
    poolCount: record.poolCount,
    qualifiersPerPool,
    matchMinutes: record.matchMinutes as string,
    name: record.name as string,
    nameTouched: record.nameTouched as boolean,
    customName,
    isPublic: record.isPublic as boolean,
    newPlayersAsk,
    publicSport,
    allowSoloRegister: record.allowSoloRegister as boolean,
    organizerMakesTeams: record.organizerMakesTeams === true,
    sideSize,
    playersAllowed,
    rated,
    trackPayments,
    keepersPlayFree,
    genderTag,
    requiresApproval,
    isHidden,
  };
}

export function isCreateGameDraftDirty(
  draft: CreateGameDraft,
  initial: CreateGameDraft,
) {
  return serializeCreateGameDraft(draft) !== serializeCreateGameDraft(initial);
}

export function readCreateGameDraft(
  storage: DraftStorage | null,
  type: CreateGameTypeId,
): CreateGameDraft | null {
  try {
    return parseCreateGameDraft(
      storage?.getItem(createGameDraftStorageKey(type)) ?? null,
    );
  } catch {
    return null;
  }
}

export function writeCreateGameDraft(
  storage: DraftStorage | null,
  type: CreateGameTypeId,
  serialized: string | null,
) {
  try {
    if (serialized === null) {
      storage?.removeItem(createGameDraftStorageKey(type));
      return;
    }
    storage?.setItem(createGameDraftStorageKey(type), serialized);
  } catch {
    return;
  }
}

export function clearCreateGameDrafts(storage: DraftStorage | null) {
  for (const type of CREATE_GAME_TYPES) {
    writeCreateGameDraft(storage, type, null);
  }
}
