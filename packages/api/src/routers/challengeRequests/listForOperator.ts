import { asc, inArray } from "drizzle-orm";

import { courts } from "@repo/db";
import {
  isRequestWithTemba,
  type ChallengeRequestState,
} from "@repo/domain/challenge-request";
import type { Sport } from "@repo/domain/sport";

import {
  loadListedChallengeRequests,
  type ChallengeRequestRow,
} from "#src/challenge-requests/load-request-rows";
import { liveVenuesOfferingSport } from "#src/challenges/venues-for-sport";
import { type db } from "#src/db";
import { operatorProcedure } from "#src/trpc";

type DbClient = typeof db;

const SETTLED_FOR_DAYS = 14;

/** The queue's sections: New, Waiting for the team, Booking, Posted, Closed. */
const SECTION: Record<ChallengeRequestState, number> = {
  requested: 0,
  suggested: 1,
  booking: 2,
  posted: 3,
  declined: 4,
  withdrawn: 4,
  expired: 4,
};

/**
 * A request's place inside its section, lowest first: the soonest standing
 * start while it is with Temba; posted ones still to be played soonest first,
 * then the played, latest first; closed ones newest first.
 */
function placeInSection(request: ChallengeRequestRow, now: Date) {
  const start = request.terms.startsAt.getTime();
  if (isRequestWithTemba(request.state)) {
    return start;
  }
  if (request.state === "posted") {
    return start > now.getTime() ? start : Number.MAX_SAFE_INTEGER - start;
  }
  return -request.updatedAt.getTime();
}

/**
 * The Operator queue: every request still with Temba, the posted ones until
 * 14 days after their start, and the ones declined, withdrawn or expired in
 * the last 14 days, in the queue's section order. With them, the live Venues
 * of each sport and their Courts of that sport, for suggesting another Venue
 * and for posting on a Court.
 */
export async function listChallengeRequestsForOperator(
  database: DbClient,
  args: { now?: Date } = {},
) {
  const now = args.now ?? new Date();
  const [listed, padelVenues, footballVenues] = await Promise.all([
    loadListedChallengeRequests(database, {
      now,
      settledWithinDays: SETTLED_FOR_DAYS,
    }),
    liveVenuesOfferingSport(database, "padel"),
    liveVenuesOfferingSport(database, "football"),
  ]);
  const venueIds = [...padelVenues, ...footballVenues].map((venue) => venue.id);
  const courtRows =
    venueIds.length === 0
      ? []
      : await database
          .select({
            id: courts.id,
            name: courts.name,
            venueId: courts.venueId,
            sport: courts.sport,
          })
          .from(courts)
          .where(inArray(courts.venueId, venueIds))
          .orderBy(asc(courts.name), asc(courts.id));
  const withCourts = (sport: Sport, venues: typeof padelVenues) =>
    venues.map((venue) => ({
      ...venue,
      courts: courtRows
        .filter((court) => court.venueId === venue.id && court.sport === sport)
        .map((court) => ({ id: court.id, name: court.name })),
    }));

  return {
    requests: [...listed].sort(
      (a, b) =>
        SECTION[a.state] - SECTION[b.state] ||
        placeInSection(a, now) - placeInSection(b, now),
    ),
    venues: {
      padel: withCourts("padel", padelVenues),
      football: withCourts("football", footballVenues),
    },
  };
}

export const listForOperatorProcedure = operatorProcedure.query(
  async ({ ctx }) => listChallengeRequestsForOperator(ctx.db),
);
