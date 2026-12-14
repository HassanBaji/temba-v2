import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { challengeLevelWanted, challengePriceLine } from "./challenge-card";
import {
  CHALLENGE_REQUEST_STEPS,
  challengeRequestOperatorActions,
  challengeRequestStep,
  challengeRequestTeamActions,
  isRequestWithTemba,
  postedChallengeClosesAt,
  type ChallengeRequestRowInput,
  type ChallengeRequestState,
  type ChallengeRequestStep,
} from "./challenge-request";
import { formatGameStart } from "./format-game-start";
import { sideSizeLabel } from "./game-shape";
import { productDaysBetween } from "./product-timezone";
import { sportLabel } from "./sport";

type Instant = Date | string;

function instant(value: Instant) {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function present(part: string | null): part is string {
  return part != null;
}

/**
 * How a request reads at `now`: its state and, once posted, what became of the
 * Challenge. The list may be older than the clock, so the deadline is read
 * again here.
 */
type Standing =
  | "requested"
  | "suggested"
  | "booking"
  | "on_board"
  | "game"
  | "not_accepted"
  | "challenge_withdrawn"
  | "declined"
  | "withdrawn"
  | "suggestion_declined"
  | "expired";

type StandingRow = Pick<
  ChallengeRequestRowInput,
  "state" | "terms" | "suggestion" | "challenge"
>;

/** A Challenge that is no longer there reads as taken back. */
function postedStanding(
  challenge: StandingRow["challenge"],
  closed: boolean,
): Standing {
  switch (challenge?.state) {
    case "open":
      return closed ? "not_accepted" : "on_board";
    case "confirmed":
      return "game";
    case "expired":
      return "not_accepted";
    case "withdrawn":
    case undefined:
      return "challenge_withdrawn";
  }
}

function standingAt(row: StandingRow, now: Date): Standing {
  const closed =
    postedChallengeClosesAt(row.terms.startsAt).getTime() <= now.getTime();
  switch (row.state) {
    case "requested":
    case "suggested":
    case "booking":
      return closed ? "expired" : row.state;
    case "posted":
      return postedStanding(row.challenge, closed);
    case "declined":
      return "declined";
    case "withdrawn":
      return row.suggestion && !row.suggestion.accepted
        ? "suggestion_declined"
        : "withdrawn";
    case "expired":
      return "expired";
  }
}

const STATE_OF: Record<Standing, ChallengeRequestState> = {
  requested: "requested",
  suggested: "suggested",
  booking: "booking",
  on_board: "posted",
  game: "posted",
  not_accepted: "posted",
  challenge_withdrawn: "posted",
  declined: "declined",
  withdrawn: "withdrawn",
  suggestion_declined: "withdrawn",
  expired: "expired",
};

const LIVE: readonly Standing[] = [
  "requested",
  "suggested",
  "booking",
  "on_board",
];

/** "today", "yesterday", "3 days ago": when the Team asked. */
function askedLabel(createdAt: Instant, now: Date, locale: Locale) {
  const copy = messagesFor(locale).challengeRequest.card.asked;
  const days = productDaysBetween(new Date(instant(createdAt)), now);
  if (days <= 0) {
    return copy.today;
  }
  return days === 1 ? copy.yesterday : copy.daysAgo(days);
}

export type ChallengeRequestStepStatus = "done" | "current" | "todo";

export type ChallengeRequestStepView = {
  key: ChallengeRequestStep;
  label: string;
  status: ChallengeRequestStepStatus;
  accessibilityLabel: string;
};

/** Requested, Booking, Posted: what is behind is done, and a posted request has all three done. */
function stepsView(
  state: ChallengeRequestState,
  locale: Locale,
): ChallengeRequestStepView[] | null {
  const copy = messagesFor(locale).challengeRequest.card;
  const current = challengeRequestStep(state);
  if (!current) {
    return null;
  }
  const position = CHALLENGE_REQUEST_STEPS.indexOf(current);
  return CHALLENGE_REQUEST_STEPS.map((key, index) => {
    const status: ChallengeRequestStepStatus =
      current === "posted" || index < position
        ? "done"
        : index === position
          ? "current"
          : "todo";
    return {
      key,
      label: copy.steps[key],
      status,
      accessibilityLabel: copy.stepA11y(
        copy.steps[key],
        copy.stepStatus[status],
      ),
    };
  });
}

/** The Venue, and the Court once the Challenge is posted on one. */
/**
 * The Venue, with the Court once it is posted. Each name comes back isolated
 * where the language needs it, so the line it joins keeps its order beside
 * digits; isolating the whole place again would turn it around.
 */
function placeLine(row: ChallengeRequestRowInput, locale: Locale) {
  const m = messagesFor(locale);
  const court = row.state === "posted" ? row.challenge?.court : null;
  return court
    ? m.challenge.proposal.at(row.terms.venue.name, court.name)
    : m.challengeRequest.card.venue(row.terms.venue.name);
}

function formatLine(row: ChallengeRequestRowInput, locale: Locale) {
  return row.sport === "football" && row.sideSize != null
    ? sideSizeLabel(row.sideSize, locale)
    : null;
}

function postedPriceLine(row: ChallengeRequestRowInput, locale: Locale) {
  return row.state === "posted" && row.challenge
    ? challengePriceLine(row.challenge.pricePerPlayerFils, locale)
    : null;
}

function teamFootnote(
  row: ChallengeRequestRowInput,
  standing: Standing,
  locale: Locale,
) {
  const copy = messagesFor(locale).challengeRequest.card.footnote;
  switch (standing) {
    case "requested":
      return copy.requested[row.sport];
    case "booking":
      return copy.booking[row.sport];
    case "on_board":
      return copy.onBoard[row.sport];
    case "game":
      return row.challenge?.opponent
        ? copy.game(row.challenge.opponent.displayName)
        : copy.gameUnnamed;
    default:
      return null;
  }
}

function teamClosedLine(
  row: ChallengeRequestRowInput,
  standing: Standing,
  locale: Locale,
) {
  const copy = messagesFor(locale).challengeRequest.card.closed;
  const reason = row.declineReason?.trim();
  switch (standing) {
    case "declined":
      return reason ? copy.declinedBecause(reason) : copy.declined;
    case "withdrawn":
      return copy.withdrawn;
    case "suggestion_declined":
      return copy.suggestionDeclined;
    case "expired":
      return copy.expired;
    case "not_accepted":
      return copy.notAccepted[row.sport];
    case "challenge_withdrawn":
      return copy.challengeWithdrawn;
    default:
      return null;
  }
}

/**
 * One request on Maidan › Requests (design 3c). A suggestion waiting for an
 * answer reads "Temba suggests Sat 12 Dec, 7:00 PM" over what was asked, and
 * carries the two answers in place of a footnote. Every other card reads the
 * terms that stand, when the Team asked, the stepper while it is alive and one
 * line on where it is. A closed request has no stepper and says how it ended.
 */
export function challengeRequestCardView(
  row: ChallengeRequestRowInput,
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale);
  const copy = m.challengeRequest.card;
  const standing = standingAt(row, now);
  const state = STATE_OF[standing];
  const suggestion = standing === "suggested" ? row.suggestion : null;
  const title = suggestion
    ? copy.suggests(formatGameStart(suggestion.startsAt, locale))
    : formatGameStart(row.terms.startsAt, locale);
  const subline = suggestion
    ? copy.suggestsLine(
        suggestion.venue.name,
        instant(suggestion.startsAt) === instant(row.asked.startsAt)
          ? row.asked.venue.name
          : formatGameStart(row.asked.startsAt, locale),
      )
    : [
        placeLine(row, locale),
        formatLine(row, locale),
        postedPriceLine(row, locale),
        copy.forTeam(row.team.displayName),
      ]
        .filter(present)
        .join(copy.partSeparator);
  const closedLine = teamClosedLine(row, standing, locale);
  const closed = closedLine != null;
  const steps = closed ? null : stepsView(state, locale);
  const footnote = teamFootnote(row, standing, locale);
  const timeLabel = suggestion ? null : askedLabel(row.createdAt, now, locale);
  const stepLine =
    steps?.find((step) => step.status === "current")?.accessibilityLabel ??
    steps?.at(-1)?.accessibilityLabel ??
    null;
  return {
    id: row.id,
    sport: row.sport,
    teamName: row.team.displayName,
    title,
    subline,
    timeLabel,
    steps,
    needsAnswer: suggestion != null,
    footnote,
    actions: challengeRequestTeamActions(state),
    closed,
    closedLine,
    challengeId: row.challenge?.id ?? null,
    gameId: row.challenge?.gameId ?? null,
    accessibilityLabel: [
      title,
      subline,
      timeLabel,
      stepLine,
      footnote ?? closedLine,
    ]
      .filter(present)
      .join(m.group.metaSeparator),
  };
}

