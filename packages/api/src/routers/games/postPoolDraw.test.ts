import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  courts,
  gameTeams,
  gameWaitlist,
  games,
  groups,
  matchSets,
  matches,
  user,
  venues,
} from "@repo/db/schema";

import { acceptInviteLink } from "#src/routers/games/acceptInviteLink";
import { acceptLookupInvite } from "#src/routers/games/acceptLookupInvite";
import { enterTournamentScore } from "#src/routers/games/enterTournamentScore";
import { gameById } from "#src/routers/games/byId";
import { createTournament } from "#src/routers/games/createTournament";
import { drawPools } from "#src/routers/games/drawPools";
import { kick } from "#src/routers/games/kick";
import { leaveGame } from "#src/routers/games/leave";
import { mergeHalfTeams } from "#src/routers/games/mergeHalfTeams";
import { moveSeat } from "#src/routers/games/moveSeat";
import { postPoolDraw } from "#src/routers/games/postPoolDraw";
import { registerSeat } from "#src/games/new-player-registers.test-support";
import { registerWithPartner } from "#src/games/new-player-registers.test-support";
import { reopenRegistration } from "#src/routers/games/reopenRegistration";
import { sendLookupInvite } from "#src/routers/games/sendLookupInvite";
import { undoPoolDraw } from "#src/routers/games/undoPoolDraw";
import { mintLink } from "#src/invites/doors";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

async function insertUser(
  database: TestDatabase,
  email: string,
  name?: string,
) {
  const [row] = await database
    .insert(user)
    .values({ name: name ?? email.split("@")[0] ?? "User", email })
    .returning({ id: user.id, name: user.name });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertVenue(database: TestDatabase) {
  const [row] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Lisbon",
      country: "PT",
    })
    .returning({ id: venues.id });
  if (!row) {
    throw new Error("Failed to insert venue");
  }
  return row;
}

async function insertCourt(
  database: TestDatabase,
  venueId: string,
  name: string,
) {
  const [row] = await database
    .insert(courts)
    .values({ venueId, name })
    .returning({ id: courts.id, name: courts.name });
  if (!row) {
    throw new Error("Failed to insert court");
  }
  return row;
}

async function insertGroup(database: TestDatabase, createdBy: string) {
  const [row] = await database
    .insert(groups)
    .values({
      verifiedAt: new Date(),
      name: `Group ${crypto.randomUUID()}`,
      createdBy,
    })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  return row;
}

// Fixture windows sit on fixed dates, so registration must still read as open.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-01T12:00:00"));
});

afterAll(() => {
  vi.useRealTimers();
});

function identityShuffle<T>(items: readonly T[]): T[] {
  return [...items];
}

async function insertTournament(
  database: TestDatabase,
  args: {
    createdBy: string;
    venueId: string;
    teamCount: number;
    poolCount: number;
    courtIds?: string[];
    windowStart: Date;
    windowEnd: Date;
    roundCount?: number | null;
  },
) {
  const group = await insertGroup(database, args.createdBy);
  const created = await createTournament(database, {
    createdBy: args.createdBy,
    name: "Autumn Friendly",
    groupId: group.id,
    isPublic: true,
    registrationMode: "individual",
    teamCount: args.teamCount,
    poolCount: args.poolCount,
    roundCount: args.roundCount,
    venueId: args.venueId,
    courtIds: args.courtIds,
    matchMinutes: 45,
    windowStart: args.windowStart,
    windowEnd: args.windowEnd,
  });
  return created.id;
}

async function insertNamedUsers(
  database: TestDatabase,
  prefix: string,
  count: number,
) {
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    rows.push(
      await insertUser(
        database,
        `${prefix}-${index}@example.com`,
        `${prefix}-${index + 1}`,
      ),
    );
  }
  return rows;
}

async function fillCompleteTeams(
  database: TestDatabase,
  gameId: string,
  players: { id: string }[],
  teamCount: number,
) {
  for (let index = 0; index < teamCount; index += 1) {
    const left = players[index * 2];
    const right = players[index * 2 + 1];
    if (!left || !right) {
      throw new Error("Not enough players to fill Game teams");
    }
    await registerSeat(database, {
      gameId,
      userId: left.id,
      sideIndex: index + 1,
      position: "left",
    });
    await registerSeat(database, {
      gameId,
      userId: right.id,
      sideIndex: index + 1,
      position: "right",
    });
  }
}

