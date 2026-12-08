import {
  createFlowFirstStep,
  createFlowStepForField,
  createSizeValue,
  createTeamCountOfSize,
  applyLevelBoundChange,
  changeCreateDay,
  changeFootballPlayersAllowed,
  changeFootballSideSize,
  changeCreateGroup,
  changeCreateVenue,
  choosePublicGame,
  choosePublicGameSport,
  createLevelRangeShown,
  isPublicGameDraft,
  keepNamedCourts,
  openLevelRange,
  resetCreateBranch,
  showGroupGameInPublic,
  selectDurationFinish,
  selectStartSlot,
  reconcileWindowForDay,
  validateFriendlyGameWhen,
  validateFriendlyGameWhere,
  type CreateFlowStep,
  type CreateGameTypeId,
  type CreateTournamentShape,
} from "@repo/domain/create-game-flow";
import {
  initialCreateGameDraft,
  type CreateGameDraft,
} from "@repo/domain/create-game-draft";
import {
  applyTeamCountChange,
  reclampQualifiersPerPool,
  validateFootballGameSubmit,
  validateFriendlyGameSubmit,
  validateFriendlyTournamentSubmit,
  validateTournamentStepThree,
  validateTournamentStepTwo,
  type CreateSubmitIssue,
} from "@repo/domain/create-game-submit";
import type { GameGenderTag } from "@repo/domain/game-gender-tag";
import type { LevelBandSelectValue } from "@repo/domain/level-range";
import type { MvpMode } from "@repo/domain/marks";
import { socialCourtCount, toggleNamedCourt } from "@repo/domain/social-courts";
import { DEFAULT_SPORT, sportOrDefault, type Sport } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";

import { splitTrpcFormError } from "../lib/form-error";

export type CreateState = {
  sport: Sport;
  type: CreateGameTypeId | null;
  step: CreateFlowStep;
  draft: CreateGameDraft;
  /** Sent only with a Friendly game; tournaments have no MVP. */
  mvpMode: MvpMode;
  /** Kept out of the stored draft: a Series may have ended by the next visit. */
  seriesId: string | null;
  locale: Locale;
};

export type CreateAction =
  | { kind: "selectType"; type: CreateGameTypeId }
  | { kind: "setStep"; step: CreateFlowStep }
  | { kind: "setGroup"; groupId: string; sport?: string | null }
  | { kind: "choosePublic" }
  | { kind: "chooseGroupGame" }
  | { kind: "showInPublic"; shown: boolean }
  | { kind: "setNewPlayersAsk"; asks: boolean }
  | { kind: "setPublicSport"; sport: Sport }
  | { kind: "setSideSize"; sideSize: number }
  | { kind: "setPlayersAllowed"; playersAllowed: number }
  | { kind: "setVenue"; venueId: string }
  | { kind: "setCourt"; courtId: string }
  | { kind: "toggleNamedCourt"; courtId: string; venueCourtCount: number }
  | { kind: "setDay"; day: string; now: Date }
  | { kind: "setStart"; slot: string }
  | { kind: "setFinish"; slot: string }
  | { kind: "setDuration"; minutes: number }
  | {
      kind: "setLevelBound";
      bound: "min" | "max";
      value: LevelBandSelectValue;
    }
  | { kind: "openLevelRange" }
  | { kind: "setPrice"; price: string }
  | { kind: "setTrackPayments"; trackPayments: boolean }
  | { kind: "setKeepersPlayFree"; keepersPlayFree: boolean }
  | { kind: "setGenderTag"; genderTag: GameGenderTag | null }
  | { kind: "setRequiresApproval"; requiresApproval: boolean }
  | { kind: "setHidden"; isHidden: boolean }
  | { kind: "setSize"; size: number; venueCourtCount: number }
  | {
      kind: "setShape";
      shape: CreateTournamentShape;
      venueCourtCount: number;
    }
  | { kind: "setPoolCount"; poolCount: number }
  | { kind: "setQualifiers"; qualifiersPerPool: number }
  | { kind: "setMatchMinutes"; minutes: string }
  | { kind: "setName"; name: string }
  | { kind: "setCustomName"; customName: string }
  | { kind: "setAllowSolo"; allowSoloRegister: boolean }
  | { kind: "setHowPeopleJoin"; mode: HowPeopleJoin }
  | { kind: "setRated"; rated: boolean }
  | { kind: "setMvpMode"; mode: MvpMode }
  | { kind: "setSeries"; seriesId: string | null };

/** How people join a Social: teams or alone, pairs only, or Alone only (ADR-0096). */
export type HowPeopleJoin = "solo" | "pair" | "alone";

