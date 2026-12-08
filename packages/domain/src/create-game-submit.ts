import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import {
  CREATE_FLOW_FIELD_IDS,
  createShapeChoosesPools,
  createSizeBounds,
  createSizeValue,
  isPublicGameDraft,
  parseCreateMatchMinutes,
  validateFriendlyGameWhen,
  validateFriendlyGameWhere,
  validateTournamentName,
  type CreateFlowFieldIssue,
  type CreateFlowStep,
  type CreateTournamentShape,
} from "./create-game-flow";
import { normalizeGameCustomName } from "./game-custom-name";
import type { GameGenderTag } from "./game-gender-tag";
import { footballPlayersAllowedBounds, isFootballSideSize } from "./game-shape";
import { formatGameWindowName } from "./game-window";
import {
  LEVEL_BAND_SELECT_NONE,
  levelRangeInvertedMessage,
  parseLevelBandSelectTenths,
  type LevelBandSelectValue,
} from "./level-range";
import { parseOptionalPricePerPlayerFils } from "./price-per-player";
import {
  buildKnockoutTree,
  buildPoolKnockoutTree,
} from "./tournament-knockout";
import { sizeTournamentRounds } from "./tournament-schedule";
import {
  americanoCourtCount,
  americanoPlayersOfTeamCount,
  americanoRoundMax,
} from "./tournament-americano";
import {
  clampQualifiersPerPool,
  defaultPoolCount,
  defaultRoundsShapeRoundCount,
  poolCountOptions,
  qualifiersPerPoolRange,
  resolveRoundCount,
  ROUNDS_SHAPE_POOL_COUNT,
  sizeFriendlyTournament,
} from "./tournament-sizing";

export type CreateSubmitIssue = CreateFlowFieldIssue & {
  step: CreateFlowStep;
};

type GameFields = {
  groupId: string;
  venueId: string;
  courtId: string;
  day: string;
  startTime: string;
  finishTime: string;
  pricePerPlayer: string;
  levelMin: LevelBandSelectValue;
  levelMax: LevelBandSelectValue;
  customName?: string;
  rated?: boolean;
  /** With no Group, a Public Game (ADR-0071); with one, the Game is also shown in Public (ADR-0122). */
  isPublic?: boolean;
  newPlayersAsk?: boolean;
  trackPayments?: boolean;
  genderTag?: GameGenderTag | null;
  requiresApproval?: boolean;
  isHidden?: boolean;
};

type TournamentFields = Omit<
  GameFields,
  "courtId" | "customName" | "isPublic" | "newPlayersAsk"
> & {
  courtIds: readonly string[];
  teamCount: number;
  tournamentShape: CreateTournamentShape;
  poolCount: number;
  qualifiersPerPool: number;
  /** Empty is "Not set": the Game length is optional (ADR-0117). */
  matchMinutes: string;
  name: string;
  isPublic: boolean;
  newPlayersAsk?: boolean;
  allowSoloRegister: boolean;
  organizerMakesTeams: boolean;
};

function customNameInput(draft: Pick<GameFields, "customName">) {
  const customName = normalizeGameCustomName(draft.customName);
  return customName ? { customName } : {};
}

/** Tracking needs a price above zero, so a free Game never sends it. */
function trackPaymentsInput(
  draft: Pick<GameFields, "trackPayments">,
  fils: number | null,
  keepersPlayFree?: boolean,
) {
  if (!draft.trackPayments || fils === null || fils <= 0) {
    return {};
  }
  return keepersPlayFree === undefined
    ? { trackPayments: true }
    : { trackPayments: true, keepersPlayFree };
}

/** Untagged is the server default, so only a picked Gender tag is sent. */
function genderTagInput(draft: Pick<GameFields, "genderTag">) {
  return draft.genderTag ? { genderTag: draft.genderTag } : {};
}

/**
 * Both join settings are off on the server until sent. A Game shown in
 * Public, with a Group or with none, is never a Hidden Game, so it never
 * sends that one (ADR-0121, ADR-0122).
 */
function joinSettingsInput(
  draft: Pick<GameFields, "requiresApproval" | "isHidden">,
  shownInPublic = false,
) {
  return {
    ...(draft.requiresApproval ? { requiresApproval: true } : {}),
    ...(draft.isHidden && !shownInPublic ? { isHidden: true } : {}),
  };
}

/** A Group's Game is shown in Public only by a Verified Group (ADR-0122). */
function groupGameShownInPublic(
  draft: Pick<GameFields, "groupId" | "isPublic">,
  groupVerified: boolean | undefined,
) {
  return (
    Boolean(draft.groupId) && draft.isPublic === true && groupVerified !== false
  );
}

