import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import {
  CHALLENGE_NOTE_MAX,
  challengeFormatMessage,
  challengeFormatOptions,
  challengeFormatProblem,
  challengeLevelChip,
  challengeLevelChips,
  challengeLevelHint,
  challengeLevelRangeInverted,
  challengeLevelSelected,
  challengeNoteTooLong,
  challengeNudgeView,
  challengeSlotInstant,
  challengeSlotTimeOptions,
  challengeTeamChoice,
  rematchChallengeDraft,
  type ChallengeDraftTeam,
  type ChallengeFormTeam,
  type ChallengePlayedTeam,
} from "./challenge-form";
import type { ChallengeRequestStartProblem } from "./challenge-request";
import {
  formatDayMonth,
  formatGameStart,
  formatWeekday,
} from "./format-game-start";
import { sideSizeLabel } from "./game-shape";
import {
  LEVEL_BAND_SELECT_NONE,
  parseLevelBandSelectTenths,
  type LevelBandSelectValue,
} from "./level-range";
import { addProductDays, productDayKey } from "./product-timezone";
import type { Sport } from "./sport";
import { formatsPlayable } from "./team-roster";

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** A Team that may ask, as `challengeRequests.listCreateOptions` lists it. */
export type RequestFormTeam = ChallengeFormTeam & {
  /** Live requests and open posted Challenges it holds. */
  liveCount: number;
  /** False once it holds the cap. */
  canRequest: boolean;
};

export type RequestFormVenue = {
  id: string;
  name: string;
  city: string | null;
};

/** What `challengeRequests.listCreateOptions` returns, as far as the form reads it. */
export type RequestFormOptions = {
  teams: readonly RequestFormTeam[];
  venues: Record<Sport, readonly RequestFormVenue[]>;
  defaultDurationMinutes: Record<Sport, number>;
  liveCap: number;
  minLeadHours: number;
  maxDaysAhead: number;
};

export type RequestFormState = {
  /** The form asks for one sport: its Teams, its Venues, its wording. */
  sport: Sport;
  teamId: string | null;
  /** The Format, football only. */
  sideSize: number | null;
  venueId: string | null;
  /** The day as a product-day key, "2026-12-14". */
  date: string | null;
  /** The start, in minutes after midnight in the product timezone. */
  time: number | null;
  levelMin: LevelBandSelectValue;
  levelMax: LevelBandSelectValue;
  note: string;
  /** A Rematch: the Team played that is nudged once the Challenge is posted. */
  nudgeTeamId: string | null;
};

export type RequestFormField =
  | "team"
  | "format"
  | "venue"
  | "when"
  | "level"
  | "note";

export type RequestFormProblems = Partial<Record<RequestFormField, string>>;

/** The `challengeRequests.create` input. */
export type ChallengeRequestCreateInput = {
  teamId: string;
  sideSize?: number;
  levelMinTenths?: number;
  levelMaxTenths?: number;
  venueId: string;
  startsAt: Date;
  note?: string;
  nudgeTeamId?: string;
};

export function requestFormTeam(
  state: Pick<RequestFormState, "teamId">,
  options: Pick<RequestFormOptions, "teams">,
): RequestFormTeam | null {
  return options.teams.find((team) => team.id === state.teamId) ?? null;
}

/** The Format when the Roster can field only one. */
function soleFormat(team: ChallengeDraftTeam) {
  if (team.sport !== "football") {
    return null;
  }
  const playable = formatsPlayable(team.rosterCount);
  return playable.length === 1 ? (playable[0] ?? null) : null;
}

/**
 * What a Rematch fills in from the Team played: the last Game's Format while
 * the Roster can still field it, its Venue while that still offers the sport,
 * a Level wanted around the opponent's Team Level, and the nudge.
 */
export function requestRematchDefaults(
  team: ChallengeDraftTeam,
  opponent: ChallengePlayedTeam,
  sportVenueIds: readonly string[],
): Pick<
  RequestFormState,
  "sideSize" | "venueId" | "levelMin" | "levelMax" | "nudgeTeamId"
> {
  const draft = rematchChallengeDraft(team, opponent, sportVenueIds);
  return {
    sideSize: draft.sideSize,
    venueId: draft.venueIds[0] ?? null,
    levelMin: draft.levelMin,
    levelMax: draft.levelMax,
    nudgeTeamId: draft.nudgeTeamId,
  };
}

