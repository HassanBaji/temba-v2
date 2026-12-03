/**
 * Sets Venue sports (ADR-0122) on every Venue from the Bahrain football pitch
 * list in ./football-pitches.ts: a Venue on the list becomes football only,
 * every other Venue padel only. A Venue is on the list when its name, city
 * and country match an entry, as db:seed:football-pitches created it.
 *
 * A Venue whose Courts disagree with the tag it would get (a listed Venue
 * with padel Courts, any other Venue with football Courts) is left as it is
 * and reported, for an Operator to settle on the Venue's page.
 *
 * Prints the plan and writes nothing unless run with --apply. Safe to rerun.
 *
 * Run: pnpm --filter @repo/api db:tag-venue-sports
 *      pnpm --filter @repo/api db:tag-venue-sports --apply
 */
import { type Sport } from "@repo/domain/sport";
import { venueSportsLabel } from "@repo/domain/venue-sports";

import { db } from "#src/db";

import { setVenueSports } from "#src/routers/venues/setSports";

import {
  FOOTBALL_PITCH_VENUES,
  FOOTBALL_PITCHES_COUNTRY,
} from "./football-pitches";

type VenueRow = {
  id: string;
  name: string;
  city: string;
  country: string;
  sports: Sport[];
  courts: { sport: Sport }[];
};

function databaseHost() {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "an unknown host";
  }
}

function identity(name: string, city: string, country: string) {
  return [name, city, country]
    .map((part) => part.trim().toLowerCase())
    .join("|");
}

function face(venue: Pick<VenueRow, "name" | "city">) {
  return `${venue.name}, ${venue.city}`;
}

function label(sports: readonly Sport[]) {
  return venueSportsLabel(sports, "en").toLowerCase();
}

function printList(title: string, lines: string[]) {
  if (lines.length === 0) {
    return;
  }
  console.log(`\n${title}`);
  for (const line of lines) console.log(`  ${line}`);
}

async function main() {
  const apply = process.argv.includes("--apply");
  console.log(
    `Tagging Venue sports in ${databaseHost()}${apply ? "" : " (dry run)"}…`,
  );

  const listed = new Map(
    FOOTBALL_PITCH_VENUES.map((entry) => [
      identity(entry.name, entry.city, FOOTBALL_PITCHES_COUNTRY),
      entry,
    ]),
  );
  const rows: VenueRow[] = await db.query.venues.findMany({
    columns: { id: true, name: true, city: true, country: true, sports: true },
    with: { courts: { columns: { sport: true } } },
    orderBy: (table, { asc }) => [asc(table.name), asc(table.city)],
  });

  const found = new Set<string>();
  const changes: { venue: VenueRow; sport: Sport }[] = [];
  const disagreeing: string[] = [];
  const counts: Record<Sport, number> = { padel: 0, football: 0 };

  for (const venue of rows) {
    const key = identity(venue.name, venue.city, venue.country);
    const onList = listed.has(key);
    if (onList) {
      found.add(key);
    }
    const sport: Sport = onList ? "football" : "padel";
    const otherCourts = venue.courts.filter((court) => court.sport !== sport);
    if (otherCourts.length > 0) {
      const courtCount = `${otherCourts.length} ${otherCourts[0]?.sport} ${otherCourts.length === 1 ? "Court" : "Courts"}`;
      disagreeing.push(
        `${face(venue)}: ${onList ? "on the list" : "not on the list"}, has ${courtCount}; stays ${label(venue.sports)}`,
      );
      continue;
    }
    counts[sport] += 1;
    if (venue.sports.length !== 1 || venue.sports[0] !== sport) {
      changes.push({ venue, sport });
    }
  }

  console.log(
    `\n${rows.length} Venues: ${counts.football} football only, ${counts.padel} padel only, ${disagreeing.length} left for an Operator.`,
  );
  printList(
    `${apply ? "Changing" : "Would change"} ${changes.length}:`,
    changes.map(
      ({ venue, sport }) =>
        `${face(venue)}: ${label(venue.sports)} → ${label([sport])}`,
    ),
  );
  printList(
    "Left as they are, because their Courts disagree with the list:",
    disagreeing,
  );
  printList(
    "On the list but not a Venue here (renamed, or never seeded):",
    [...listed.entries()]
      .filter(([key]) => !found.has(key))
      .map(([, entry]) => face(entry)),
  );

  if (!apply) {
    console.log("\nNothing written. Run again with --apply to write.");
    return;
  }
  for (const { venue, sport } of changes) {
    await setVenueSports(db, { venueId: venue.id, sports: [sport] });
  }
  console.log(`\nUpdated ${changes.length} Venues.`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