/** Asking first is the server default, so only Join straight away is sent. */
function newPlayersInput(
  draft: Pick<GameFields, "newPlayersAsk">,
  groupShown: boolean,
) {
  return groupShown && draft.newPlayersAsk === false
    ? { newPlayersAsk: false }
    : {};
}

/** A Public Game needs both ends of its Level range: anyone may take a seat (ADR-0122). */
function publicGameRangeIssue(
  priced: { levelMinTenths: number | null; levelMaxTenths: number | null },
  locale: Locale,
): CreateSubmitIssue | null {
  if (priced.levelMinTenths !== null && priced.levelMaxTenths !== null) {
    return null;
  }
  return {
    ok: false as const,
    field: "levelMinTenths",
    message: messagesFor(locale).publicGames.range.pick,
    elementId: CREATE_FLOW_FIELD_IDS.levelMinTenths ?? "",
    step: 4 as const,
  };
}

/** Rated is the server default, so only the Unrated choice is sent. */
function ratedInput(draft: Pick<GameFields, "rated">) {
  return draft.rated === false ? { rated: false } : {};
}

function issueAtStep(
  issue: CreateFlowFieldIssue,
  step: CreateFlowStep,
): CreateSubmitIssue {
  return { ...issue, step };
}

function validateWhereAndWhen(
  draft: Pick<
    GameFields,
    "groupId" | "venueId" | "day" | "startTime" | "finishTime"
  >,
  now: Date,
  locale: Locale,
  publicGame = false,
  whenStep: CreateFlowStep = 3,
) {
  const where = validateFriendlyGameWhere(
    draft.groupId,
    draft.venueId,
    locale,
    publicGame,
  );
  if (!where.ok) {
    return { failed: true as const, issue: issueAtStep(where, 2) };
  }
  const when = validateFriendlyGameWhen(
    draft.day,
    draft.startTime,
    draft.finishTime,
    locale,
    now,
  );
  if (!when.ok) {
    return { failed: true as const, issue: issueAtStep(when, whenStep) };
  }
  return { failed: false as const, when };
}

function validatePriceAndLevel(
  draft: Omit<GameFields, "courtId">,
  locale: Locale,
) {
  const price = parseOptionalPricePerPlayerFils(draft.pricePerPlayer, locale);
  if (!price.ok) {
    return {
      failed: true as const,
      issue: {
        ok: false as const,
        field: "pricePerPlayerFils",
        message: price.message,
        elementId: CREATE_FLOW_FIELD_IDS.pricePerPlayerFils ?? "",
        step: 4 as const,
      },
    };
  }
  const levelMinTenths = parseLevelBandSelectTenths(draft.levelMin, "min");
  const levelMaxTenths = parseLevelBandSelectTenths(draft.levelMax, "max");
  if (
    levelMinTenths != null &&
    levelMaxTenths != null &&
    levelMinTenths > levelMaxTenths
  ) {
    return {
      failed: true as const,
      issue: {
        ok: false as const,
        field: "levelMinTenths",
        message: levelRangeInvertedMessage(locale),
        elementId: CREATE_FLOW_FIELD_IDS.levelMinTenths ?? "",
        step: 4 as const,
      },
    };
  }
  return {
    failed: false as const,
    fils: price.fils,
    levelMinTenths,
    levelMaxTenths,
  };
}

export function validateFriendlyGameSubmit(
  draft: GameFields,
  now: Date,
  locale: Locale,
  options: { groupVerified?: boolean } = {},
) {
  const publicGame = isPublicGameDraft(draft);
  const groupShown = groupGameShownInPublic(draft, options.groupVerified);
  const placed = validateWhereAndWhen(draft, now, locale, publicGame);
  if (placed.failed) {
    return placed.issue;
  }
  const priced = validatePriceAndLevel(draft, locale);
  if (priced.failed) {
    return priced.issue;
  }
  const rangeIssue = publicGame ? publicGameRangeIssue(priced, locale) : null;
  if (rangeIssue) {
    return rangeIssue;
  }
  return {
    ok: true as const,
    input: {
      name: formatGameWindowName(
        draft.day,
        draft.startTime,
        draft.finishTime,
        locale,
      ),
      ...(publicGame ? {} : { groupId: draft.groupId }),
      isPublic: publicGame || groupShown,
      ...newPlayersInput(draft, groupShown),
      format: "friendly_game" as const,
      registrationMode: "individual" as const,
      windowStart: placed.when.windowStart,
      windowEnd: placed.when.windowEnd,
      venueId: draft.venueId,
      courtId: draft.courtId === "none" ? undefined : draft.courtId,
      ...customNameInput(draft),
      ...(publicGame ? {} : ratedInput(draft)),
      ...(priced.fils !== null ? { pricePerPlayerFils: priced.fils } : {}),
      ...trackPaymentsInput(draft, priced.fils),
      ...genderTagInput(draft),
      ...joinSettingsInput(draft, publicGame || groupShown),
      ...(priced.levelMinTenths !== null
        ? { levelMinTenths: priced.levelMinTenths }
        : {}),
      ...(priced.levelMaxTenths !== null
        ? { levelMaxTenths: priced.levelMaxTenths }
        : {}),
    },
  };
}