async function teamIdBySide(database: TestDatabase, gameId: string) {
  const rows = await database.query.gameTeams.findMany({
    where: eq(gameTeams.gameId, gameId),
    columns: { id: true, sideIndex: true, poolIndex: true },
  });
  const bySide = new Map<number, string>();
  for (const row of rows) {
    if (row.sideIndex == null) {
      continue;
    }
    bySide.set(row.sideIndex, row.id);
  }
  return bySide;
}

function sideOf(bySide: Map<number, string>, teamId: string | null) {
  for (const [side, id] of bySide) {
    if (id === teamId) {
      return side;
    }
  }
  return null;
}

async function postedSchedule(database: TestDatabase, gameId: string) {
  const bySide = await teamIdBySide(database, gameId);
  const rows = await database.query.matches.findMany({
    where: eq(matches.gameId, gameId),
  });
  return rows
    .map((row) => ({
      roundNumber: row.roundNumber,
      courtNumber: row.courtNumber,
      courtId: row.courtId,
      slot1: sideOf(bySide, row.slot1GameTeamId),
      slot2: sideOf(bySide, row.slot2GameTeamId),
    }))
    .sort((left, right) => {
      const round = (left.roundNumber ?? 0) - (right.roundNumber ?? 0);
      if (round !== 0) {
        return round;
      }
      const slot1 = (left.slot1 ?? 0) - (right.slot1 ?? 0);
      if (slot1 !== 0) {
        return slot1;
      }
      return (left.slot2 ?? 0) - (right.slot2 ?? 0);
    });
}

async function expectNoClockTimes(database: TestDatabase, gameId: string) {
  const rows = await database.query.matches.findMany({
    where: eq(matches.gameId, gameId),
    columns: { startTime: true, endTime: true, durationInMinutes: true },
  });
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row).toEqual({
      startTime: null,
      endTime: null,
      durationInMinutes: null,
    });
  }
}

/** Each Round's Court numbers in Court order, the Matches waiting for a Court last. */
async function courtNumbersByRound(database: TestDatabase, gameId: string) {
  const rows = await database.query.matches.findMany({
    where: eq(matches.gameId, gameId),
    columns: { roundNumber: true, courtNumber: true, courtId: true },
  });
  const byRound = new Map<
    number,
    { courtNumber: number | null; courtId: string | null }[]
  >();
  for (const row of rows) {
    const list = byRound.get(row.roundNumber ?? 0) ?? [];
    list.push({ courtNumber: row.courtNumber, courtId: row.courtId });
    byRound.set(row.roundNumber ?? 0, list);
  }
  return [...byRound.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, list]) =>
      list.sort(
        (left, right) =>
          (left.courtNumber ?? Number.MAX_SAFE_INTEGER) -
          (right.courtNumber ?? Number.MAX_SAFE_INTEGER),
      ),
    );
}

async function expectRefused(
  run: () => Promise<unknown>,
  code: TRPCError["code"],
  message: string | RegExp,
) {
  try {
    await run();
    throw new Error("expected the action to be refused");
  } catch (error) {
    expect(error).toBeInstanceOf(TRPCError);
    if (!(error instanceof TRPCError)) {
      return;
    }
    expect(error.code).toBe(code);
    if (typeof message === "string") {
      expect(error.message).toBe(message);
    } else {
      expect(error.message).toMatch(message);
    }
  }
}

async function seedDrawnEvenOneDay(database: TestDatabase, prefix: string) {
  const owner = await insertUser(database, `${prefix}-owner@example.com`);
  const venue = await insertVenue(database);
  const courtA = await insertCourt(database, venue.id, "Court 1");
  const courtB = await insertCourt(database, venue.id, "Court 2");
  const gameId = await insertTournament(database, {
    createdBy: owner.id,
    venueId: venue.id,
    teamCount: 4,
    poolCount: 1,
    courtIds: [courtA.id, courtB.id],
    windowStart: new Date("2026-09-20T10:00:00"),
    windowEnd: new Date("2026-09-20T16:00:00"),
  });
  const players = await insertNamedUsers(database, prefix, 8);
  await fillCompleteTeams(database, gameId, players, 4);
  await drawPools(database, {
    gameId,
    organizerUserId: owner.id,
    shuffle: identityShuffle,
  });
  return {
    owner,
    venue,
    courtA,
    courtB,
    gameId,
    players,
  };
}

