import type { DbClient, DbTx } from "@repo/db";
import { and, arrayContains, inArray } from "drizzle-orm";

import { venues } from "@repo/db";
import type { Sport } from "@repo/domain/sport";

import { liveVenuesWhere } from "#src/soft-archive/adapter";

type DbOrTx = DbClient | DbTx;

/** Live Venues whose Venue sports include the sport, by name; narrowed to `venueIds` when given. */
export async function liveVenuesOfferingSport(
  database: DbOrTx,
  sport: Sport,
  venueIds?: readonly string[],
) {
  if (venueIds?.length === 0) {
    return [];
  }
  return database
    .select({ id: venues.id, name: venues.name, city: venues.city })
    .from(venues)
    .where(
      and(
        liveVenuesWhere(),
        venueIds ? inArray(venues.id, [...venueIds]) : undefined,
        arrayContains(venues.sports, [sport]),
      ),
    )
    .orderBy(venues.name, venues.id);
}