export type FootballGameFields = Omit<GameFields, "levelMin" | "levelMax"> & {
  sideSize: number;
  keepersPlayFree?: boolean;
  playersAllowed: number;
  /** Read only when the Game counts for Temba Level (`createLevelRangeShown`). */
  levelMin?: LevelBandSelectValue;
  levelMax?: LevelBandSelectValue;
};

export function validateFootballGameSubmit(
  draft: FootballGameFields,
  now: Date,
  locale: Locale,
  options: { levelRange?: boolean; groupVerified?: boolean } = {},
) {
  const m = messagesFor(locale).createGame.validation;
  const publicGame = isPublicGameDraft(draft);
  const groupShown = groupGameShownInPublic(draft, options.groupVerified);
  const placed = validateWhereAndWhen(draft, now, locale, publicGame);
  if (placed.failed) {
    return placed.issue;
  }
  if (!isFootballSideSize(draft.sideSize)) {
    return {
      ok: false as const,
      field: "sideSize",
      message: m.pickSideSize,
      elementId: CREATE_FLOW_FIELD_IDS.sideSize ?? "",
      step: 4 as const,
    };
  }
  const bounds = footballPlayersAllowedBounds(draft.sideSize);
  if (
    !Number.isInteger(draft.playersAllowed) ||
    draft.playersAllowed < bounds.min ||
    draft.playersAllowed > bounds.max
  ) {
    return {
      ok: false as const,
      field: "playersAllowed",
      message: m.playersAllowedBetween(bounds.min, bounds.max),
      elementId: CREATE_FLOW_FIELD_IDS.playersAllowed ?? "",
      step: 4 as const,
    };
  }
  const priced = validatePriceAndLevel(
    {
      ...draft,
      levelMin: options.levelRange
        ? (draft.levelMin ?? LEVEL_BAND_SELECT_NONE)
        : LEVEL_BAND_SELECT_NONE,
      levelMax: options.levelRange
        ? (draft.levelMax ?? LEVEL_BAND_SELECT_NONE)
        : LEVEL_BAND_SELECT_NONE,
    },
    locale,
  );
  if (priced.failed) {
    return priced.issue;
  }
  const rangeIssue = publicGame ? publicGameRangeIssue(priced, locale) : null;
  if (rangeIssue) {
    return rangeIssue;
  }
  return {
    ok: true as const,
    input: {
      name: formatGameWindowName(
        draft.day,
        draft.startTime,
        draft.finishTime,
        locale,
      ),
      ...(publicGame
        ? { sport: "football" as const }
        : { groupId: draft.groupId }),
      isPublic: publicGame || groupShown,
      ...newPlayersInput(draft, groupShown),
      format: "friendly_game" as const,
      registrationMode: "individual" as const,
      windowStart: placed.when.windowStart,
      windowEnd: placed.when.windowEnd,
      venueId: draft.venueId,
      courtId: draft.courtId === "none" ? undefined : draft.courtId,
      sideSize: draft.sideSize,
      playersAllowed: draft.playersAllowed,
      ...(publicGame ? {} : ratedInput(draft)),
      ...customNameInput(draft),
      ...(priced.fils !== null ? { pricePerPlayerFils: priced.fils } : {}),
      ...trackPaymentsInput(draft, priced.fils, draft.keepersPlayFree ?? false),
      ...genderTagInput(draft),
      ...joinSettingsInput(draft, publicGame || groupShown),
      ...(priced.levelMinTenths !== null
        ? { levelMinTenths: priced.levelMinTenths }
        : {}),
      ...(priced.levelMaxTenths !== null
        ? { levelMaxTenths: priced.levelMaxTenths }
        : {}),
    },
  };
}

