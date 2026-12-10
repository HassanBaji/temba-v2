import type { DbClient, DbTx } from "@repo/db";
import { eq } from "drizzle-orm";

import { user, type NotificationType } from "@repo/db";

import { notify } from "#src/notifications/notify";
import { actingUserIds, type TeamForActing } from "#src/teams/acts-for-team";

type DbOrTx = DbClient | DbTx;

type OperatorNotice = {
  requestId: string;
  teamId: string;
  /** Who acted for the Team; an Operator who did is not told of their own move. */
  actorUserId: string;
};

/** Every Operator, from the directory copy of the Clerk flag (ADR-0081). */
async function tellOperators(
  database: DbOrTx,
  type: NotificationType,
  args: OperatorNotice & { dedupeKey: string },
) {
  const operators = await database
    .select({ id: user.id })
    .from(user)
    .where(eq(user.isOperator, true));
  return notify(database, {
    type,
    recipients: operators.map((operator) => ({
      userId: operator.id,
      audience: "admin" as const,
    })),
    excludeUserIds: [args.actorUserId],
    actorUserId: args.actorUserId,
    teamId: args.teamId,
    challengeRequestId: args.requestId,
    dedupeKey: args.dedupeKey,
  });
}

/** A Team asked Temba for a challenge. */
export function notifyRequestReceived(database: DbOrTx, args: OperatorNotice) {
  return tellOperators(database, "challenge_request_received", {
    ...args,
    dedupeKey: `challenge_request_received:${args.requestId}`,
  });
}

/** The Team took the Operator's other time: the field can be booked. */
export function notifyRequestSuggestionAccepted(
  database: DbOrTx,
  args: OperatorNotice & { acceptedAt: Date },
) {
  return tellOperators(database, "challenge_request_suggestion_accepted", {
    ...args,
    dedupeKey: `challenge_request_suggestion_accepted:${args.requestId}:${args.acceptedAt.getTime()}`,
  });
}

/**
 * The Team pulled out after an Operator had picked the request up, turned the
 * other time down, or withdrew the posted Challenge: a field may need
 * releasing.
 */
export function notifyRequestWithdrawn(database: DbOrTx, args: OperatorNotice) {
  return tellOperators(database, "challenge_request_withdrawn", {
    ...args,
    dedupeKey: `challenge_request_withdrawn:${args.requestId}`,
  });
}

type TeamNotice = {
  requestId: string;
  team: TeamForActing;
  /** The Operator who acted; told nothing when they also act for the Team. */
  operatorUserId: string | null;
};

async function tellTeam(
  database: DbOrTx,
  type: NotificationType,
  args: TeamNotice & { dedupeKey: string; challengeId?: string },
) {
  const recipients = await actingUserIds(database, args.team);
  return notify(database, {
    type,
    recipients: recipients.map((userId) => ({ userId, audience: "player" })),
    excludeUserIds: args.operatorUserId ? [args.operatorUserId] : [],
    teamId: args.team.id,
    challengeId: args.challengeId ?? null,
    challengeRequestId: args.requestId,
    dedupeKey: args.dedupeKey,
  });
}

/** An Operator agreed and is booking the field. */
export function notifyRequestAgreed(database: DbOrTx, args: TeamNotice) {
  return tellTeam(database, "challenge_request_agreed", {
    ...args,
    dedupeKey: `challenge_request_agreed:${args.requestId}`,
  });
}

/** An Operator suggested another time; each suggestion tells the Team again. */
export function notifyRequestSuggested(
  database: DbOrTx,
  args: TeamNotice & { suggestedAt: Date },
) {
  return tellTeam(database, "challenge_request_suggested", {
    ...args,
    dedupeKey: `challenge_request_suggested:${args.requestId}:${args.suggestedAt.getTime()}`,
  });
}

/** The request is on the board as a Challenge. */
export function notifyRequestPosted(
  database: DbOrTx,
  args: TeamNotice & { challengeId: string },
) {
  return tellTeam(database, "challenge_request_posted", {
    ...args,
    dedupeKey: `challenge_request_posted:${args.requestId}`,
  });
}

/** An Operator could not book it. */
export function notifyRequestDeclined(database: DbOrTx, args: TeamNotice) {
  return tellTeam(database, "challenge_request_declined", {
    ...args,
    dedupeKey: `challenge_request_declined:${args.requestId}`,
  });
}

/** The start came too close before anyone posted it. */
export function notifyRequestExpired(
  database: DbOrTx,
  args: { requestId: string; team: TeamForActing },
) {
  return tellTeam(database, "challenge_request_expired", {
    ...args,
    operatorUserId: null,
    dedupeKey: `challenge_request_expired:${args.requestId}`,
  });
}
