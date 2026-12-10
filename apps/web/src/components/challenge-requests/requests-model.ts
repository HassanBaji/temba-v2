import type {
  ChallengeRequestRowInput,
  ChallengeRequestTeamAction,
} from "@repo/domain/challenge-request";
import type { ChallengeRequestCardView } from "@repo/domain/challenge-request-card";

import { gameHomeHref } from "~/lib/dashboard-paths";
import { maidanChallengeHref } from "~/lib/maidan-paths";

const ANSWERS = ["decline_suggestion", "accept_suggestion"] as const;

export type RequestAnswerAction = (typeof ANSWERS)[number];

/** The two answers to a suggestion, Decline first as the design lays them out. */
export function requestAnswerActions(
  actions: readonly ChallengeRequestTeamAction[],
): RequestAnswerAction[] {
  return ANSWERS.filter((action) => actions.includes(action));
}

/**
 * The start and the Venue a request showed when its answer was pressed. Sent
 * with the answer, they let the API refuse terms that changed since.
 */
export function seenTerms(row: Pick<ChallengeRequestRowInput, "terms">) {
  return {
    startsAt: new Date(row.terms.startsAt),
    venueId: row.terms.venue.id,
  };
}

export type SeenTerms = ReturnType<typeof seenTerms>;

/** Whether a request still stands on the terms a page showed. */
export function standsOn(
  row: Pick<ChallengeRequestRowInput, "terms">,
  seen: SeenTerms,
) {
  const standing = seenTerms(row);
  return (
    standing.venueId === seen.venueId &&
    standing.startsAt.getTime() === seen.startsAt.getTime()
  );
}

export type RequestCardLink = { kind: "game" | "challenge"; href: string };

/**
 * Where a request's card leads: the Game once a Team accepted, the Challenge
 * while it is on the board. A request still with Temba, or closed without a
 * Game, leads nowhere.
 */
export function requestCardLink(
  view: Pick<ChallengeRequestCardView, "gameId" | "challengeId" | "closed">,
): RequestCardLink | null {
  if (view.gameId) {
    return { kind: "game", href: gameHomeHref(view.gameId) };
  }
  if (view.challengeId && !view.closed) {
    return { kind: "challenge", href: maidanChallengeHref(view.challengeId) };
  }
  return null;
}

/** The one line an Earlier row ends on: how it closed, or that it became a Game. */
export function requestEarlierLine(
  view: Pick<ChallengeRequestCardView, "closedLine" | "footnote">,
): string | null {
  return view.closedLine ?? view.footnote;
}