/** A Social's step 2: the place, then the day and its start and finish. */
export function validateTournamentStepTwo(
  draft: Pick<
    TournamentFields,
    "groupId" | "venueId" | "day" | "startTime" | "finishTime"
  >,
  now: Date,
  locale: Locale,
): CreateSubmitIssue | null {
  const placed = validateWhereAndWhen(draft, now, locale, false, 2);
  return placed.failed ? placed.issue : null;
}

function sizeIssue(
  draft: Pick<TournamentFields, "tournamentShape" | "teamCount">,
  locale: Locale,
): CreateSubmitIssue | null {
  const bounds = createSizeBounds(draft.tournamentShape);
  const size = createSizeValue(draft.tournamentShape, draft.teamCount);
  if (
    Number.isInteger(size) &&
    size >= bounds.min &&
    size <= bounds.max &&
    (size - bounds.min) % bounds.step === 0
  ) {
    return null;
  }
  const m = messagesFor(locale).createGame.validation;
  return {
    ok: false as const,
    field: "teamCount",
    message:
      bounds.unit === "players"
        ? m.playersBetween(bounds.min, bounds.max)
        : m.teamsBetween(bounds.min, bounds.max),
    elementId: CREATE_FLOW_FIELD_IDS.teamCount ?? "",
    step: 3 as const,
  };
}

/** A Social's step 3: the size its format allows, its groups, and a Game length that is unset or valid. */
export function validateTournamentStepThree(
  draft: Pick<
    TournamentFields,
    "matchMinutes" | "tournamentShape" | "teamCount" | "poolCount"
  >,
  locale: Locale,
): CreateSubmitIssue | null {
  const size = sizeIssue(draft, locale);
  if (size) {
    return size;
  }
  if (
    createShapeChoosesPools(draft.tournamentShape) &&
    !sizeFriendlyTournament(draft.teamCount, draft.poolCount).ok
  ) {
    return {
      ok: false as const,
      field: "poolCount",
      message: messagesFor(locale).createGame.validation.pickGroupsCount,
      elementId: "tournament-pool-count",
      step: 3 as const,
    };
  }
  // King of the court has no Game length, so whatever was typed for another
  // format is neither shown nor sent.
  const minutes =
    draft.tournamentShape === "king_of_the_court"
      ? null
      : parseCreateMatchMinutes(draft.matchMinutes, locale);
  if (minutes && !minutes.ok) {
    return {
      ok: false as const,
      field: "matchMinutes",
      message: minutes.message,
      elementId: "tournament-match-minutes",
      step: 3 as const,
    };
  }
  return null;
}

export function validateFriendlyTournamentSubmit(
  draft: TournamentFields,
  now: Date,
  groupVerified: boolean,
  locale: Locale,
) {
  const placed = validateWhereAndWhen(draft, now, locale, false, 2);
  if (placed.failed) {
    return placed.issue;
  }
  const shaped = validateTournamentStepThree(draft, locale);
  if (shaped) {
    return shaped;
  }
  const minutes = parseCreateMatchMinutes(draft.matchMinutes, locale);
  const named = validateTournamentName(draft.name, locale);
  if (!named.ok) {
    return issueAtStep(named, 4);
  }
  const priced = validatePriceAndLevel(draft, locale);
  if (priced.failed) {
    return priced.issue;
  }
  return {
    ok: true as const,
    input: {
      name: named.name,
      groupId: draft.groupId,
      isPublic: draft.isPublic && groupVerified,
      ...newPlayersInput(draft, draft.isPublic && groupVerified),
      allowSoloRegister: draft.allowSoloRegister,
      organizerMakesTeams:
        draft.organizerMakesTeams && draft.tournamentShape !== "americano",
      teamCount: draft.teamCount,
      tournamentShape: draft.tournamentShape,
      // The Round count is not asked (ADR-0117): the server takes each shape's own.
      ...(draft.tournamentShape === "rounds"
        ? { poolCount: ROUNDS_SHAPE_POOL_COUNT }
        : createShapeChoosesPools(draft.tournamentShape)
          ? { poolCount: draft.poolCount }
          : {}),
      ...(draft.tournamentShape === "groups_then_knockout"
        ? { qualifiersPerPool: draft.qualifiersPerPool }
        : {}),
      ...(minutes.ok &&
      minutes.minutes != null &&
      draft.tournamentShape !== "king_of_the_court"
        ? { matchMinutes: minutes.minutes }
        : {}),
      windowStart: placed.when.windowStart,
      windowEnd: placed.when.windowEnd,
      venueId: draft.venueId,
      ...(draft.courtIds.length > 0 ? { courtIds: [...draft.courtIds] } : {}),
      ...(draft.tournamentShape === "americano" ? {} : ratedInput(draft)),
      ...(priced.fils !== null ? { pricePerPlayerFils: priced.fils } : {}),
      ...trackPaymentsInput(draft, priced.fils),
      ...genderTagInput(draft),
      ...joinSettingsInput(draft, draft.isPublic && groupVerified),
      ...(priced.levelMinTenths !== null
        ? { levelMinTenths: priced.levelMinTenths }
        : {}),
      ...(priced.levelMaxTenths !== null
        ? { levelMaxTenths: priced.levelMaxTenths }
        : {}),
    },
  };
}

