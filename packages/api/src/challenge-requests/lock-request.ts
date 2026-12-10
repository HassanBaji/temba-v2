import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";

import { challengeRequests, teams, type DbTx } from "@repo/db";
import {
  challengeRequestOperatorActions,
  challengeRequestState,
  challengeRequestTeamActions,
  isRequestWithTemba,
  type ChallengeRequestOperatorAction,
  type ChallengeRequestState,
  type ChallengeRequestTeamAction,
} from "@repo/domain/challenge-request";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { userActsForTeam } from "#src/teams/acts-for-team";

type Action = ChallengeRequestTeamAction | ChallengeRequestOperatorAction;

async function lockRequest(tx: DbTx, requestId: string, locale: Locale) {
  const [request] = await tx
    .select()
    .from(challengeRequests)
    .where(eq(challengeRequests.id, requestId))
    .for("update");
  if (!request) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).challengeRequest.errors.notFound,
    });
  }
  return request;
}

/**
 * A door shut by the request's state says why: closed for good, no
 * suggestion waiting for an answer, or moved on since the page was loaded.
 */
function refuseState(
  state: ChallengeRequestState,
  action: Action,
  locale: Locale,
): never {
  const m = messagesFor(locale).challengeRequest.errors;
  const answersSuggestion =
    action === "accept_suggestion" || action === "decline_suggestion";
  let message = m.movedOn;
  if (state !== "posted") {
    if (!isRequestWithTemba(state)) {
      message = m.closed;
    } else if (answersSuggestion) {
      message = m.noSuggestion;
    }
  }
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * Every Team door starts here: the request row locked, the caller acting for
 * its Team, and the action one the request's read-time state allows.
 */
export async function lockRequestForTeam(
  tx: DbTx,
  args: {
    requestId: string;
    userId: string;
    action: ChallengeRequestTeamAction;
    now: Date;
    locale: Locale;
  },
) {
  const request = await lockRequest(tx, args.requestId, args.locale);
  const team = await tx.query.teams.findFirst({
    where: eq(teams.id, request.teamId),
  });
  if (!team || !(await userActsForTeam(tx, team, args.userId))) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(args.locale).challenge.errors.notActing,
    });
  }
  const state = challengeRequestState(request, args.now);
  if (!challengeRequestTeamActions(state).includes(args.action)) {
    refuseState(state, args.action, args.locale);
  }
  return { request, team, state };
}

/**
 * Every Operator door starts here: the request row locked, the action one
 * its read-time state allows, and its Team still there to be told.
 */
export async function lockRequestForOperator(
  tx: DbTx,
  args: {
    requestId: string;
    action: ChallengeRequestOperatorAction;
    now: Date;
    locale: Locale;
  },
) {
  const request = await lockRequest(tx, args.requestId, args.locale);
  const state = challengeRequestState(request, args.now);
  if (!challengeRequestOperatorActions(state).includes(args.action)) {
    refuseState(state, args.action, args.locale);
  }
  const team = await tx.query.teams.findFirst({
    where: eq(teams.id, request.teamId),
  });
  if (!team) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(args.locale).challengeRequest.errors.teamGone,
    });
  }
  return { request, team, state };
}
