import {
  isRequestLive,
  requestNeedsAnswer,
} from "@repo/domain/challenge-request";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import {
  loadListedChallengeRequests,
  type ChallengeRequestRow,
} from "#src/challenge-requests/load-request-rows";
import { type db } from "#src/db";
import { teamsUserActsFor } from "#src/teams/acts-for-team";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

export const MY_REQUESTS_LIMIT = 30;

const CLOSED_FOR_DAYS = 30;

/** A suggestion waiting for an answer leads, then the soonest standing start. */
function byWhatIsDueFirst(a: ChallengeRequestRow, b: ChallengeRequestRow) {
  return (
    Number(requestNeedsAnswer(b)) - Number(requestNeedsAnswer(a)) ||
    a.terms.startsAt.getTime() - b.terms.startsAt.getTime() ||
    a.createdAt.getTime() - b.createdAt.getTime()
  );
}

/**
 * The requests of every Team the viewer acts for. Live ones lead: still with
 * Temba, or posted with the Challenge still open. Then the closed ones of the
 * last 30 days, newest first. At most 30. Read-time clocks apply, so a request
 * past its deadline lists as expired before the job stamps it.
 */
export async function listMyChallengeRequests(
  database: DbClient,
  args: { userId: string; now?: Date },
) {
  const now = args.now ?? new Date();
  const teamIds = (await teamsUserActsFor(database, args.userId)).map(
    (team) => team.id,
  );
  const listed = await loadListedChallengeRequests(database, {
    now,
    settledWithinDays: CLOSED_FOR_DAYS,
    teamIds,
  });
  const live = listed
    .filter((request) => isRequestLive(request))
    .sort(byWhatIsDueFirst);
  const closed = listed
    .filter((request) => !isRequestLive(request))
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return { requests: [...live, ...closed].slice(0, MY_REQUESTS_LIMIT) };
}

export const listMineProcedure = protectedProcedure.query(async ({ ctx }) => {
  const appUser = await resolveAppUser(ctx.userId);
  return listMyChallengeRequests(ctx.db, { userId: appUser.id });
});