export type ChallengeRequestCardView = ReturnType<
  typeof challengeRequestCardView
>;

type ListedRow = StandingRow &
  Pick<ChallengeRequestRowInput, "createdAt" | "updatedAt">;

/**
 * Maidan › Requests in its two lists. Open: still with Temba, or on the board
 * and not yet accepted; a suggestion to answer leads, then the newest ask.
 * Earlier: everything else, newest first.
 */
export function groupMyRequests<Row extends ListedRow>(
  rows: readonly Row[],
  now: Date,
): { open: Row[]; earlier: Row[] } {
  const read = rows.map((row) => ({ row, standing: standingAt(row, now) }));
  const open = read
    .filter(({ standing }) => LIVE.includes(standing))
    .sort(
      (a, b) =>
        Number(b.standing === "suggested") -
          Number(a.standing === "suggested") ||
        instant(b.row.createdAt) - instant(a.row.createdAt) ||
        instant(a.row.terms.startsAt) - instant(b.row.terms.startsAt),
    );
  const earlier = read
    .filter(({ standing }) => !LIVE.includes(standing))
    .sort((a, b) => instant(b.row.updatedAt) - instant(a.row.updatedAt));
  return {
    open: open.map(({ row }) => row),
    earlier: earlier.map(({ row }) => row),
  };
}