export function howPeopleJoin(
  draft: Pick<CreateGameDraft, "allowSoloRegister" | "organizerMakesTeams">,
): HowPeopleJoin {
  if (draft.organizerMakesTeams) {
    return "alone";
  }
  return draft.allowSoloRegister ? "solo" : "pair";
}

export type JoinSettingsDraft = Pick<
  CreateGameDraft,
  "groupId" | "isPublic" | "requiresApproval" | "isHidden"
>;

/** The join settings as the draft may send them: a Game shown in Public cannot be a Hidden Game (ADR-0121, ADR-0122). */
export function createJoinSettings(draft: JoinSettingsDraft) {
  const hiddenOffered = draft.isPublic !== true;
  return {
    hiddenOffered,
    requiresApproval: draft.requiresApproval,
    isHidden: hiddenOffered && draft.isHidden,
  };
}

export function initialCreateState(
  now: Date,
  locale: Locale,
  groupId?: string,
  type: CreateGameTypeId | null = null,
): CreateState {
  return {
    sport: DEFAULT_SPORT,
    type,
    step: type ? 2 : 1,
    draft: { ...initialCreateGameDraft(now, locale), groupId: groupId ?? "" },
    mvpMode: "vote",
    seriesId: null,
    locale,
  };
}

function patch(state: CreateState, next: Partial<CreateGameDraft>) {
  return { ...state, draft: { ...state.draft, ...next } };
}

/**
 * A size on the stepper, in the shape's own unit. The Groups follow the new
 * Game team count, and Courts named past the new Court count are dropped.
 */
function resized(
  draft: CreateGameDraft,
  tournamentShape: CreateTournamentShape,
  size: number,
  venueCourtCount: number,
): Partial<CreateGameDraft> {
  const teamCount = createTeamCountOfSize(tournamentShape, size);
  const courtCount = socialCourtCount({
    tournamentShape,
    teamCount,
    venueCourtCount,
  });
  return {
    tournamentShape,
    ...applyTeamCountChange(
      {
        poolCount: draft.poolCount,
        qualifiersPerPool: draft.qualifiersPerPool,
      },
      teamCount,
    ),
    courtIds: keepNamedCourts(draft, courtCount).courtIds,
  };
}