async function seedPostedEvenOneDay(database: TestDatabase, prefix: string) {
  const drawn = await seedDrawnEvenOneDay(database, prefix);
  await postPoolDraw(database, {
    gameId: drawn.gameId,
    organizerUserId: drawn.owner.id,
  });
  return drawn;
}

describe("postPoolDraw", () => {
  it("posts each Match of an even Pool with its exact Round, Court and Game teams, and no clock time", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-even-day@example.com");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court 1");
      const courtB = await insertCourt(db, venue.id, "Court 2");
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 4,
        poolCount: 1,
        courtIds: [courtA.id, courtB.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "even-day", 8);
      await fillCompleteTeams(db, gameId, players, 4);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });

      const posted = await postPoolDraw(db, {
        gameId,
        organizerUserId: owner.id,
      });
      expect(posted.matchCount).toBe(6);

      const game = await db.query.games.findFirst({
        where: eq(games.id, gameId),
      });
      expect(game?.drawPostedAt).toBeInstanceOf(Date);
      expect(game?.registrationClosedAt).toBeInstanceOf(Date);

      expect(await postedSchedule(db, gameId)).toEqual([
        {
          roundNumber: 1,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 1,
          slot2: 4,
        },
        {
          roundNumber: 1,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 2,
          slot2: 3,
        },
        {
          roundNumber: 2,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 1,
          slot2: 3,
        },
        {
          roundNumber: 2,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 4,
          slot2: 2,
        },
        {
          roundNumber: 3,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 1,
          slot2: 2,
        },
        {
          roundNumber: 3,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 3,
          slot2: 4,
        },
      ]);
      await expectNoClockTimes(db, gameId);

      const detail = await gameById(db, { gameId, userId: owner.id });
      expect(detail.drawPostedAt).toBeInstanceOf(Date);
      expect(detail.matches).toHaveLength(6);
      expect(detail.matches.map((match) => match.roundNumber).sort()).toEqual([
        1, 1, 2, 2, 3, 3,
      ]);
    } finally {
      await close();
    }
  });

  it("posts the draw with no named Court, numbering the Courts from 1", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-unnamed@example.com");
      const venue = await insertVenue(db);
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 8,
        poolCount: 2,
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "unnamed", 16);
      await fillCompleteTeams(db, gameId, players, 8);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });

      const posted = await postPoolDraw(db, {
        gameId,
        organizerUserId: owner.id,
      });
      expect(posted.matchCount).toBe(12);

      const everyCourt = [1, 2, 3, 4].map((courtNumber) => ({
        courtNumber,
        courtId: null,
      }));
      expect(await courtNumbersByRound(db, gameId)).toEqual([
        everyCourt,
        everyCourt,
        everyCourt,
      ]);
      await expectNoClockTimes(db, gameId);
    } finally {
      await close();
    }
  });

  it("gives the first Court numbers to the named Courts, in name order", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-two-named@example.com");
      const venue = await insertVenue(db);
      const venueCourts = [];
      for (let index = 1; index <= 6; index += 1) {
        venueCourts.push(await insertCourt(db, venue.id, `Court ${index}`));
      }
      const court2 = venueCourts[1]!;
      const court5 = venueCourts[4]!;
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 12,
        poolCount: 3,
        courtIds: [court5.id, court2.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "two-named", 24);
      await fillCompleteTeams(db, gameId, players, 12);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });
      await postPoolDraw(db, { gameId, organizerUserId: owner.id });

      const round = [
        { courtNumber: 1, courtId: court2.id },
        { courtNumber: 2, courtId: court5.id },
        { courtNumber: 3, courtId: null },
        { courtNumber: 4, courtId: null },
        { courtNumber: 5, courtId: null },
        { courtNumber: 6, courtId: null },
      ];
      expect(await courtNumbersByRound(db, gameId)).toEqual([
        round,
        round,
        round,
      ]);
    } finally {
      await close();
    }
  });

  it("leaves the Matches past the Court count waiting for a Court", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-waiting@example.com");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court 1");
      await insertCourt(db, venue.id, "Court 2");
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 8,
        poolCount: 2,
        courtIds: [courtA.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "waiting", 16);
      await fillCompleteTeams(db, gameId, players, 8);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });
      await postPoolDraw(db, { gameId, organizerUserId: owner.id });

      const round = [
        { courtNumber: 1, courtId: courtA.id },
        { courtNumber: 2, courtId: null },
        { courtNumber: null, courtId: null },
        { courtNumber: null, courtId: null },
      ];
      expect(await courtNumbersByRound(db, gameId)).toEqual([
        round,
        round,
        round,
      ]);
      await expectNoClockTimes(db, gameId);
    } finally {
      await close();
    }
  });

  it("posts odd Pools with bye Rounds and no Game team playing twice in a Round", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-odd@example.com");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court 1");
      const courtB = await insertCourt(db, venue.id, "Court 2");
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 6,
        poolCount: 2,
        courtIds: [courtA.id, courtB.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "odd", 12);
      await fillCompleteTeams(db, gameId, players, 6);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });
      await postPoolDraw(db, { gameId, organizerUserId: owner.id });

      expect(await postedSchedule(db, gameId)).toEqual([
        {
          roundNumber: 1,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 2,
          slot2: 3,
        },
        {
          roundNumber: 1,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 5,
          slot2: 6,
        },
        {
          roundNumber: 2,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 1,
          slot2: 3,
        },
        {
          roundNumber: 2,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 4,
          slot2: 6,
        },
        {
          roundNumber: 3,
          courtNumber: 1,
          courtId: courtA.id,
          slot1: 1,
          slot2: 2,
        },
        {
          roundNumber: 3,
          courtNumber: 2,
          courtId: courtB.id,
          slot1: 4,
          slot2: 5,
        },
      ]);

      const byRound = new Map<number, number[]>();
      for (const row of await postedSchedule(db, gameId)) {
        const sides = byRound.get(row.roundNumber ?? 0) ?? [];
        if (row.slot1 != null) {
          sides.push(row.slot1);
        }
        if (row.slot2 != null) {
          sides.push(row.slot2);
        }
        byRound.set(row.roundNumber ?? 0, sides);
      }
      for (const sides of byRound.values()) {
        expect(new Set(sides).size).toBe(sides.length);
      }
    } finally {
      await close();
    }
  });

  it("closes outstanding Waitlist entries and keeps an existing registration close", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-wait@example.com");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court 1");
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 4,
        poolCount: 1,
        courtIds: [courtA.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "wait-full", 8);
      await fillCompleteTeams(db, gameId, players, 4);
      const waiter = await insertUser(db, "waiter@example.com", "Waiter");
      const waitlisted = await registerSeat(db, {
        gameId,
        userId: waiter.id,
        sideIndex: 1,
        position: "left",
      });
      expect(waitlisted.waitlisted).toBe(true);
      const closedAt = new Date("2026-09-19T12:00:00");
      await db
        .update(games)
        .set({ registrationClosedAt: closedAt })
        .where(eq(games.id, gameId));
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });
      await postPoolDraw(db, { gameId, organizerUserId: owner.id });

      const remaining = await db.query.gameWaitlist.findMany({
        where: eq(gameWaitlist.gameId, gameId),
      });
      expect(remaining).toHaveLength(0);
      const game = await db.query.games.findFirst({
        where: eq(games.id, gameId),
      });
      expect(game?.registrationClosedAt).toEqual(closedAt);
    } finally {
      await close();
    }
  });

  it("refuses a non-organizer", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "owner-auth@example.com");
      const ada = await insertUser(db, "ada-auth@example.com", "Ada");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court 1");
      const gameId = await insertTournament(db, {
        createdBy: owner.id,
        venueId: venue.id,
        teamCount: 4,
        poolCount: 1,
        courtIds: [courtA.id],
        windowStart: new Date("2026-09-20T10:00:00"),
        windowEnd: new Date("2026-09-20T16:00:00"),
      });
      const players = await insertNamedUsers(db, "auth", 8);
      await fillCompleteTeams(db, gameId, players, 4);
      await drawPools(db, {
        gameId,
        organizerUserId: owner.id,
        shuffle: identityShuffle,
      });
      await expectRefused(
        () => postPoolDraw(db, { gameId, organizerUserId: ada.id }),
        "FORBIDDEN",
        "Only an organizer can do that",
      );
    } finally {
      await close();
    }
  });
});