function operatorStatusLine(
  row: ChallengeRequestRowInput,
  standing: Standing,
  locale: Locale,
) {
  const copy = messagesFor(locale).challengeRequest.operator.status;
  const reason = row.declineReason?.trim();
  switch (standing) {
    case "requested":
      return copy.requested;
    case "suggested":
      return copy.suggested;
    case "booking":
      return row.suggestion?.accepted ? copy.suggestionAccepted : copy.booking;
    case "on_board":
      return copy.onBoard;
    case "game":
      return row.challenge?.opponent
        ? copy.game(row.challenge.opponent.displayName)
        : copy.gameUnnamed;
    case "not_accepted":
      return copy.notAccepted;
    case "challenge_withdrawn":
      return copy.challengeWithdrawn;
    case "declined":
      return reason ? copy.declinedBecause(reason) : copy.declined;
    case "withdrawn":
      return copy.withdrawn;
    case "suggestion_declined":
      return copy.suggestionDeclined;
    case "expired":
      return copy.expired;
  }
}

/**
 * One request in the Operator queue: the Team, the terms that stand, the facts
 * an Operator books by, what the Team first asked for when the terms moved,
 * and the one line on what happens next.
 */
export function operatorRequestRowView(
  row: ChallengeRequestRowInput,
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale);
  const copy = m.challengeRequest.operator;
  const standing = standingAt(row, now);
  const title = formatGameStart(row.terms.startsAt, locale);
  const place = placeLine(row, locale);
  const venueLine = row.terms.venue.city
    ? copy.venueIn(place, row.terms.venue.city)
    : place;
  const requester =
    (row.requestedBy.name ?? "").trim() || m.team.memberFallback;
  const facts = [
    sportLabel(row.sport, locale),
    formatLine(row, locale),
    challengeLevelWanted(
      row.levelMinTenths,
      row.levelMaxTenths,
      locale,
      row.sport,
    ),
    m.dates.minutes(row.durationMinutes),
    postedPriceLine(row, locale),
    copy.askedBy(requester),
    row.rematchTeam ? copy.rematch(row.rematchTeam.displayName) : null,
  ].filter(present);
  const moved =
    instant(row.terms.startsAt) !== instant(row.asked.startsAt) ||
    row.terms.venue.id !== row.asked.venue.id;
  const note = (row.note ?? "").trim() || null;
  const statusLine = operatorStatusLine(row, standing, locale);
  return {
    id: row.id,
    sport: row.sport,
    teamName: row.team.displayName,
    title,
    venueLine,
    facts,
    note,
    askedLine: moved
      ? copy.askedFor(
          formatGameStart(row.asked.startsAt, locale),
          row.asked.venue.name,
        )
      : null,
    statusLine,
    timeLabel: askedLabel(row.createdAt, now, locale),
    actions: challengeRequestOperatorActions(STATE_OF[standing]),
    challengeId: row.challenge?.id ?? null,
    gameId: row.challenge?.gameId ?? null,
    accessibilityLabel: [
      row.team.displayName,
      title,
      venueLine,
      statusLine,
    ].join(m.group.metaSeparator),
  };
}

export type OperatorRequestRowView = ReturnType<typeof operatorRequestRowView>;

export const OPERATOR_QUEUE_SECTIONS = [
  "new",
  "waiting",
  "booking",
  "posted",
  "closed",
] as const;

export type OperatorQueueSection = (typeof OPERATOR_QUEUE_SECTIONS)[number];

const SECTION_OF: Record<ChallengeRequestState, OperatorQueueSection> = {
  requested: "new",
  suggested: "waiting",
  booking: "booking",
  posted: "posted",
  declined: "closed",
  withdrawn: "closed",
  expired: "closed",
};

type QueuedRow = StandingRow & Pick<ChallengeRequestRowInput, "updatedAt">;

/**
 * Lowest first: the soonest standing start while it is with Temba; posted
 * ones still to be played soonest first, then the played, latest first;
 * closed ones newest first.
 */
function placeInSection(
  row: QueuedRow,
  state: ChallengeRequestState,
  now: Date,
) {
  const start = instant(row.terms.startsAt);
  if (isRequestWithTemba(state)) {
    return start;
  }
  if (state === "posted") {
    return start > now.getTime() ? start : Number.MAX_SAFE_INTEGER - start;
  }
  return -instant(row.updatedAt);
}

/** The Operator queue in its sections: New, Waiting for the team, Booking, Posted, Closed. Empty ones are left out. */
export function groupOperatorQueue<Row extends QueuedRow>(
  rows: readonly Row[],
  now: Date,
  locale: Locale,
) {
  const titles = messagesFor(locale).challengeRequest.operator.sections;
  const read = rows.map((row) => {
    const state = STATE_OF[standingAt(row, now)];
    return { row, state, place: placeInSection(row, state, now) };
  });
  return OPERATOR_QUEUE_SECTIONS.map((key) => ({
    key,
    title: titles[key],
    rows: read
      .filter(({ state }) => SECTION_OF[state] === key)
      .sort((a, b) => a.place - b.place)
      .map(({ row }) => row),
  })).filter((section) => section.rows.length > 0);
}