export function createReducer(
  state: CreateState,
  action: CreateAction,
): CreateState {
  const { draft, locale } = state;
  switch (action.kind) {
    case "selectType": {
      if (action.type === state.type) {
        return { ...state, step: 2 };
      }
      return {
        ...state,
        type: action.type,
        step: 2,
        draft: resetCreateBranch(draft, action.type, locale),
      };
    }
    case "setStep":
      return { ...state, step: action.step };
    case "setGroup": {
      const sport = sportOrDefault(action.sport);
      const grouped = changeCreateGroup(draft, action.groupId);
      if (sport !== "football") {
        return { ...state, sport, draft: grouped, seriesId: null };
      }
      return {
        ...state,
        sport,
        seriesId: null,
        type: "friendly_game",
        step: Math.max(
          state.step,
          createFlowFirstStep(sport),
        ) as CreateFlowStep,
        draft:
          state.type === "friendly_game"
            ? grouped
            : resetCreateBranch(grouped, "friendly_game", locale),
      };
    }
    case "choosePublic": {
      const chosen = choosePublicGame(draft);
      return {
        ...state,
        sport: chosen.publicSport,
        draft: chosen,
        seriesId: null,
      };
    }
    case "chooseGroupGame":
      return isPublicGameDraft(draft)
        ? { ...state, draft: changeCreateGroup(draft, ""), seriesId: null }
        : state;
    case "showInPublic":
      return { ...state, draft: showGroupGameInPublic(draft, action.shown) };
    case "setNewPlayersAsk":
      return patch(state, { newPlayersAsk: action.asks });
    case "setPublicSport":
      return {
        ...state,
        sport: action.sport,
        draft: choosePublicGameSport(draft, action.sport),
      };
    case "setSideSize":
      return {
        ...state,
        draft: changeFootballSideSize(draft, action.sideSize),
      };
    case "setPlayersAllowed":
      return {
        ...state,
        draft: changeFootballPlayersAllowed(draft, action.playersAllowed),
      };
    case "setVenue":
      return { ...state, draft: changeCreateVenue(draft, action.venueId) };
    case "setCourt":
      return patch(state, { courtId: action.courtId });
    case "toggleNamedCourt":
      return patch(state, {
        courtIds: toggleNamedCourt(
          draft.courtIds,
          action.courtId,
          socialCourtCount({
            tournamentShape: draft.tournamentShape,
            teamCount: draft.teamCount,
            venueCourtCount: action.venueCourtCount,
          }),
        ),
      });
    case "setDay": {
      const named = changeCreateDay(draft, action.day, locale);
      const times = reconcileWindowForDay(
        draft,
        action.day,
        action.now,
        state.type === "friendly_tournament" ? "blocked" : "allowed",
      );
      return { ...state, draft: { ...named, ...times } };
    }
    case "setStart":
      return patch(
        state,
        selectStartSlot(
          draft,
          action.slot,
          state.type !== "friendly_tournament",
        ),
      );
    case "setFinish":
      return patch(state, { finishTime: action.slot });
    case "setDuration":
      return patch(state, {
        finishTime: selectDurationFinish(draft.startTime, action.minutes),
      });
    case "setLevelBound": {
      const range = applyLevelBoundChange(
        { min: draft.levelMin, max: draft.levelMax },
        action.bound,
        action.value,
      );
      return patch(state, {
        levelMin: range.min,
        levelMax: range.max,
        preferLevelRange: true,
      });
    }
    case "openLevelRange": {
      const open = openLevelRange();
      return patch(state, {
        levelMin: open.min,
        levelMax: open.max,
        preferLevelRange: false,
      });
    }
    case "setPrice":
      return patch(state, { pricePerPlayer: action.price });
    case "setTrackPayments":
      return patch(state, { trackPayments: action.trackPayments });
    case "setKeepersPlayFree":
      return patch(state, { keepersPlayFree: action.keepersPlayFree });
    case "setGenderTag":
      return patch(state, { genderTag: action.genderTag });
    case "setRequiresApproval":
      return patch(state, { requiresApproval: action.requiresApproval });
    case "setHidden":
      return patch(state, { isHidden: action.isHidden });
    case "setSize":
      return patch(
        state,
        resized(
          draft,
          draft.tournamentShape,
          action.size,
          action.venueCourtCount,
        ),
      );
    case "setShape":
      return patch(state, {
        ...resized(
          draft,
          action.shape,
          createSizeValue(action.shape, draft.teamCount),
          action.venueCourtCount,
        ),
        ...(action.shape === "americano" ? { organizerMakesTeams: false } : {}),
      });
    case "setPoolCount":
      return patch(state, {
        poolCount: action.poolCount,
        qualifiersPerPool: reclampQualifiersPerPool(
          draft.teamCount,
          action.poolCount,
          draft.qualifiersPerPool,
        ),
      });
    case "setQualifiers":
      return patch(state, { qualifiersPerPool: action.qualifiersPerPool });
    case "setMatchMinutes":
      return patch(state, { matchMinutes: action.minutes });
    case "setName":
      return patch(state, { name: action.name, nameTouched: true });
    case "setCustomName":
      return patch(state, { customName: action.customName });
    case "setAllowSolo":
      return patch(state, { allowSoloRegister: action.allowSoloRegister });
    case "setHowPeopleJoin":
      return patch(state, {
        allowSoloRegister: action.mode !== "pair",
        organizerMakesTeams: action.mode === "alone",
      });
    case "setRated":
      return patch(state, { rated: action.rated });
    case "setMvpMode":
      return { ...state, mvpMode: action.mode };
    case "setSeries":
      return { ...state, seriesId: action.seriesId };
  }
}

export type FieldErrors = Partial<Record<string, string>>;

export type AdvanceContext = {
  now: Date;
  venuesPending: boolean;
  emptyCatalog: boolean;
  groupFieldError?: string;
};

export type AdvanceResult =
  | { moved: true; state: CreateState }
  | { moved: false; errors: FieldErrors };

const STAY: AdvanceResult = { moved: false, errors: {} };

function blockedBy(issue: { field: string; message: string }): AdvanceResult {
  return { moved: false, errors: { [issue.field]: issue.message } };
}

function blockedOnPlace(
  issue: { field: string; message: string },
  context: AdvanceContext,
): AdvanceResult {
  return blockedBy({
    field: issue.field,
    message:
      issue.field === "groupId" && context.groupFieldError
        ? context.groupFieldError
        : issue.message,
  });
}