/**
 * The form as it opens: the Team a link names, whose sport then leads, or the
 * only Team of the sport; the only Format its Roster can field and the only
 * Venue of the sport; a Rematch filled in from the Team played. The day and
 * the time are always the player's to pick.
 */
export function initialRequestForm(
  options: RequestFormOptions,
  params: {
    sport: Sport;
    teamId?: string | null;
    rematchTeamId?: string | null;
  },
): RequestFormState {
  const named = options.teams.find((team) => team.id === params.teamId);
  const sport = named?.sport ?? params.sport;
  const ofSport = options.teams.filter((team) => team.sport === sport);
  const team = named ?? (ofSport.length === 1 ? ofSport[0] : undefined);
  const venues = options.venues[sport];
  const blank: RequestFormState = {
    sport,
    teamId: null,
    sideSize: null,
    venueId: venues.length === 1 ? (venues[0]?.id ?? null) : null,
    date: null,
    time: null,
    levelMin: LEVEL_BAND_SELECT_NONE,
    levelMax: LEVEL_BAND_SELECT_NONE,
    note: "",
    nudgeTeamId: null,
  };
  if (!team) {
    return blank;
  }
  const opened = { ...blank, teamId: team.id, sideSize: soleFormat(team) };
  const opponent = team.playedTeams.find(
    (candidate) => candidate.id === params.rematchTeamId,
  );
  if (!opponent) {
    return opened;
  }
  const rematch = requestRematchDefaults(
    team,
    opponent,
    venues.map((venue) => venue.id),
  );
  return {
    ...opened,
    ...rematch,
    sideSize: rematch.sideSize ?? opened.sideSize,
    venueId: rematch.venueId ?? opened.venueId,
  };
}

/**
 * Switching Team keeps the Venue, the time, the Level wanted and the line.
 * The Format stays while the new Roster can field it, and the Rematch goes
 * with the Team that played it.
 */
export function requestFormWithTeam(
  state: RequestFormState,
  options: Pick<RequestFormOptions, "teams">,
  teamId: string,
): RequestFormState {
  const team = options.teams.find(
    (candidate) => candidate.id === teamId && candidate.sport === state.sport,
  );
  if (!team || team.id === state.teamId) {
    return state;
  }
  const keepsFormat = formatsPlayable(team.rosterCount).some(
    (side) => side === state.sideSize,
  );
  return {
    ...state,
    teamId: team.id,
    sideSize:
      team.sport === "football" && keepsFormat
        ? state.sideSize
        : soleFormat(team),
    nudgeTeamId: null,
  };
}

/**
 * The Teams of the sport that may ask. Each reads as on the old post form,
 * then how many requests it has open; a Team at the cap is disabled and says
 * what to do.
 */
export function requestTeamChoices(
  state: Pick<RequestFormState, "sport" | "teamId">,
  options: Pick<RequestFormOptions, "teams" | "liveCap">,
  locale: Locale,
) {
  const m = messagesFor(locale);
  const copy = m.challengeRequest.form;
  return options.teams
    .filter((team) => team.sport === state.sport)
    .map((team) => {
      const choice = challengeTeamChoice(team, locale);
      const line = !team.canRequest
        ? copy.capNotice[team.sport](team.liveCount)
        : team.liveCount > 0
          ? copy.liveCount(team.liveCount, options.liveCap)
          : null;
      return {
        ...choice,
        line,
        selected: team.id === state.teamId,
        disabled: !team.canRequest,
        accessibilityLabel: line
          ? `${choice.accessibilityLabel}${m.group.metaSeparator}${line}`
          : choice.accessibilityLabel,
      };
    });
}

/** 5, 6 and 7-a-side for the picked football Team; none on padel. */
export function requestFormatOptions(
  state: Pick<RequestFormState, "teamId" | "sideSize">,
  options: Pick<RequestFormOptions, "teams">,
  locale: Locale,
) {
  const team = requestFormTeam(state, options);
  if (team?.sport !== "football") {
    return [];
  }
  return challengeFormatOptions(team.rosterCount, locale).map((option) => ({
    ...option,
    selected: option.value === state.sideSize,
  }));
}

/** The Venues that offer the sport; one is picked. */
export function requestVenueChoices(
  state: Pick<RequestFormState, "sport" | "venueId">,
  options: Pick<RequestFormOptions, "venues">,
) {
  return options.venues[state.sport].map((venue) => ({
    value: venue.id,
    label: venue.name,
    detail: (venue.city ?? "").trim() || null,
    selected: venue.id === state.venueId,
  }));
}

