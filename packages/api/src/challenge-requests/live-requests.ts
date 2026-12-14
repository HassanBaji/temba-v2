import type { DbClient, DbTx } from "@repo/db";
import { and, eq, gt, inArray, isNotNull } from "drizzle-orm";

import { challengeRequests, challenges } from "@repo/db";
import {
  CHALLENGE_REQUEST_STATUSES,
  challengeRequestState,
  isRequestWithTemba,
} from "@repo/domain/challenge-request";

type DbOrTx = DbClient | DbTx;

/** The statuses of a request on its way to the board, for a query; the deadline still decides its state. */
export const WITH_TEMBA_STATUSES = CHALLENGE_REQUEST_STATUSES.filter((status) =>
  isRequestWithTemba(status),
);

/**
 * What each Team holds against the cap of three: its requests still with
 * Temba whose deadline is ahead, and its posted Challenges still open.
 */
export async function loadLiveRequestCounts(
  database: DbOrTx,
  teamIds: readonly string[],
  now: Date,
) {
  const counts = new Map<string, number>(teamIds.map((teamId) => [teamId, 0]));
  if (teamIds.length === 0) {
    return counts;
  }
  const [requestRows, postedRows] = await Promise.all([
    database
      .select({
        teamId: challengeRequests.teamId,
        status: challengeRequests.status,
        venueId: challengeRequests.venueId,
        startsAt: challengeRequests.startsAt,
        suggestedVenueId: challengeRequests.suggestedVenueId,
        suggestedStartsAt: challengeRequests.suggestedStartsAt,
        suggestionAcceptedAt: challengeRequests.suggestionAcceptedAt,
      })
      .from(challengeRequests)
      .where(
        and(
          inArray(challengeRequests.teamId, [...teamIds]),
          inArray(challengeRequests.status, WITH_TEMBA_STATUSES),
        ),
      ),
    database
      .select({ teamId: challenges.teamId })
      .from(challenges)
      .where(
        and(
          inArray(challenges.teamId, [...teamIds]),
          eq(challenges.status, "open"),
          isNotNull(challenges.startsAt),
          gt(challenges.expiresAt, now),
        ),
      ),
  ]);
  const live = [
    ...requestRows.filter((row) =>
      isRequestWithTemba(challengeRequestState(row, now)),
    ),
    ...postedRows,
  ];
  for (const { teamId } of live) {
    counts.set(teamId, (counts.get(teamId) ?? 0) + 1);
  }
  return counts;
}