async function seedDrawnOneDay(
  database: TestDatabase,
  args: {
    prefix: string;
    teamCount: number;
    poolCount: number;
    filledTeams: number;
    roundCount?: number | null;
  },
) {
  const owner = await insertUser(database, `${args.prefix}-owner@example.com`);
  const venue = await insertVenue(database);
  const courtA = await insertCourt(database, venue.id, "Court 1");
  const courtB = await insertCourt(database, venue.id, "Court 2");
  const gameId = await insertTournament(database, {
    createdBy: owner.id,
    venueId: venue.id,
    teamCount: args.teamCount,
    poolCount: args.poolCount,
    roundCount: args.roundCount,
    courtIds: [courtA.id, courtB.id],
    windowStart: new Date("2026-09-20T09:00:00"),
    windowEnd: new Date("2026-09-20T23:00:00"),
  });
  const players = await insertNamedUsers(
    database,
    args.prefix,
    args.filledTeams * 2,
  );
  await fillCompleteTeams(database, gameId, players, args.filledTeams);
  await drawPools(database, {
    gameId,
    organizerUserId: owner.id,
    shuffle: identityShuffle,
  });
  return { owner, gameId };
}

function pairingsOf(schedule: Awaited<ReturnType<typeof postedSchedule>>) {
  return schedule.map((row) => ({
    roundNumber: row.roundNumber,
    slot1: row.slot1,
    slot2: row.slot2,
  }));
}

