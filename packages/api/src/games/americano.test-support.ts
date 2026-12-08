import { eq } from "drizzle-orm";

import { courts, gamePlayers, groups, user, venues } from "@repo/db/schema";
import type { TestDatabase } from "@repo/db/testing";

import { type db } from "#src/db";
import { createTournament } from "#src/routers/games/createTournament";
import { register } from "#src/games/new-player-registers.test-support";

export function asDb(database: TestDatabase): typeof db {
  return database as unknown as typeof db;
}

export async function insertAmericanoUser(
  database: TestDatabase,
  name: string,
) {
  const [row] = await database
    .insert(user)
    .values({ name, email: `${crypto.randomUUID()}@example.com` })
    .returning({ id: user.id, name: user.name });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

export async function insertAmericanoPlayers(
  database: TestDatabase,
  count: number,
) {
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    rows.push(await insertAmericanoUser(database, `Player ${index + 1} Haji`));
  }
  return rows;
}

/**
 * An open Americano on a fresh Verified Group. Its Venue has `courtCount`
 * Courts on record, one for every four players by default, and the Social
 * names `namedCourts` of them, all of them by default. `rounds` is the Round
 * count the Organizer picked, when they picked one.
 */
export async function insertAmericano(
  database: TestDatabase,
  args: {
    createdBy: string;
    players: number;
    rounds?: number;
    windowStart: Date;
    windowEnd: Date;
    courtCount?: number;
    namedCourts?: number;
    matchMinutes?: number | null;
  },
) {
  const [group] = await database
    .insert(groups)
    .values({
      verifiedAt: new Date(),
      name: `Group ${crypto.randomUUID()}`,
      createdBy: args.createdBy,
    })
    .returning({ id: groups.id });
  const [venue] = await database
    .insert(venues)
    .values({ name: "World Padel Academy", city: "Manama", country: "BH" })
    .returning({ id: venues.id });
  if (!group || !venue) {
    throw new Error("Failed to insert Group or Venue");
  }
  const courtCount = args.courtCount ?? args.players / 4;
  const courtRows =
    courtCount < 1
      ? []
      : await database
          .insert(courts)
          .values(
            Array.from({ length: courtCount }, (_, index) => ({
              venueId: venue.id,
              name: `Court ${index + 1}`,
            })),
          )
          .returning({ id: courts.id });
  const created = await createTournament(asDb(database), {
    createdBy: args.createdBy,
    name: "Sunday Social",
    groupId: group.id,
    isPublic: true,
    registrationMode: "individual",
    tournamentShape: "americano",
    teamCount: args.players / 2,
    roundCount: args.rounds,
    venueId: venue.id,
    courtIds: courtRows
      .slice(0, args.namedCourts ?? courtRows.length)
      .map((court) => court.id),
    matchMinutes: args.matchMinutes === undefined ? 30 : args.matchMinutes,
    windowStart: args.windowStart,
    windowEnd: args.windowEnd,
  });
  return created.id;
}

/** Signs each player up alone and returns their Game player ids in sign-up order. */
export async function registerAmericanoPlayers(
  database: TestDatabase,
  gameId: string,
  players: readonly { id: string }[],
) {
  for (const player of players) {
    await register(asDb(database), { gameId, userId: player.id });
  }
  const rows = await database.query.gamePlayers.findMany({
    where: eq(gamePlayers.gameId, gameId),
    columns: { id: true, userId: true, createdAt: true },
  });
  return players.map(
    (player) => rows.find((row) => row.userId === player.id)?.id ?? "",
  );
}
