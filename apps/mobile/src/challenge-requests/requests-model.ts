import type { ChallengeRequestTeamAction } from "@repo/domain/challenge-request";
import type {
  ChallengeRequestCardView,
  ChallengeRequestStepStatus,
  ChallengeRequestStepView,
} from "@repo/domain/challenge-request-card";

import { challengePath } from "../challenges/challenges-model";
import { gamePath } from "../games/games-model";
import type { RouterOutputs } from "../trpc/react";

type MyRequest =
  RouterOutputs["challengeRequests"]["listMine"]["requests"][number];

/**
 * The start and the Venue a request showed when its answer was pressed. Sent
 * with the answer, they let the API refuse terms that changed since.
 */
export function seenTerms(row: Pick<MyRequest, "terms">) {
  return {
    startsAt: new Date(row.terms.startsAt),
    venueId: row.terms.venue.id,
  };
}

/** A list keeps what it last showed when a later read fails. */
export function listStatus(read: {
  hasData: boolean;
  loading: boolean;
}): "loading" | "error" | "ready" {
  return read.hasData ? "ready" : read.loading ? "loading" : "error";
}

type SegmentLook = {
  /** Solid ink once the step is reached; hatched while it is still ahead. */
  fill: "solid" | "hatch";
  weight: "regular" | "semibold";
  muted: boolean;
};

export type RequestStepSegment = SegmentLook & {
  key: string;
  label: string;
  accessibilityLabel: string;
};

const SEGMENT_LOOK: Record<ChallengeRequestStepStatus, SegmentLook> = {
  done: { fill: "solid", weight: "regular", muted: false },
  current: { fill: "solid", weight: "semibold", muted: false },
  todo: { fill: "hatch", weight: "regular", muted: true },
};

/** How each step of the stepper is drawn (design 3c): its segment and its label. */
export function requestStepSegments(
  steps: readonly ChallengeRequestStepView[],
): RequestStepSegment[] {
  return steps.map((step) => ({
    key: step.key,
    label: step.label,
    accessibilityLabel: step.accessibilityLabel,
    ...SEGMENT_LOOK[step.status],
  }));
}

const ANSWERS = ["decline_suggestion", "accept_suggestion"] as const;

export type RequestAnswerAction = (typeof ANSWERS)[number];

/** The two answers to a suggestion, Decline first as the design lays them out. */
export function requestAnswerActions(
  actions: readonly ChallengeRequestTeamAction[],
): RequestAnswerAction[] {
  return ANSWERS.filter((action) => actions.includes(action));
}

export type RequestCardLink = { kind: "game" | "challenge"; path: string };

/**
 * Where a request's card opens: the Game once a Team accepted, the Challenge
 * while it is on the board. A request that is still with Temba, or closed
 * without a Game, opens nothing.
 */
export function requestCardLink(
  view: Pick<ChallengeRequestCardView, "gameId" | "challengeId" | "closed">,
): RequestCardLink | null {
  if (view.gameId) {
    return { kind: "game", path: gamePath(view.gameId) };
  }
  if (view.challengeId && !view.closed) {
    return { kind: "challenge", path: challengePath(view.challengeId) };
  }
  return null;
}

/** The one line an Earlier row ends on: how it closed, or that it became a Game. */
export function requestEarlierLine(
  view: Pick<ChallengeRequestCardView, "closedLine" | "footnote">,
): string | null {
  return view.closedLine ?? view.footnote;
}

type QueryParam = string | string[] | undefined;

function singleParam(value: QueryParam): string | null {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

/** The request form's link: `?team=` names the Team that asks, `?rematch=` the Team it played. */
export function requestFormParams(params: {
  team?: QueryParam;
  rematch?: QueryParam;
}): { teamId: string | null; rematchTeamId: string | null } {
  return {
    teamId: singleParam(params.team),
    rematchTeamId: singleParam(params.rematch),
  };
}

/**
 * The Team is asked for when there is a choice. An only Team that holds the
 * cap is shown too, so its line says why it cannot ask.
 */
export function showsTeamChoice(choices: readonly { disabled: boolean }[]) {
  return choices.length > 1 || choices.some((choice) => choice.disabled);
}