type StartRule = Pick<RequestFormOptions, "minLeadHours" | "maxDaysAhead">;

/** The rule numbers come with the options, so an installed App follows the server's. */
function startProblem(
  startsAt: Date,
  now: Date,
  rule: StartRule,
): ChallengeRequestStartProblem | null {
  const ahead = startsAt.getTime() - now.getTime();
  if (ahead < rule.minLeadHours * MS_PER_HOUR) {
    return "too_soon";
  }
  if (ahead > rule.maxDaysAhead * MS_PER_DAY) {
    return "too_far";
  }
  return null;
}

/** The days that still hold a start Temba can book, from the lead time through the last day ahead. */
export function requestDayOptions(
  state: Pick<RequestFormState, "date">,
  options: StartRule,
  now: Date,
  locale: Locale,
) {
  const times = challengeSlotTimeOptions(locale);
  const first = times[0]?.value;
  const last = times.at(-1)?.value;
  if (first == null || last == null) {
    return [];
  }
  return Array.from({ length: options.maxDaysAhead + 1 }, (_, offset) => {
    const day = addProductDays(now, offset);
    return { day, value: productDayKey(day) };
  })
    .filter(
      ({ value }) =>
        startProblem(challengeSlotInstant(value, last), now, options) !==
          "too_soon" &&
        startProblem(challengeSlotInstant(value, first), now, options) !==
          "too_far",
    )
    .map(({ day, value }) => ({
      value,
      label: formatDayMonth(day, locale, { weekday: "short" }),
      accessibilityLabel: `${formatWeekday(day, "long", locale)} ${formatDayMonth(day, locale)}`,
      selected: value === state.date,
    }));
}

/** Starts on the half hour, 6:00 AM to 11:00 PM; on the picked day the ones Temba cannot book are disabled. */
export function requestTimeOptions(
  state: Pick<RequestFormState, "date" | "time">,
  options: StartRule,
  now: Date,
  locale: Locale,
) {
  const { date } = state;
  return challengeSlotTimeOptions(locale).map((option) => ({
    ...option,
    disabled:
      date != null &&
      startProblem(challengeSlotInstant(date, option.value), now, options) !=
        null,
    selected: option.value === state.time,
  }));
}

export function requestStartsAt(
  state: Pick<RequestFormState, "date" | "time">,
): Date | null {
  return state.date != null && state.time != null
    ? challengeSlotInstant(state.date, state.time)
    : null;
}

/** The Level wanted chips around the picked Team's Level. A tap goes through `challengeLevelTap`. */
export function requestLevelChips(
  state: Pick<RequestFormState, "sport" | "teamId" | "levelMin" | "levelMax">,
  options: Pick<RequestFormOptions, "teams">,
  locale: Locale,
) {
  const team = requestFormTeam(state, options);
  return challengeLevelChips(team?.teamLevel?.tenths ?? null, state).map(
    (band) => ({
      value: band,
      ...challengeLevelChip(band, state.sport, locale),
      selected: challengeLevelSelected(state, band),
    }),
  );
}

/**
 * The review's Rematch question, for a Team that has played someone: the
 * Teams played and the one nudged once the Challenge is posted. Null when it
 * has played nobody.
 */
export function requestNudgeView(
  state: Pick<RequestFormState, "teamId" | "nudgeTeamId">,
  options: Pick<RequestFormOptions, "teams">,
  locale: Locale,
) {
  const team = requestFormTeam(state, options);
  const view = team
    ? challengeNudgeView(team.playedTeams, state.nudgeTeamId, locale)
    : null;
  return view
    ? { ...view, after: messagesFor(locale).challengeRequest.form.rematchAfter }
    : null;
}

