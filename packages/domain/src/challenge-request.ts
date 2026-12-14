import type { Sport } from "./sport";

/** A Team's ask to Temba for a Versus game, and what became of it (ADR-0125). */
export const CHALLENGE_REQUEST_STATUSES = [
  "requested",
  "suggested",
  "booking",
  "posted",
  "declined",
  "withdrawn",
  "expired",
] as const;

export type ChallengeRequestStatus =
  (typeof CHALLENGE_REQUEST_STATUSES)[number];

/** The status as it reads now: a request past its deadline is `expired` before the job stamps it. */
export type ChallengeRequestState = ChallengeRequestStatus;

/** Temba needs a day to book the field. */
export const CHALLENGE_REQUEST_MIN_LEAD_HOURS = 24;

export const CHALLENGE_REQUEST_MAX_DAYS_AHEAD = 30;

/** A posted Challenge is accepted up to an hour before its start, as a Proposal's start is an hour ahead. */
export const POSTED_CHALLENGE_CLOSES_MINUTES = 60;

/** Live requests and open posted Challenges a Team may hold together. */
export const CHALLENGE_REQUEST_LIVE_CAP = 3;

/** Why Temba said no is a line the Team reads on its card, not a letter. */
export const CHALLENGE_REQUEST_DECLINE_REASON_MAX = 280;

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

type Instant = Date | string;

function instant(value: Instant) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

const WITH_TEMBA: readonly ChallengeRequestStatus[] = [
  "requested",
  "suggested",
  "booking",
];

/** Still on its way to the board: nothing has closed it and it is not posted. */
export function isRequestWithTemba(state: ChallengeRequestState) {
  return WITH_TEMBA.includes(state);
}

export type ChallengeRequestTermsRow = {
  status: ChallengeRequestStatus;
  venueId: string;
  startsAt: Instant;
  suggestedVenueId: string | null;
  suggestedStartsAt: Instant | null;
  suggestionAcceptedAt: Instant | null;
};

/**
 * The Venue and start that stand: the Operator's suggestion once the Team
 * took it, and while it waits for an answer, since the time asked for is off
 * the table by then. Otherwise what the Team asked for.
 */
export function challengeRequestTerms(row: ChallengeRequestTermsRow): {
  venueId: string;
  startsAt: Date;
  suggested: boolean;
} {
  const suggestionStands =
    row.suggestedVenueId != null &&
    row.suggestedStartsAt != null &&
    (row.status === "suggested" || row.suggestionAcceptedAt != null);
  if (suggestionStands && row.suggestedVenueId && row.suggestedStartsAt) {
    return {
      venueId: row.suggestedVenueId,
      startsAt: new Date(instant(row.suggestedStartsAt)),
      suggested: true,
    };
  }
  return {
    venueId: row.venueId,
    startsAt: new Date(instant(row.startsAt)),
    suggested: false,
  };
}

/** When a posted Challenge stops taking an accept: an hour before its start. */
export function postedChallengeClosesAt(startsAt: Instant): Date {
  return new Date(
    instant(startsAt) - POSTED_CHALLENGE_CLOSES_MINUTES * MS_PER_MINUTE,
  );
}

/** Past this a request can no longer be posted in time. */
export function challengeRequestDeadline(row: ChallengeRequestTermsRow): Date {
  return postedChallengeClosesAt(challengeRequestTerms(row).startsAt);
}

/** Every read and door asks this, so a row the clock job has not stamped yet never acts. */
export function challengeRequestState(
  row: ChallengeRequestTermsRow,
  now: Date,
): ChallengeRequestState {
  if (
    isRequestWithTemba(row.status) &&
    challengeRequestDeadline(row).getTime() <= now.getTime()
  ) {
    return "expired";
  }
  return row.status;
}

export type ChallengeRequestStartProblem = "too_soon" | "too_far";

/** A request's start: at least a day ahead and within thirty days. */
export function requestStartProblem(
  startsAt: Instant,
  now: Date,
): ChallengeRequestStartProblem | null {
  const ahead = instant(startsAt) - now.getTime();
  if (ahead < CHALLENGE_REQUEST_MIN_LEAD_HOURS * MS_PER_HOUR) {
    return "too_soon";
  }
  if (ahead > CHALLENGE_REQUEST_MAX_DAYS_AHEAD * MS_PER_DAY) {
    return "too_far";
  }
  return null;
}

