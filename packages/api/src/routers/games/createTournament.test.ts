import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  courts,
  gameCourts,
  games,
  groups,
  matches,
  user,
  venues,
} from "@repo/db/schema";

import { createGame } from "#src/routers/games/create";
import { gameById } from "#src/routers/games/byId";
import {
  createTournament,
  createTournamentInputSchema,
} from "#src/routers/games/createTournament";
import { commit } from "#src/soft-archive";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

async function insertUser(database: TestDatabase, email: string) {
  const [row] = await database
    .insert(user)
    .values({ name: "Test User", email })
    .returning({ id: user.id });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertVenue(
  database: TestDatabase,
  archivedAt: Date | null = null,
) {
  const [row] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Lisbon",
      country: "PT",
      archivedAt,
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
    .returning({ id: courts.id });
  if (!row) {
    throw new Error("Failed to insert court");
  }
  return row;
}

async function insertGroup(
  database: TestDatabase,
  args: { createdBy: string; venueId?: string },
) {
  const [row] = await database
    .insert(groups)
    .values({
      verifiedAt: new Date(),
      name: `Group ${crypto.randomUUID()}`,
      createdBy: args.createdBy,
      venueId: args.venueId,
    })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  return row;
}

function windowTimes() {
  const windowStart = new Date("2026-09-20T10:00:00");
  return {
    windowStart,
    windowEnd: new Date(windowStart.getTime() + 4 * 60 * 60 * 1000),
    matchMinutes: 45,
  };
}

function tournamentFields() {
  return {
    name: "Autumn Friendly",
    groupId: crypto.randomUUID(),
    isPublic: false,
    teamCount: 12,
    poolCount: 3,
    venueId: crypto.randomUUID(),
    matchMinutes: 45,
    ...windowTimes(),
  };
}

describe("createTournamentInputSchema", () => {
  it("takes Track payments only with a price above zero", () => {
    const priced = createTournamentInputSchema.safeParse({
      ...tournamentFields(),
      pricePerPlayerFils: 2000,
      trackPayments: true,
    });
    expect(priced.success && priced.data.trackPayments).toBe(true);
    const free = createTournamentInputSchema.safeParse({
      ...tournamentFields(),
      trackPayments: true,
    });
    expect(free.success).toBe(false);
    if (!free.success) {
      expect(free.error.flatten().fieldErrors.trackPayments?.[0]).toBe(
        "Set a price to track payments",
      );
    }
  });

  it("refuses a team count below 4", () => {
    const parsed = createTournamentInputSchema.safeParse({
      name: "Autumn Friendly",
      groupId: crypto.randomUUID(),
      isPublic: false,
      registrationMode: "individual",
      teamCount: 2,
      poolCount: 1,
      venueId: crypto.randomUUID(),
      ...windowTimes(),
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }
    expect(parsed.error.flatten().fieldErrors.teamCount?.[0]).toMatch(/4/u);
  });

  it("refuses an odd team count", () => {
    const parsed = createTournamentInputSchema.safeParse({
      name: "Autumn Friendly",
      groupId: crypto.randomUUID(),
      isPublic: false,
      registrationMode: "individual",
      teamCount: 5,
      poolCount: 1,
      venueId: crypto.randomUUID(),
      ...windowTimes(),
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }
    expect(parsed.error.flatten().fieldErrors.teamCount?.[0]).toMatch(/even/iu);
  });

  it("refuses a Pool count above a third of the team count", () => {
    const parsed = createTournamentInputSchema.safeParse({
      name: "Autumn Friendly",
      groupId: crypto.randomUUID(),
      isPublic: false,
      registrationMode: "individual",
      teamCount: 12,
      poolCount: 5,
      venueId: crypto.randomUUID(),
      ...windowTimes(),
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }
    expect(parsed.error.flatten().fieldErrors.poolCount?.[0]).toMatch(/4/u);
  });

  it("defaults Allow registering alone to yes", () => {
    const parsed = createTournamentInputSchema.safeParse({
      name: "Autumn Friendly",
      groupId: crypto.randomUUID(),
      isPublic: false,
      teamCount: 12,
      poolCount: 3,
      venueId: crypto.randomUUID(),
      ...windowTimes(),
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      return;
    }
    expect(parsed.data.allowSoloRegister).toBe(true);
  });

  it("takes a Game length from 10 to 120 in steps of 5, or none", () => {
    for (const matchMinutes of [undefined, null]) {
      const notSet = createTournamentInputSchema.safeParse({
        ...tournamentFields(),
        matchMinutes,
      });
      expect(notSet.success).toBe(true);
    }

    for (const matchMinutes of [9, 121, 12, 10.5]) {
      const parsed = createTournamentInputSchema.safeParse({
        ...tournamentFields(),
        matchMinutes,
      });
      expect(parsed.success).toBe(false);
      if (!parsed.success) {
        expect(
          parsed.error.issues.some((issue) => issue.path[0] === "matchMinutes"),
        ).toBe(true);
      }
    }

    for (const matchMinutes of [10, 45, 120]) {
      const parsed = createTournamentInputSchema.safeParse({
        ...tournamentFields(),
        matchMinutes,
      });
      expect(parsed.success).toBe(true);
    }
  });

  it("takes no Courts and no Round count for every shape", () => {
    const { poolCount: _poolCount, ...fields } = tournamentFields();
    for (const shape of [
      { tournamentShape: "groups_only", poolCount: 3 },
      { tournamentShape: "groups_then_knockout", poolCount: 3 },
      { tournamentShape: "rounds" },
      { tournamentShape: "knockout_only" },
      { tournamentShape: "king_of_the_court" },
      { tournamentShape: "americano" },
    ]) {
      const parsed = createTournamentInputSchema.safeParse({
        ...fields,
        ...shape,
        matchMinutes: undefined,
      });
      expect(parsed.success, shape.tournamentShape).toBe(true);
    }
  });

  it("refuses a window longer than 24 hours on windowEnd", () => {
    const windowStart = new Date("2026-09-23T22:00:00.000Z");
    const tooLong = createTournamentInputSchema.safeParse({
      ...tournamentFields(),
      windowStart,
      windowEnd: new Date(windowStart.getTime() + 24 * 60 * 60 * 1000 + 1),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(
        tooLong.error.issues.some((issue) => issue.path[0] === "windowEnd"),
      ).toBe(true);
    }

    const oneDay = createTournamentInputSchema.safeParse({
      ...tournamentFields(),
      windowStart,
      windowEnd: new Date(windowStart.getTime() + 24 * 60 * 60 * 1000),
    });
    expect(oneDay.success).toBe(true);

    const acrossMidnight = createTournamentInputSchema.safeParse({
      ...tournamentFields(),
      windowStart,
      windowEnd: new Date(windowStart.getTime() + 6 * 60 * 60 * 1000),
    });
    expect(acrossMidnight.success).toBe(true);
  });

  it("refuses Rounds below 1 or above twice the suggestion on roundCount", () => {
    for (const roundCount of [0, 7]) {
      const parsed = createTournamentInputSchema.safeParse({
        ...tournamentFields(),
        roundCount,
      });
      expect(parsed.success).toBe(false);
      if (parsed.success) {
        return;
      }
      expect(parsed.error.flatten().fieldErrors.roundCount?.[0]).toBe(
        "Rounds must be between 1 and 6",
      );
    }
    for (const roundCount of [1, 3, 6, null, undefined]) {
      const parsed = createTournamentInputSchema.safeParse({
        ...tournamentFields(),
        roundCount,
      });
      expect(parsed.success).toBe(true);
    }
  });
});

describe("createTournament", () => {
  it("creates a Friendly tournament with Pools, doubled playersAllowed, and no Matches", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-create@example.com");
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court A");
      const courtB = await insertCourt(db, venue.id, "Court B");
      const group = await insertGroup(db, { createdBy: owner.id });
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Autumn Friendly",
        groupId: group.id,
        isPublic: true,
        registrationMode: "individual",
        teamCount: 12,
        poolCount: 3,
        venueId: venue.id,
        courtIds: [courtA.id, courtB.id],
        pricePerPlayerFils: 1000,
        ...windowTimes(),
      });

      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.format).toBe("friendly_tournament");
      expect(row?.name).toBe("Autumn Friendly");
      expect(row?.groupId).toBe(group.id);
      expect(row?.poolCount).toBe(3);
      expect(row?.playersAllowed).toBe(24);
      expect(row?.teamsAllowed).toBe(12);
      expect(row?.isPublic).toBe(true);
      expect(row?.registrationMode).toBe("individual");
      expect(row?.allowSoloRegister).toBe(true);
      expect(row?.pricePerPlayerFils).toBe(1000);
      expect(row?.levelMinTenths).toBeNull();
      expect(row?.levelMaxTenths).toBeNull();
      expect(row?.matchMinutes).toBe(45);

      const detail = await gameById(db, {
        gameId: created.id,
        userId: owner.id,
      });
      expect(detail.allowSoloRegister).toBe(true);
      expect(detail.registrationMode).toBe("individual");

      const recordedCourts = await db.query.gameCourts.findMany({
        where: eq(gameCourts.gameId, created.id),
      });
      expect(recordedCourts.map((court) => court.courtId).sort()).toEqual(
        [courtA.id, courtB.id].sort(),
      );

      const createdMatches = await db.query.matches.findMany({
        where: eq(matches.gameId, created.id),
      });
      expect(createdMatches).toHaveLength(0);
    } finally {
      await close();
    }
  });

  it("stores a Gender tag and leaves a Social without one untagged", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-gender-tag@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const base = {
        createdBy: owner.id,
        name: "Ladies Social",
        groupId: group.id,
        isPublic: false,
        teamCount: 8,
        poolCount: 2,
        venueId: venue.id,
        ...windowTimes(),
      };

      const tagged = await createTournament(db, {
        ...base,
        genderTag: "mixed",
      });
      const untagged = await createTournament(db, base);

      const detailsOf = (gameId: string) =>
        gameById(db, { gameId, userId: owner.id });
      expect((await detailsOf(tagged.id)).genderTag).toBe("mixed");
      expect((await detailsOf(untagged.id)).genderTag).toBeNull();
    } finally {
      await close();
    }
  });

  it("refuses Complete Teams and stores Allow registering alone", async () => {
    const refused = createTournamentInputSchema.safeParse({
      name: "Team Cup",
      groupId: crypto.randomUUID(),
      isPublic: false,
      registrationMode: "team_only",
      teamCount: 8,
      poolCount: 2,
      venueId: crypto.randomUUID(),
      ...windowTimes(),
    });
    expect(refused.success).toBe(false);

    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-partner-only@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Team Cup",
        groupId: group.id,
        isPublic: false,
        allowSoloRegister: false,
        teamCount: 8,
        poolCount: 2,
        venueId: venue.id,
        levelMinTenths: 30,
        levelMaxTenths: 42,
        ...windowTimes(),
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.registrationMode).toBe("individual");
      expect(row?.allowSoloRegister).toBe(false);
      expect(row?.playersAllowed).toBe(16);
      expect(row?.teamsAllowed).toBe(8);
      expect(row?.levelMinTenths).toBe(30);
      expect(row?.levelMaxTenths).toBe(42);

      const detail = await gameById(db, {
        gameId: created.id,
        userId: owner.id,
      });
      expect(detail.allowSoloRegister).toBe(false);
      expect(detail.registrationMode).toBe("individual");
    } finally {
      await close();
    }
  });

  it("saves a one-day tournament whose window is shorter than the fit", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-overrun@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const windowStart = new Date("2026-09-20T10:00:00");
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Tight Saturday",
        groupId: group.id,
        isPublic: false,
        registrationMode: "individual",
        teamCount: 12,
        poolCount: 3,
        venueId: venue.id,
        windowStart,
        windowEnd: new Date(windowStart.getTime() + 60 * 60 * 1000),
        matchMinutes: 45,
      });
      expect(created.id).toBeDefined();
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.poolCount).toBe(3);
    } finally {
      await close();
    }
  });

  it("refuses a Group the caller may not organize", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-owner@example.com");
      const other = await insertUser(db, "tournament-other@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      await expect(
        createTournament(db, {
          createdBy: other.id,
          name: "Not yours",
          groupId: group.id,
          isPublic: false,
          registrationMode: "individual",
          teamCount: 8,
          poolCount: 2,
          venueId: venue.id,
          ...windowTimes(),
        }),
      ).rejects.toBeInstanceOf(TRPCError);
    } finally {
      await close();
    }
  });

  it("creates a Club Group Game at its Soft-archived linked Venue, skipping Court", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-archived@example.com");
      const venue = await insertVenue(db);
      const court = await insertCourt(db, venue.id, "Court 1");
      const group = await insertGroup(db, {
        createdBy: owner.id,
        venueId: venue.id,
      });
      await commit(db, { venueId: venue.id }, "archived");
      const input = {
        createdBy: owner.id,
        name: "Archived Cup",
        groupId: group.id,
        isPublic: false,
        registrationMode: "individual" as const,
        teamCount: 8,
        poolCount: 2,
        venueId: venue.id,
        ...windowTimes(),
      };
      await expect(
        createTournament(db, { ...input, courtIds: [court.id] }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "Skip Court when the linked Venue is Soft-archived",
      });

      const created = await createTournament(db, input);
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.venueId).toBe(venue.id);
      // An archived Venue offers no Court to pick, so it caps nothing.
      expect(row?.courtCount).toBe(4);
    } finally {
      await close();
    }
  });

  it("refuses an unlocked Soft-archived Venue", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-dead-venue@example.com");
      const live = await insertVenue(db);
      const archived = await insertVenue(db);
      await commit(db, { venueId: archived.id }, "archived");
      const group = await insertGroup(db, { createdBy: owner.id });
      await expect(
        createTournament(db, {
          createdBy: owner.id,
          name: "Dead Venue Cup",
          groupId: group.id,
          isPublic: false,
          registrationMode: "individual",
          teamCount: 8,
          poolCount: 2,
          venueId: archived.id,
          ...windowTimes(),
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "Venue must be a live Operator Venue",
      });
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Live Venue Cup",
        groupId: group.id,
        isPublic: false,
        registrationMode: "individual",
        teamCount: 8,
        poolCount: 2,
        venueId: live.id,
        ...windowTimes(),
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.venueId).toBe(live.id);
    } finally {
      await close();
    }
  });

  it("locks Venue to the Club Group linked Venue", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-linked@example.com");
      const linked = await insertVenue(db);
      const other = await insertVenue(db);
      const group = await insertGroup(db, {
        createdBy: owner.id,
        venueId: linked.id,
      });
      await expect(
        createTournament(db, {
          createdBy: owner.id,
          name: "Wrong Venue",
          groupId: group.id,
          isPublic: false,
          registrationMode: "individual",
          teamCount: 8,
          poolCount: 2,
          venueId: other.id,
          ...windowTimes(),
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "Venue must be this Group’s linked Venue",
      });

      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Right Venue",
        groupId: group.id,
        isPublic: false,
        registrationMode: "individual",
        teamCount: 8,
        poolCount: 2,
        venueId: linked.id,
        ...windowTimes(),
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.venueId).toBe(linked.id);
    } finally {
      await close();
    }
  });

  it("stores matchMinutes and returns it from the Game", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-length@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Short slots",
        groupId: group.id,
        isPublic: false,
        teamCount: 8,
        poolCount: 2,
        venueId: venue.id,
        ...windowTimes(),
        matchMinutes: 30,
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.matchMinutes).toBe(30);
      const detail = await gameById(db, {
        gameId: created.id,
        userId: owner.id,
      });
      expect(detail.matchMinutes).toBe(30);
    } finally {
      await close();
    }
  });

  it("stores no Game length when it is left out, and never one for King of the court", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-no-length@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const { matchMinutes: _matchMinutes, ...window } = windowTimes();
      const base = {
        createdBy: owner.id,
        name: "No clock",
        groupId: group.id,
        isPublic: false,
        teamCount: 8,
        venueId: venue.id,
        ...window,
      };
      const stored = async (
        input: Parameters<typeof createTournament>[1],
      ): Promise<number | null | undefined> => {
        const created = await createTournament(db, input);
        const row = await db.query.games.findFirst({
          where: eq(games.id, created.id),
          columns: { matchMinutes: true },
        });
        return row?.matchMinutes;
      };

      expect(await stored({ ...base, poolCount: 2 })).toBeNull();
      expect(
        await stored({ ...base, poolCount: 2, matchMinutes: null }),
      ).toBeNull();
      expect(
        await stored({
          ...base,
          tournamentShape: "king_of_the_court",
          matchMinutes: 30,
        }),
      ).toBeNull();
    } finally {
      await close();
    }
  });

  it("refuses a Game length outside 10 to 120 or not a multiple of 5", async () => {
    const { db, close } = await createPgliteDb();
    try {
      for (const matchMinutes of [5, 12, 125]) {
        await expect(
          createTournament(db, {
            createdBy: crypto.randomUUID(),
            ...tournamentFields(),
            matchMinutes,
          }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "Game length must be from 10 to 120 minutes, in steps of 5",
        });
      }
    } finally {
      await close();
    }
  });

  it("refuses a window longer than 24 hours", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date("2026-09-23T10:00:00.000Z");
      await expect(
        createTournament(db, {
          createdBy: crypto.randomUUID(),
          ...tournamentFields(),
          windowStart,
          windowEnd: new Date(windowStart.getTime() + 24 * 60 * 60 * 1000 + 1),
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Finish time must be within 24 hours of the start",
      });
    } finally {
      await close();
    }
  });

  it("stores null Rounds when omitted or on the suggestion, and an explicit pick as given", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-rounds@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const stored = [];
      for (const roundCount of [undefined, null, 3, 5, 1, 6]) {
        const created = await createTournament(db, {
          ...tournamentFields(),
          createdBy: owner.id,
          groupId: group.id,
          venueId: venue.id,
          roundCount,
        });
        const row = await db.query.games.findFirst({
          where: eq(games.id, created.id),
        });
        stored.push(row?.roundCount);
      }
      expect(stored).toEqual([null, null, null, 5, 1, 6]);
    } finally {
      await close();
    }
  });

  it("refuses Rounds outside 1 to twice the planned suggestion", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-rounds-bad@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      for (const roundCount of [0, 7]) {
        await expect(
          createTournament(db, {
            ...tournamentFields(),
            createdBy: owner.id,
            groupId: group.id,
            venueId: venue.id,
            roundCount,
          }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "Rounds must be between 1 and 6",
        });
      }
    } finally {
      await close();
    }
  });

  it("works the Court count out from the size, capped by the Venue's Courts on record except for King of the court", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-court-count@example.com");
      const group = await insertGroup(db, { createdBy: owner.id });
      const bare = await insertVenue(db);
      const four = await insertVenue(db);
      for (const name of ["Court 1", "Court 2", "Court 3", "Court 4"]) {
        await insertCourt(db, four.id, name);
      }
      await db
        .insert(courts)
        .values({ venueId: four.id, name: "Pitch 1", sport: "football" });
      const { poolCount: _poolCount, ...fields } = tournamentFields();
      const courtCountOf = async (
        input: Partial<Parameters<typeof createTournament>[1]> & {
          venueId: string;
        },
      ) => {
        const created = await createTournament(db, {
          ...fields,
          createdBy: owner.id,
          groupId: group.id,
          ...input,
        });
        const row = await db.query.games.findFirst({
          where: eq(games.id, created.id),
          columns: { courtCount: true },
        });
        return row?.courtCount;
      };

      expect(await courtCountOf({ venueId: bare.id, poolCount: 3 })).toBe(6);
      expect(await courtCountOf({ venueId: four.id, poolCount: 3 })).toBe(4);
      expect(
        await courtCountOf({
          venueId: four.id,
          poolCount: 2,
          teamCount: 6,
        }),
      ).toBe(3);
      expect(
        await courtCountOf({
          venueId: four.id,
          tournamentShape: "king_of_the_court",
        }),
      ).toBe(6);
      expect(
        await courtCountOf({
          venueId: bare.id,
          tournamentShape: "americano",
          teamCount: 8,
        }),
      ).toBe(4);
      expect(
        await courtCountOf({
          venueId: four.id,
          tournamentShape: "americano",
          teamCount: 12,
        }),
      ).toBe(4);
    } finally {
      await close();
    }
  });

  it("names no Court for every shape, and stores an Americano without a Round count", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-no-courts@example.com");
      const group = await insertGroup(db, { createdBy: owner.id });
      const venue = await insertVenue(db);
      await insertCourt(db, venue.id, "Court 1");
      const { matchMinutes: _matchMinutes, ...window } = windowTimes();
      const stored = new Map<string, number | null>();
      for (const shape of [
        { tournamentShape: "groups_only", poolCount: 2 },
        { tournamentShape: "groups_then_knockout", poolCount: 2 },
        { tournamentShape: "rounds" },
        { tournamentShape: "knockout_only" },
        { tournamentShape: "king_of_the_court" },
        { tournamentShape: "americano" },
      ] as const) {
        const created = await createTournament(db, {
          createdBy: owner.id,
          name: "Nothing named",
          groupId: group.id,
          isPublic: false,
          teamCount: 8,
          venueId: venue.id,
          ...window,
          ...shape,
        });
        const row = await db.query.games.findFirst({
          where: eq(games.id, created.id),
          columns: { roundCount: true },
          with: { gameCourts: true },
        });
        expect(row?.gameCourts, shape.tournamentShape).toEqual([]);
        stored.set(shape.tournamentShape, row?.roundCount ?? null);
      }
      expect(stored.get("americano")).toBeNull();
    } finally {
      await close();
    }
  });

  it("refuses more named Courts than the Court count, and keeps the count when fewer are named", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-too-many@example.com");
      const group = await insertGroup(db, { createdBy: owner.id });
      const venue = await insertVenue(db);
      const courtA = await insertCourt(db, venue.id, "Court A");
      const courtB = await insertCourt(db, venue.id, "Court B");
      const courtC = await insertCourt(db, venue.id, "Court C");
      const input = {
        createdBy: owner.id,
        name: "Two courts",
        groupId: group.id,
        isPublic: false,
        teamCount: 4,
        poolCount: 1,
        venueId: venue.id,
        ...windowTimes(),
      };
      await expect(
        createTournament(db, {
          ...input,
          courtIds: [courtA.id, courtB.id, courtC.id],
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Name 2 Courts at most",
      });

      const created = await createTournament(db, {
        ...input,
        courtIds: [courtB.id],
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
        columns: { courtCount: true },
      });
      expect(row?.courtCount).toBe(2);
      const named = await db.query.gameCourts.findMany({
        where: eq(gameCourts.gameId, created.id),
      });
      expect(named.map((court) => court.courtId)).toEqual([courtB.id]);
    } finally {
      await close();
    }
  });

  it("leaves pool_count null on Friendly tournaments created through the existing Game create door", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "tournament-legacy@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, { createdBy: owner.id });
      const window = windowTimes();
      const created = await createGame(
        db,
        {
          createdBy: owner.id,
          groupId: group.id,
          isPublic: false,
          format: "friendly_tournament",
          registrationMode: "individual",
          playersAllowed: 8,
          venueId: venue.id,
          ...window,
        },
        { now: window.windowStart },
      );
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row?.format).toBe("friendly_tournament");
      expect(row?.poolCount).toBeNull();
      expect(row?.matchMinutes).toBeNull();
      expect(row?.allowSoloRegister).toBe(true);
    } finally {
      await close();
    }
  });
});