describe("postPoolDraw with a chosen Round count", () => {
  it("follows one Pass of the drawn groups when Rounds were left on the suggestion", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnOneDay(db, {
        prefix: "rounds-null",
        teamCount: 6,
        poolCount: 1,
        filledTeams: 4,
      });
      const posted = await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(posted.matchCount).toBe(6);
      const schedule = await postedSchedule(db, seeded.gameId);
      expect([...new Set(schedule.map((row) => row.roundNumber))]).toEqual([
        1, 2, 3,
      ]);
    } finally {
      await close();
    }
  });

  it("silently clamps an explicit count above two Passes of the drawn groups", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnOneDay(db, {
        prefix: "rounds-clamp",
        teamCount: 6,
        poolCount: 1,
        filledTeams: 4,
        roundCount: 9,
      });
      const posted = await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(posted.matchCount).toBe(12);
      const schedule = await postedSchedule(db, seeded.gameId);
      expect(Math.max(...schedule.map((row) => row.roundNumber ?? 0))).toBe(6);

      const game = await db.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      expect(game?.roundCount).toBe(9);
      await undoPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      const undone = await db.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      expect(undone?.roundCount).toBe(9);
    } finally {
      await close();
    }
  });

  it("generates exactly the first R Rounds of the full schedule for a partial count", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnOneDay(db, {
        prefix: "rounds-partial",
        teamCount: 4,
        poolCount: 1,
        filledTeams: 4,
        roundCount: 2,
      });
      const posted = await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(posted.matchCount).toBe(4);
      expect(pairingsOf(await postedSchedule(db, seeded.gameId))).toEqual([
        { roundNumber: 1, slot1: 1, slot2: 4 },
        { roundNumber: 1, slot1: 2, slot2: 3 },
        { roundNumber: 2, slot1: 1, slot2: 3 },
        { roundNumber: 2, slot1: 4, slot2: 2 },
      ]);
    } finally {
      await close();
    }
  });

  it("generates two full Passes with Pass 2 slots swapped at twice the suggestion", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnOneDay(db, {
        prefix: "rounds-twice",
        teamCount: 4,
        poolCount: 1,
        filledTeams: 4,
        roundCount: 6,
      });
      const posted = await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(posted.matchCount).toBe(12);
      expect(pairingsOf(await postedSchedule(db, seeded.gameId))).toEqual([
        { roundNumber: 1, slot1: 1, slot2: 4 },
        { roundNumber: 1, slot1: 2, slot2: 3 },
        { roundNumber: 2, slot1: 1, slot2: 3 },
        { roundNumber: 2, slot1: 4, slot2: 2 },
        { roundNumber: 3, slot1: 1, slot2: 2 },
        { roundNumber: 3, slot1: 3, slot2: 4 },
        { roundNumber: 4, slot1: 3, slot2: 2 },
        { roundNumber: 4, slot1: 4, slot2: 1 },
        { roundNumber: 5, slot1: 2, slot2: 4 },
        { roundNumber: 5, slot1: 3, slot2: 1 },
        { roundNumber: 6, slot1: 2, slot2: 1 },
        { roundNumber: 6, slot1: 4, slot2: 3 },
      ]);
    } finally {
      await close();
    }
  });

  it("sits the smaller group out of the rest of the biggest group's Pass", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnOneDay(db, {
        prefix: "rounds-uneven",
        teamCount: 10,
        poolCount: 2,
        filledTeams: 9,
        roundCount: 10,
      });
      const posted = await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(posted.matchCount).toBe(32);
      const schedule = await postedSchedule(db, seeded.gameId);
      const smallerRounds = new Set(
        schedule
          .filter((row) => (row.slot1 ?? 0) >= 6)
          .map((row) => row.roundNumber),
      );
      expect(
        [...smallerRounds].sort((left, right) => (left ?? 0) - (right ?? 0)),
      ).toEqual([1, 2, 3, 6, 7, 8]);
      expect([...new Set(schedule.map((row) => row.roundNumber))].length).toBe(
        10,
      );
    } finally {
      await close();
    }
  });
});