/** What stops the request from being sent, by field; empty when it can go. */
export function requestFormProblems(
  state: RequestFormState,
  options: RequestFormOptions,
  now: Date,
  locale: Locale,
): RequestFormProblems {
  const m = messagesFor(locale);
  const copy = m.challengeRequest;
  const team = requestFormTeam(state, options);
  if (team?.sport !== state.sport) {
    return { team: copy.form.pickTeam[state.sport] };
  }
  const problems: RequestFormProblems = {};
  if (!team.canRequest) {
    problems.team = copy.form.capNotice[team.sport](team.liveCount);
  }
  const sideSize = team.sport === "football" ? state.sideSize : null;
  const formatProblem = challengeFormatProblem({
    sport: team.sport,
    sideSize,
    rosterCount: team.rosterCount,
  });
  if (formatProblem) {
    problems.format = challengeFormatMessage(
      formatProblem,
      { sideSize, rosterCount: team.rosterCount },
      locale,
    );
  }
  if (
    !options.venues[state.sport].some((venue) => venue.id === state.venueId)
  ) {
    problems.venue = m.challenge.errors.pickVenue;
  }
  const startsAt = requestStartsAt(state);
  const start = startsAt ? startProblem(startsAt, now, options) : null;
  if (!startsAt) {
    problems.when = copy.form.pickWhen;
  } else if (start === "too_soon") {
    problems.when = copy.errors.startTooSoon;
  } else if (start === "too_far") {
    problems.when = copy.errors.startTooFar(options.maxDaysAhead);
  }
  if (
    challengeLevelRangeInverted(
      parseLevelBandSelectTenths(state.levelMin, "min"),
      parseLevelBandSelectTenths(state.levelMax, "max"),
    )
  ) {
    problems.level = m.level.rangeInverted;
  }
  if (challengeNoteTooLong(state.note)) {
    problems.note = m.challenge.errors.noteTooLong(CHALLENGE_NOTE_MAX);
  }
  return problems;
}

/** The `challengeRequests.create` input, or null while the Team, the Venue or the start is missing. */
export function requestFormInput(
  state: RequestFormState,
): ChallengeRequestCreateInput | null {
  const startsAt = requestStartsAt(state);
  if (!state.teamId || !state.venueId || !startsAt) {
    return null;
  }
  const levelMinTenths = parseLevelBandSelectTenths(state.levelMin, "min");
  const levelMaxTenths = parseLevelBandSelectTenths(state.levelMax, "max");
  const note = state.note.trim();
  return {
    teamId: state.teamId,
    ...(state.sport === "football" && state.sideSize != null
      ? { sideSize: state.sideSize }
      : {}),
    ...(levelMinTenths != null ? { levelMinTenths } : {}),
    ...(levelMaxTenths != null ? { levelMaxTenths } : {}),
    venueId: state.venueId,
    startsAt,
    ...(note.length > 0 ? { note } : {}),
    ...(state.nudgeTeamId ? { nudgeTeamId: state.nudgeTeamId } : {}),
  };
}

export type RequestReviewRowKey =
  | "team"
  | "format"
  | "venue"
  | "when"
  | "level"
  | "note"
  | "rematch"
  | "next";

export type RequestReviewRow = {
  key: RequestReviewRowKey;
  label: string;
  value: string;
};

/**
 * The review before "Send to Temba": what is asked, row by row, the Rematch
 * when one is named, and what Temba does next. A row with nothing picked yet
 * is left out.
 */
export function requestReviewView(
  state: RequestFormState,
  options: RequestFormOptions,
  locale: Locale,
): { rows: RequestReviewRow[] } {
  const m = messagesFor(locale);
  const copy = m.challengeRequest.form;
  const { sport } = state;
  const team = requestFormTeam(state, options);
  const venue = options.venues[sport].find(
    (candidate) => candidate.id === state.venueId,
  );
  const startsAt = requestStartsAt(state);
  const note = state.note.trim();
  const rematch = team?.playedTeams.find(
    (candidate) => candidate.id === state.nudgeTeamId,
  );
  const rows: (RequestReviewRow | null)[] = [
    team
      ? { key: "team", label: copy.rows.team[sport], value: team.displayName }
      : null,
    sport === "football" && state.sideSize != null
      ? {
          key: "format",
          label: copy.rows.format,
          value: sideSizeLabel(state.sideSize, locale),
        }
      : null,
    venue ? { key: "venue", label: copy.rows.venue, value: venue.name } : null,
    startsAt
      ? {
          key: "when",
          label: copy.rows.when,
          value: copy.whenValue(
            formatGameStart(startsAt, locale),
            m.dates.minutes(options.defaultDurationMinutes[sport]),
          ),
        }
      : null,
    {
      key: "level",
      label: copy.rows.level,
      value: challengeLevelHint(state, locale, sport),
    },
    note.length > 0
      ? { key: "note", label: copy.rows.note, value: note }
      : null,
    rematch
      ? {
          key: "rematch",
          label: copy.rows.rematch,
          value: copy.rematchValue(rematch.displayName ?? m.team.fallbackName),
        }
      : null,
    { key: "next", label: copy.rows.next, value: copy.next[sport] },
  ];
  return {
    rows: rows.filter((row): row is RequestReviewRow => row != null),
  };
}
