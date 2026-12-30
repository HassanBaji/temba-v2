import { and, eq } from "drizzle-orm";

import {
  challengeRequests,
  notifications,
  type NotificationType,
} from "@repo/db/schema";
import type { TestDatabase } from "@repo/db/testing";

import {
  courtOf,
  makeTeam,
  makeUsers,
  makeVenue,
} from "#src/challenges/challenges.test-support";
import { type db } from "#src/db";
import { insertOperator } from "#src/ratings/group-rated-match.test-support";
import { agreeToChallengeRequest } from "#src/routers/challengeRequests/agree";
import {
  createChallengeRequest,
  type CreateChallengeRequestInput,
} from "#src/routers/challengeRequests/create";
import { declineChallengeRequest } from "#src/routers/challengeRequests/decline";
import { postChallengeRequest } from "#src/routers/challengeRequests/post";
import { suggestRequestTerms } from "#src/routers/challengeRequests/suggest";
import { withdrawChallengeRequest } from "#src/routers/challengeRequests/withdraw";

type DbClient = typeof db;

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** When every door is called unless a test moves the clock. */
export const now = new Date("2026-11-08T10:00:00Z");
/** The start Gooz FC asks for, four days ahead; the request's deadline is an hour before it. */
export const kickoff = new Date("2026-11-12T17:00:00Z");
/** The other time an Operator suggests, the day after. */
export const otherKickoff = new Date("2026-11-13T18:00:00Z");

/**
 * Gooz FC and Sunday Seven, two football Teams of seven captained by their
 * first User, two football Venues with a Court each, and two Operators.
 */
export async function requestSetup(database: TestDatabase) {
  const goozIds = await makeUsers(database, "Gooz", 7);
  const sevenIds = await makeUsers(database, "Seven", 7);
  const gooz = await makeTeam(database, {
    name: "Gooz FC",
    sport: "football",
    userIds: goozIds,
  });
  const seven = await makeTeam(database, {
    name: "Sunday Seven",
    sport: "football",
    userIds: sevenIds,
  });
  const pitches = await makeVenue(database, {
    name: "Matchday Pitches",
    city: "Manama",
    sport: "football",
  });
  const arena = await makeVenue(database, {
    name: "Arad Arena",
    city: "Muharraq",
    sport: "football",
  });
  const operator = await insertOperator(database, "operator-one");
  const otherOperator = await insertOperator(database, "operator-two");
  return {
    gooz,
    goozIds,
    captain: goozIds[0]!,
    seven,
    sevenIds,
    sevenCaptain: sevenIds[0]!,
    pitches,
    pitchesCourt: await courtOf(database, pitches.id),
    arena,
    arenaCourt: await courtOf(database, arena.id),
    operator,
    otherOperator,
  };
}

export type RequestSetup = Awaited<ReturnType<typeof requestSetup>>;

/** Gooz FC's Captain asks for a 6-a-side at Matchday Pitches at `kickoff`, unless told otherwise. */
export function ask(
  database: DbClient,
  setup: RequestSetup,
  overrides: Partial<CreateChallengeRequestInput> & {
    userId?: string;
    now?: Date;
  } = {},
) {
  return createChallengeRequest(database, {
    teamId: setup.gooz.id,
    sideSize: 6,
    venueId: setup.pitches.id,
    startsAt: kickoff,
    userId: setup.captain,
    now,
    ...overrides,
  });
}

/**
 * One request in every state, each with the User who acts for its Team:
 * Gooz FC holds the three still with Temba, Sunday Seven the posted one and
 * the closed ones. `expired` is a request nobody answered whose deadline
 * passed half an hour before `now`, not yet stamped by its job.
 */
export async function requestInEveryState(
  database: DbClient,
  setup: RequestSetup,
) {
  const operatorUserId = setup.operator.id;
  const seven = { teamId: setup.seven.id, userId: setup.sevenCaptain };

  const requested = await ask(database, setup);
  const suggested = await ask(database, setup);
  await suggestRequestTerms(database, {
    requestId: suggested.id,
    startsAt: otherKickoff,
    operatorUserId,
    now,
  });
  const booking = await ask(database, setup);
  await agreeToChallengeRequest(database, {
    requestId: booking.id,
    operatorUserId,
    now,
  });

  const posted = await ask(database, setup, seven);
  await postChallengeRequest(database, {
    requestId: posted.id,
    operatorUserId,
    now,
  });
  const declined = await ask(database, setup, seven);
  await declineChallengeRequest(database, {
    requestId: declined.id,
    operatorUserId,
    now,
  });
  const withdrawn = await ask(database, setup, seven);
  await withdrawChallengeRequest(database, {
    requestId: withdrawn.id,
    userId: seven.userId,
    now,
  });
  const expired = await ask(database, setup, {
    ...seven,
    startsAt: new Date(now.getTime() + 30 * MINUTE),
    now: new Date(now.getTime() - 3 * DAY),
  });

  return {
    requested: { id: requested.id, userId: setup.captain },
    suggested: { id: suggested.id, userId: setup.captain },
    booking: { id: booking.id, userId: setup.captain },
    posted: { id: posted.id, userId: seven.userId },
    declined: { id: declined.id, userId: seven.userId },
    withdrawn: { id: withdrawn.id, userId: seven.userId },
    expired: { id: expired.id, userId: seven.userId },
  };
}

export async function requestRow(database: TestDatabase, id: string) {
  const row = await database.query.challengeRequests.findFirst({
    where: eq(challengeRequests.id, id),
  });
  if (!row) {
    throw new Error("Challenge request missing");
  }
  return row;
}

/** The Notifications of one type written about a request. */
export function requestNotices(
  database: TestDatabase,
  requestId: string,
  type: NotificationType,
) {
  return database.query.notifications.findMany({
    where: and(
      eq(notifications.challengeRequestId, requestId),
      eq(notifications.type, type),
    ),
  });
}