/**
 * The Round count a new Social of a shape starts on. It is not asked at
 * create (ADR-0117): a Groups shape plays one Pass and the Rounds shape its
 * default, which the Organizer adds to after the draw.
 */
export function createRoundCount(
  tournamentShape: CreateTournamentShape,
  poolSizes: readonly number[],
): number | null {
  if (poolSizes.length === 0) {
    return null;
  }
  return tournamentShape === "rounds"
    ? defaultRoundsShapeRoundCount(poolSizes)
    : resolveRoundCount(poolSizes, null);
}

export function reclampQualifiersPerPool(
  teamCount: number,
  poolCount: number,
  current: number,
) {
  const sized = sizeFriendlyTournament(teamCount, poolCount);
  if (!sized.ok) {
    return current;
  }
  return clampQualifiersPerPool(sized.sizing.poolSizes, current) ?? current;
}

export function applyTeamCountChange(
  current: { poolCount: number; qualifiersPerPool: number },
  teamCount: number,
) {
  const poolCount = poolCountOptions(teamCount).includes(current.poolCount)
    ? current.poolCount
    : defaultPoolCount(teamCount);
  return {
    teamCount,
    poolCount,
    qualifiersPerPool: reclampQualifiersPerPool(
      teamCount,
      poolCount,
      current.qualifiersPerPool,
    ),
  };
}

/**
 * An Americano's size from the create draft, which keeps one Game team count
 * for every shape: the players are twice it.
 */
export function americanoCreateSize(
  draft: Pick<TournamentFields, "teamCount">,
) {
  const players = americanoPlayersOfTeamCount(draft.teamCount);
  return {
    players,
    matchesPerRound: americanoCourtCount(players),
    roundMax: americanoRoundMax(players),
  };
}

export function friendlyTournamentPlan(input: {
  teamCount: number;
  poolCount: number;
  qualifiersPerPool: number;
  tournamentShape: CreateTournamentShape;
}) {
  const knockoutOnly = input.tournamentShape === "knockout_only";
  const kingOfTheCourt = input.tournamentShape === "king_of_the_court";
  const americano = input.tournamentShape === "americano";
  const groupsThenKnockout = input.tournamentShape === "groups_then_knockout";
  const knockoutTree = knockoutOnly
    ? buildKnockoutTree({ entrantCount: input.teamCount })
    : null;
  const roundsShape = input.tournamentShape === "rounds";
  const sized = sizeFriendlyTournament(
    input.teamCount,
    roundsShape ? ROUNDS_SHAPE_POOL_COUNT : input.poolCount,
  );
  const sizing =
    !knockoutOnly && !kingOfTheCourt && !americano && sized.ok
      ? sized.sizing
      : null;
  const roundCount = sizing
    ? createRoundCount(input.tournamentShape, sizing.poolSizes)
    : null;
  const rounds =
    sizing && roundCount != null
      ? sizeTournamentRounds(sizing.poolSizes, roundCount)
      : null;
  const qualifiersRange =
    groupsThenKnockout && sizing
      ? qualifiersPerPoolRange(sizing.poolSizes)
      : null;
  const poolKnockoutTree =
    qualifiersRange && sizing
      ? buildPoolKnockoutTree({
          poolCount: sizing.poolCount,
          qualifiersPerPool: input.qualifiersPerPool,
        })
      : null;
  return {
    knockoutOnly,
    kingOfTheCourt,
    americano: americano ? americanoCreateSize(input) : null,
    groupsThenKnockout,
    roundsShape,
    knockoutTree,
    sizing,
    rounds,
    qualifiersRange,
    poolKnockoutTree,
  };
}

export type FriendlyTournamentPlan = ReturnType<typeof friendlyTournamentPlan>;