/** A start an Operator posts or suggests: still open to an accept, and within thirty days. */
export function postedStartProblem(
  startsAt: Instant,
  now: Date,
): ChallengeRequestStartProblem | null {
  if (postedChallengeClosesAt(startsAt).getTime() <= now.getTime()) {
    return "too_soon";
  }
  if (
    instant(startsAt) - now.getTime() >
    CHALLENGE_REQUEST_MAX_DAYS_AHEAD * MS_PER_DAY
  ) {
    return "too_far";
  }
  return null;
}

export const CHALLENGE_REQUEST_STEPS = [
  "requested",
  "booking",
  "posted",
] as const;

export type ChallengeRequestStep = (typeof CHALLENGE_REQUEST_STEPS)[number];

/** Where a request stands on Requested, Booking, Posted; null once it is closed. */
export function challengeRequestStep(
  state: ChallengeRequestState,
): ChallengeRequestStep | null {
  switch (state) {
    case "requested":
      return "requested";
    case "suggested":
    case "booking":
      return "booking";
    case "posted":
      return "posted";
    case "declined":
    case "withdrawn":
    case "expired":
      return null;
  }
}

export type ChallengeRequestTeamAction =
  | "accept_suggestion"
  | "decline_suggestion"
  | "withdraw";

/** What whoever acts for the Team may do. A posted request is the Challenge's to withdraw. */
export function challengeRequestTeamActions(
  state: ChallengeRequestState,
): ChallengeRequestTeamAction[] {
  switch (state) {
    case "suggested":
      return ["accept_suggestion", "decline_suggestion", "withdraw"];
    case "requested":
    case "booking":
      return ["withdraw"];
    case "posted":
    case "declined":
    case "withdrawn":
    case "expired":
      return [];
  }
}

export type ChallengeRequestOperatorAction =
  | "agree"
  | "suggest"
  | "post"
  | "decline";

/**
 * What an Operator may do. A suggestion waits for the Team, so it can be
 * replaced or the request declined, never posted over the Team's head.
 */
export function challengeRequestOperatorActions(
  state: ChallengeRequestState,
): ChallengeRequestOperatorAction[] {
  switch (state) {
    case "requested":
      return ["agree", "suggest", "post", "decline"];
    case "booking":
      return ["post", "suggest", "decline"];
    case "suggested":
      return ["suggest", "decline"];
    case "posted":
    case "declined":
    case "withdrawn":
    case "expired":
      return [];
  }
}

type NamedVenue = { id: string; name: string; city: string | null };

/** One request as every list returns it: `challengeRequests.listMine` and `listForOperator`. */
export type ChallengeRequestRowInput = {
  id: string;
  sport: Sport;
  state: ChallengeRequestState;
  team: { id: string; displayName: string };
  requestedBy: { id: string; name: string | null };
  sideSize: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  durationMinutes: number;
  note: string | null;
  asked: { venue: NamedVenue; startsAt: Instant };
  suggestion: {
    venue: NamedVenue;
    startsAt: Instant;
    accepted: boolean;
  } | null;
  terms: { venue: NamedVenue; startsAt: Instant };
  declineReason: string | null;
  rematchTeam: { id: string; displayName: string } | null;
  challenge: {
    id: string;
    state: "open" | "confirmed" | "expired" | "withdrawn";
    gameId: string | null;
    pricePerPlayerFils: number | null;
    court: { id: string; name: string } | null;
    opponent: { id: string; displayName: string } | null;
  } | null;
  createdAt: Instant;
  updatedAt: Instant;
};

/** Counts against the cap of three: on its way to the board, or on it and still open. */
export function isRequestLive(
  row: Pick<ChallengeRequestRowInput, "state" | "challenge">,
) {
  return (
    isRequestWithTemba(row.state) ||
    (row.state === "posted" && row.challenge?.state === "open")
  );
}

export function requestNeedsAnswer(
  row: Pick<ChallengeRequestRowInput, "state">,
) {
  return row.state === "suggested";
}