export function advance(
  state: CreateState,
  context: AdvanceContext,
): AdvanceResult {
  const { draft, locale } = state;
  const social = state.type === "friendly_tournament";
  if (state.step === 1) {
    return state.type ? { moved: true, state: { ...state, step: 2 } } : STAY;
  }
  if (state.step === 2) {
    if (context.venuesPending || context.emptyCatalog) {
      return STAY;
    }
    if (social) {
      const issue = validateTournamentStepTwo(draft, context.now, locale);
      return issue
        ? blockedOnPlace(issue, context)
        : { moved: true, state: { ...state, step: 3 } };
    }
    const where = validateFriendlyGameWhere(
      draft.groupId,
      draft.venueId,
      locale,
      isPublicGameDraft(draft),
    );
    if (!where.ok) {
      return blockedOnPlace(where, context);
    }
    return { moved: true, state: { ...state, step: 3 } };
  }
  if (state.step === 3) {
    const issue = social
      ? validateTournamentStepThree(draft, locale)
      : (() => {
          const when = validateFriendlyGameWhen(
            draft.day,
            draft.startTime,
            draft.finishTime,
            locale,
            context.now,
          );
          return when.ok ? null : when;
        })();
    if (issue) {
      return blockedBy(issue);
    }
    return { moved: true, state: { ...state, step: 4 } };
  }
  return STAY;
}

/** Step 1 has no Continue: a tap on a type card moves on. */
export function continueBlocked(state: CreateState): boolean {
  if (state.step === 2) {
    return state.draft.groupId === "" && !isPublicGameDraft(state.draft);
  }
  return false;
}

/**
 * The instant the submit builds from the day and start time, so the Series
 * picker numbers the Edition the Game will be; null until both are valid.
 */
export function createWindowStart(state: CreateState, now: Date): Date | null {
  const { draft, locale } = state;
  const when = validateFriendlyGameWhen(
    draft.day,
    draft.startTime,
    draft.finishTime,
    locale,
    now,
  );
  return when.ok ? when.windowStart : null;
}

type SeriesInput = { seriesId?: string };

export type SubmitRequest =
  | {
      kind: "football_game";
      input: Extract<
        ReturnType<typeof validateFootballGameSubmit>,
        { ok: true }
      >["input"] & { mvpMode: MvpMode } & SeriesInput;
    }
  | {
      kind: "friendly_game";
      input: Extract<
        ReturnType<typeof validateFriendlyGameSubmit>,
        { ok: true }
      >["input"] & { mvpMode: MvpMode } & SeriesInput;
    }
  | {
      kind: "friendly_tournament";
      input: Extract<
        ReturnType<typeof validateFriendlyTournamentSubmit>,
        { ok: true }
      >["input"] &
        SeriesInput;
    };

export type SubmitResult =
  | { ok: true; request: SubmitRequest }
  | { ok: false; step: CreateFlowStep; errors: FieldErrors };

export function submitRequest(
  state: CreateState,
  now: Date,
  groupVerified: boolean,
): SubmitResult {
  const issueResult = (issue: CreateSubmitIssue): SubmitResult => ({
    ok: false,
    step: issue.step,
    errors: { [issue.field]: issue.message },
  });
  const { locale, mvpMode } = state;
  const series: SeriesInput = state.seriesId
    ? { seriesId: state.seriesId }
    : {};
  if (state.type === "friendly_tournament") {
    const result = validateFriendlyTournamentSubmit(
      state.draft,
      now,
      groupVerified,
      locale,
    );
    return result.ok
      ? {
          ok: true,
          request: {
            kind: "friendly_tournament",
            input: { ...result.input, ...series },
          },
        }
      : issueResult(result);
  }
  if (state.sport === "football") {
    const football = validateFootballGameSubmit(state.draft, now, locale, {
      levelRange: createLevelRangeShown({
        sport: "football",
        hasGroup: Boolean(state.draft.groupId),
        groupVerified,
        rated: state.draft.rated,
        isPublic: isPublicGameDraft(state.draft),
      }),
      groupVerified,
    });
    return football.ok
      ? {
          ok: true,
          request: {
            kind: "football_game",
            input: { ...football.input, mvpMode, ...series },
          },
        }
      : issueResult(football);
  }
  const result = validateFriendlyGameSubmit(state.draft, now, locale, {
    groupVerified,
  });
  return result.ok
    ? {
        ok: true,
        request: {
          kind: "friendly_game",
          input: { ...result.input, mvpMode, ...series },
        },
      }
    : issueResult(result);
}

export function serverFailure(
  error: { message: string; data?: { zodError?: unknown } | null },
  currentStep: CreateFlowStep,
  type: CreateGameTypeId | null,
) {
  const { fieldErrors, globalMessage } = splitTrpcFormError(error);
  const first = Object.keys(fieldErrors)[0];
  return {
    fieldErrors: fieldErrors as FieldErrors,
    globalMessage,
    step: first ? createFlowStepForField(first, type) : currentStep,
  };
}