describe("Pool draw freeze", () => {
  it("refuses seat changes, invites, merge and reopen with a Pool draw reason", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedDrawnEvenOneDay(db, "freeze");
      const outsider = await insertUser(db, "outsider-freeze@example.com");
      const partner = await insertUser(db, "partner-freeze@example.com");
      const lookupInvitee = await insertUser(db, "lookup-freeze@example.com");
      const linkInvitee = await insertUser(db, "link-freeze@example.com");
      const sent = await sendLookupInvite(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
        userIds: [lookupInvitee.id],
      });
      const inviteId = sent.sent[0]?.id;
      if (!inviteId) {
        throw new Error("Expected Lookup invite");
      }
      const minted = await mintLink(
        db,
        { kind: "game", id: seeded.gameId },
        { createdBy: seeded.owner.id },
      );
      expect(minted.ok).toBe(true);
      if (!minted.ok) {
        return;
      }
      await postPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });

      await expectRefused(
        () =>
          leaveGame(db, {
            gameId: seeded.gameId,
            userId: seeded.players[0]!.id,
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
      await expectRefused(
        () =>
          moveSeat(db, {
            gameId: seeded.gameId,
            userId: seeded.players[0]!.id,
            sideIndex: 2,
            position: "left",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
      await expectRefused(
        () =>
          registerSeat(db, {
            gameId: seeded.gameId,
            userId: outsider.id,
            sideIndex: 1,
            position: "left",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
      await expectRefused(
        () =>
          registerWithPartner(db, {
            gameId: seeded.gameId,
            userId: outsider.id,
            partnerUserId: partner.id,
            sideIndex: 1,
            position: "left",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
      await expectRefused(
        () =>
          reopenRegistration(db, {
            gameId: seeded.gameId,
            userId: seeded.owner.id,
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
      await expectRefused(
        () =>
          drawPools(db, {
            gameId: seeded.gameId,
            organizerUserId: seeded.owner.id,
            shuffle: identityShuffle,
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );

      await expectRefused(
        () =>
          acceptLookupInvite(db, {
            inviteId,
            userId: lookupInvitee.id,
            sideIndex: 1,
            position: "left",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );

      await expectRefused(
        () =>
          acceptInviteLink(db, {
            token: minted.link.token,
            userId: linkInvitee.id,
            sideIndex: 1,
            position: "left",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );

      await kick(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        userId: seeded.players[0]!.id,
      });
      await kick(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        userId: seeded.players[2]!.id,
      });
      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const first = detail.sides.find((side) => side.sideIndex === 1);
      const second = detail.sides.find((side) => side.sideIndex === 2);
      await expectRefused(
        () =>
          mergeHalfTeams(db, {
            gameId: seeded.gameId,
            organizerUserId: seeded.owner.id,
            firstGameTeamId: first!.gameTeamId!,
            secondGameTeamId: second!.gameTeamId!,
            firstPosition: "left",
            secondPosition: "right",
          }),
        "FORBIDDEN",
        "The groups are drawn",
      );
    } finally {
      await close();
    }
  });

  it("keeps Organizer kick available after posting", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedPostedEvenOneDay(db, "kick");
      const kicked = await kick(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        userId: seeded.players[0]!.id,
      });
      expect(kicked).toEqual({ ok: true });
      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const side1 = detail.sides.find((side) => side.sideIndex === 1);
      expect(side1?.left).toBeNull();
    } finally {
      await close();
    }
  });
});

describe("undoPoolDraw", () => {
  it("deletes every Pool Match and clears every Pool assignment", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedPostedEvenOneDay(db, "undo");
      const undone = await undoPoolDraw(db, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      expect(undone).toEqual({ ok: true });

      const matchRows = await db.query.matches.findMany({
        where: eq(matches.gameId, seeded.gameId),
      });
      expect(matchRows).toHaveLength(0);
      const teams = await db.query.gameTeams.findMany({
        where: eq(gameTeams.gameId, seeded.gameId),
      });
      expect(teams.every((team) => team.poolIndex == null)).toBe(true);
      const game = await db.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      expect(game?.drawPostedAt).toBeNull();

      await leaveGame(db, {
        gameId: seeded.gameId,
        userId: seeded.players[0]!.id,
      });
    } finally {
      await close();
    }
  });

  it("refuses undo once a Pool Match has a Set", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedPostedEvenOneDay(db, "undo-set");
      const [match] = await db.query.matches.findMany({
        where: eq(matches.gameId, seeded.gameId),
      });
      if (!match) {
        throw new Error("Expected a Pool Match");
      }
      await enterTournamentScore(db, {
        gameId: seeded.gameId,
        matchId: match.id,
        userId: seeded.owner.id,
        slot1GamesWon: 3,
        slot2GamesWon: 2,
      });
      await expectRefused(
        () =>
          undoPoolDraw(db, {
            gameId: seeded.gameId,
            organizerUserId: seeded.owner.id,
          }),
        "FORBIDDEN",
        "Cannot undo the group draw after a Set has been played",
      );
      const remaining = await db.query.matches.findMany({
        where: eq(matches.gameId, seeded.gameId),
      });
      expect(remaining).toHaveLength(6);
      const sets = await db.query.matchSets.findMany({
        where: eq(matchSets.matchId, match.id),
      });
      expect(sets).toHaveLength(1);
    } finally {
      await close();
    }
  });

  it("refuses undo once a Pool Match is completed", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedPostedEvenOneDay(db, "undo-done");
      const [match] = await db.query.matches.findMany({
        where: eq(matches.gameId, seeded.gameId),
      });
      if (!match) {
        throw new Error("Expected a Pool Match");
      }
      await db
        .update(matches)
        .set({ status: "completed" })
        .where(eq(matches.id, match.id));
      await expectRefused(
        () =>
          undoPoolDraw(db, {
            gameId: seeded.gameId,
            organizerUserId: seeded.owner.id,
          }),
        "FORBIDDEN",
        "Cannot undo the group draw after a Set has been played",
      );
    } finally {
      await close();
    }
  });

  it("refuses a non-organizer", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await seedPostedEvenOneDay(db, "undo-auth");
      const ada = await insertUser(db, "ada-undo@example.com", "Ada");
      await expectRefused(
        () =>
          undoPoolDraw(db, {
            gameId: seeded.gameId,
            organizerUserId: ada.id,
          }),
        "FORBIDDEN",
        "Only an organizer can do that",
      );
    } finally {
      await close();
    }
  });
});
