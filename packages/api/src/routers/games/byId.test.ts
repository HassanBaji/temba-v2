import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GamePositionEnum,
  MatchStatusEnum,
  courts,
  gameCourts,
  gamePlayers,
  gameTeamPlayers,
  gameTeams,
  games,
  groupMembers,
  groups,
  matches,
  matchSets,
  ratings,
  user,
  venues,
} from "@repo/db/schema";

import { gameById } from "#src/routers/games/byId";
import { completeMatch } from "#src/routers/games/completeMatch";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { createGame } from "#src/routers/games/create";
import { createTournament } from "#src/routers/games/createTournament";
import { drawPools } from "#src/routers/games/drawPools";
import { postPoolDraw } from "#src/routers/games/postPoolDraw";
import { registerSeat } from "#src/games/new-player-registers.test-support";
import { scoreSet } from "#src/routers/games/scoreSet";
import { createFriendlyGame } from "#src/games/create-friendly";
import { INITIAL_SIGMA, muFromLevel } from "@repo/domain/level";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

async function insertUser(database: TestDatabase, email: string) {
  const [row] = await database
    .insert(user)
    .values({ name: email.split("@")[0] ?? "User", email })
    .returning({ id: user.id });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertVenue(
  database: TestDatabase,
  coords?: { latitude?: string | null; longitude?: string | null },
) {
  const [row] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Lisbon",
      country: "PT",
      latitude: coords?.latitude,
      longitude: coords?.longitude,
    })
    .returning({
      id: venues.id,
      latitude: venues.latitude,
      longitude: venues.longitude,
    });
  if (!row) {
    throw new Error("Failed to insert venue");
  }
  return row;
}

async function insertGroup(database: TestDatabase, createdBy: string) {
  const [row] = await database
    .insert(groups)
    .values({ name: `Group ${crypto.randomUUID()}`, createdBy })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  return row;
}

async function insertFriendlyGame(
  database: TestDatabase,
  args: { createdBy: string; venueId: string },
) {
  const group = await insertGroup(database, args.createdBy);
  const windowStart = new Date();
  const created = await createFriendlyGame(database, {
    createdBy: args.createdBy,
    groupId: group.id,
    venueId: args.venueId,
    windowStart,
    windowEnd: new Date(windowStart.getTime() + 60 * 60 * 1000),
  });
  return created.game;
}

describe("gameById Venue coordinates", () => {
  it("returns the same stored decimals as Venue reads when both are present", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "coords-both@example.com");
      const venue = await insertVenue(db, {
        latitude: "26.228509",
        longitude: "50.58605",
      });
      const game = await insertFriendlyGame(db, {
        createdBy: owner.id,
        venueId: venue.id,
      });

      const detail = await gameById(db, { gameId: game.id, userId: owner.id });

      expect(detail.venue?.latitude).toEqual(venue.latitude);
      expect(detail.venue?.longitude).toEqual(venue.longitude);
    } finally {
      await close();
    }
  });

  it("returns nullable latitude and longitude when either coordinate is missing", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "coords-partial@example.com");
      const missingBoth = await insertVenue(db);
      const missingLng = await insertVenue(db, {
        latitude: "26.228509",
        longitude: null,
      });
      const missingLat = await insertVenue(db, {
        latitude: null,
        longitude: "50.58605",
      });

      const [bothUnset, noLng, noLat] = await Promise.all([
        insertFriendlyGame(db, {
          createdBy: owner.id,
          venueId: missingBoth.id,
        }),
        insertFriendlyGame(db, {
          createdBy: owner.id,
          venueId: missingLng.id,
        }),
        insertFriendlyGame(db, {
          createdBy: owner.id,
          venueId: missingLat.id,
        }),
      ]);

      const [unsetDetail, noLngDetail, noLatDetail] = await Promise.all([
        gameById(db, { gameId: bothUnset.id, userId: owner.id }),
        gameById(db, { gameId: noLng.id, userId: owner.id }),
        gameById(db, { gameId: noLat.id, userId: owner.id }),
      ]);

      expect(unsetDetail.venue?.latitude ?? null).toBeNull();
      expect(unsetDetail.venue?.longitude ?? null).toBeNull();
      expect(noLngDetail.venue?.latitude).toEqual(missingLng.latitude);
      expect(noLngDetail.venue?.longitude ?? null).toBeNull();
      expect(noLatDetail.venue?.latitude ?? null).toBeNull();
      expect(noLatDetail.venue?.longitude).toEqual(missingLat.longitude);
    } finally {
      await close();
    }
  });
});

async function seatFriendlyMatch(
  database: TestDatabase,
  args: {
    gameId: string;
    matchId: string;
    slot1: { left: { id: string }; right: { id: string } };
    slot2: { left: { id: string }; right: { id: string } };
  },
) {
  const [slot1Team] = await database
    .insert(gameTeams)
    .values({ gameId: args.gameId, sideIndex: 1 })
    .returning({ id: gameTeams.id });
  const [slot2Team] = await database
    .insert(gameTeams)
    .values({ gameId: args.gameId, sideIndex: 2 })
    .returning({ id: gameTeams.id });
  if (!slot1Team || !slot2Team) {
    throw new Error("Failed to insert game teams");
  }

  async function occupy(
    gameTeamId: string,
    occupant: { id: string },
    position: (typeof GamePositionEnum)[keyof typeof GamePositionEnum],
  ) {
    const [player] = await database
      .insert(gamePlayers)
      .values({ gameId: args.gameId, userId: occupant.id })
      .returning({ id: gamePlayers.id });
    if (!player) {
      throw new Error("Failed to insert game player");
    }
    await database.insert(gameTeamPlayers).values({
      gameTeamId,
      gamePlayerId: player.id,
      position,
    });
  }

  await occupy(slot1Team.id, args.slot1.left, GamePositionEnum.LEFT);
  await occupy(slot1Team.id, args.slot1.right, GamePositionEnum.RIGHT);
  await occupy(slot2Team.id, args.slot2.left, GamePositionEnum.LEFT);
  await occupy(slot2Team.id, args.slot2.right, GamePositionEnum.RIGHT);

  await database
    .update(matches)
    .set({
      slot1GameTeamId: slot1Team.id,
      slot2GameTeamId: slot2Team.id,
    })
    .where(eq(matches.id, args.matchId));

  return { slot1TeamId: slot1Team.id, slot2TeamId: slot2Team.id };
}

async function insertRating(
  database: TestDatabase,
  userId: string,
  level: number,
) {
  await database.insert(ratings).values({
    userId,
    sport: "padel",
    mu: muFromLevel(level),
    phi: 100,
    sigma: INITIAL_SIGMA,
    levelBand: "C2",
  });
}

async function setUpSeatedFriendlyGame(
  database: TestDatabase,
  args: { windowStart: Date; windowEnd: Date },
) {
  const [a, b, c, d] = await Promise.all([
    insertUser(database, `a-${crypto.randomUUID()}@example.com`),
    insertUser(database, `b-${crypto.randomUUID()}@example.com`),
    insertUser(database, `c-${crypto.randomUUID()}@example.com`),
    insertUser(database, `d-${crypto.randomUUID()}@example.com`),
  ]);
  if (!a || !b || !c || !d) {
    throw new Error("Failed to insert Users");
  }
  const venue = await insertVenue(database);

  const group = await insertGroup(database, a.id);
  const created = await createFriendlyGame(database, {
    createdBy: a.id,
    groupId: group.id,
    venueId: venue.id,
    windowStart: args.windowStart,
    windowEnd: args.windowEnd,
  });

  await seatFriendlyMatch(database, {
    gameId: created.game.id,
    matchId: created.matchId,
    slot1: { left: a, right: b },
    slot2: { left: c, right: d },
  });

  const sets = await database.query.matchSets.findMany({
    where: eq(matchSets.matchId, created.matchId),
  });

  return { game: created.game, matchId: created.matchId, sets, a, b, c, d };
}

describe("gameById isGroupMember", () => {
  it("is true only for a member of the Game's Group", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "group-member-owner@example.com");
      const member = await insertUser(db, "group-member@example.com");
      const venue = await insertVenue(db);
      const game = await insertFriendlyGame(db, {
        createdBy: owner.id,
        venueId: venue.id,
      });
      if (!game.groupId) {
        throw new Error("Expected a Group Game");
      }
      await db
        .insert(groupMembers)
        .values({ groupId: game.groupId, userId: member.id });

      const asMember = await gameById(db, {
        gameId: game.id,
        userId: member.id,
      });
      const asOrganizer = await gameById(db, {
        gameId: game.id,
        userId: owner.id,
      });

      expect(asMember.isGroupMember).toBe(true);
      expect(asOrganizer.isGroupMember).toBe(false);
    } finally {
      await close();
    }
  });
});

describe("gameById roundCount", () => {
  it("exposes the stored Round count, null when the Organizer kept the suggestion", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "round-count@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, owner.id);
      const windowStart = new Date("2026-09-20T10:00:00");
      const stored = [];
      for (const roundCount of [undefined, 5]) {
        const created = await createTournament(db, {
          createdBy: owner.id,
          name: "Autumn Friendly",
          groupId: group.id,
          isPublic: false,
          teamCount: 12,
          poolCount: 3,
          venueId: venue.id,
          matchMinutes: 45,
          windowStart,
          windowEnd: new Date(windowStart.getTime() + 4 * 60 * 60 * 1000),
          roundCount,
        });
        const detail = await gameById(db, {
          gameId: created.id,
          userId: owner.id,
        });
        stored.push(detail.roundCount);
      }

      expect(stored).toEqual([null, 5]);
    } finally {
      await close();
    }
  });
});

describe("gameById on a Social's Courts", () => {
  const WINDOW_START = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const WINDOW_END = new Date(WINDOW_START.getTime() + 4 * 60 * 60 * 1000);

  async function insertSocial(
    database: TestDatabase,
    args: {
      teamCount: number;
      venueCourts: readonly string[];
      namedCourts: readonly string[];
      matchMinutes?: number;
    },
  ) {
    const owner = await insertUser(database, `${crypto.randomUUID()}@a.com`);
    const venue = await insertVenue(database);
    const courtRows =
      args.venueCourts.length === 0
        ? []
        : await database
            .insert(courts)
            .values(
              args.venueCourts.map((name) => ({ venueId: venue.id, name })),
            )
            .returning({ id: courts.id, name: courts.name });
    const group = await insertGroup(database, owner.id);
    await database
      .update(groups)
      .set({ verifiedAt: new Date() })
      .where(eq(groups.id, group.id));
    const created = await createTournament(database, {
      createdBy: owner.id,
      name: "Sunday Social",
      groupId: group.id,
      isPublic: true,
      teamCount: args.teamCount,
      poolCount: 1,
      venueId: venue.id,
      courtIds: courtRows
        .filter((court) => args.namedCourts.includes(court.name))
        .map((court) => court.id),
      matchMinutes: args.matchMinutes,
      windowStart: WINDOW_START,
      windowEnd: WINDOW_END,
    });
    return { owner, venue, gameId: created.id };
  }

  async function postDraw(
    database: TestDatabase,
    seeded: { gameId: string; owner: { id: string } },
    teamCount: number,
  ) {
    for (let team = 0; team < teamCount; team += 1) {
      for (const position of ["left", "right"] as const) {
        const player = await insertUser(
          database,
          `${crypto.randomUUID()}@a.com`,
        );
        await registerSeat(database, {
          gameId: seeded.gameId,
          userId: player.id,
          sideIndex: team + 1,
          position,
        });
      }
    }
    await drawPools(database, {
      gameId: seeded.gameId,
      organizerUserId: seeded.owner.id,
      shuffle: (items) => [...items],
    });
    await postPoolDraw(database, {
      gameId: seeded.gameId,
      organizerUserId: seeded.owner.id,
    });
  }

  it("reads the Court count, the named Courts in name order and a Game length that is not set", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await insertSocial(db, {
        teamCount: 8,
        venueCourts: ["Centre", "East", "West"],
        namedCourts: ["West", "Centre"],
      });
      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(detail.courtCount).toBe(3);
      expect(detail.matchMinutes).toBeNull();
      expect(detail.recordedCourts.map((court) => court.name)).toEqual([
        "Centre",
        "West",
      ]);

      const friendly = await insertFriendlyGame(db, {
        createdBy: seeded.owner.id,
        venueId: seeded.venue.id,
      });
      const friendlyDetail = await gameById(db, {
        gameId: friendly.id,
        userId: seeded.owner.id,
      });
      expect(friendlyDetail.courtCount).toBeNull();
    } finally {
      await close();
    }
  });

  it("reads a Social from before the Court count by the Courts it recorded, or by its size when it recorded none", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await insertSocial(db, {
        teamCount: 8,
        venueCourts: ["Centre", "East", "West"],
        namedCourts: ["Centre", "East"],
      });
      await db
        .update(games)
        .set({ courtCount: null })
        .where(eq(games.id, seeded.gameId));
      const read = async () =>
        (await gameById(db, { gameId: seeded.gameId, userId: seeded.owner.id }))
          .courtCount;
      expect(await read()).toBe(2);

      await db.delete(gameCourts).where(eq(gameCourts.gameId, seeded.gameId));
      expect(await read()).toBe(4);
    } finally {
      await close();
    }
  });

  it("gives a Social's Matches a Court label and no clock time, even with a Game length", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await insertSocial(db, {
        teamCount: 4,
        venueCourts: [],
        namedCourts: [],
        matchMinutes: 30,
      });
      await postDraw(db, seeded, 4);
      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(detail.courtCount).toBe(2);
      expect(detail.matches).toHaveLength(6);
      const byRound = (roundNumber: number) =>
        detail.matches
          .filter((match) => match.roundNumber === roundNumber)
          .map((match) => ({
            courtNumber: match.courtNumber,
            courtName: match.courtName,
            courtId: match.courtId,
            startTime: match.startTime,
            endTime: match.endTime,
            durationInMinutes: match.durationInMinutes,
          }))
          .sort((left, right) => left.courtNumber! - right.courtNumber!);
      const noTimes = {
        courtId: null,
        startTime: null,
        endTime: null,
        durationInMinutes: null,
      };
      for (const roundNumber of [1, 2, 3]) {
        expect(byRound(roundNumber)).toEqual([
          { ...noTimes, courtNumber: 1, courtName: "Court 1" },
          { ...noTimes, courtNumber: 2, courtName: "Court 2" },
        ]);
      }
    } finally {
      await close();
    }
  });

  it("reads the named Court's name, set on the day for a number without one, and next free for a Match that waits", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await insertSocial(db, {
        teamCount: 8,
        venueCourts: ["Centre", "East", "West"],
        namedCourts: ["Centre"],
      });
      await postDraw(db, seeded, 8);
      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const labels = detail.matches
        .filter((match) => match.roundNumber === 1)
        .sort(
          (left, right) =>
            (left.courtNumber ?? Number.MAX_SAFE_INTEGER) -
            (right.courtNumber ?? Number.MAX_SAFE_INTEGER),
        )
        .map((match) => [match.courtNumber, match.courtName]);
      expect(labels).toEqual([
        [1, "Centre"],
        [2, "Court set on the day"],
        [3, "Court set on the day"],
        [null, "Next free court"],
      ]);
    } finally {
      await close();
    }
  });

  it("does not read the clock times an older Social stored, and labels no Court it never numbered", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const seeded = await insertSocial(db, {
        teamCount: 4,
        venueCourts: ["Court 1", "Court 2"],
        namedCourts: ["Court 1", "Court 2"],
      });
      await postDraw(db, seeded, 4);
      const unplaced = (
        await db.query.matches.findMany({
          where: eq(matches.gameId, seeded.gameId),
          columns: { id: true, courtNumber: true },
        })
      ).find((match) => match.courtNumber === 1);
      await db
        .update(games)
        .set({ courtCount: null })
        .where(eq(games.id, seeded.gameId));
      await db
        .update(matches)
        .set({
          courtNumber: null,
          startTime: WINDOW_START,
          endTime: new Date(WINDOW_START.getTime() + 45 * 60 * 1000),
          durationInMinutes: 45,
        })
        .where(eq(matches.gameId, seeded.gameId));
      await db
        .update(matches)
        .set({ courtId: null })
        .where(eq(matches.id, unplaced!.id));

      const detail = await gameById(db, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(detail.courtCount).toBe(2);
      expect(
        detail.matches.every(
          (match) =>
            match.startTime === null &&
            match.endTime === null &&
            match.durationInMinutes === null,
        ),
      ).toBe(true);
      expect(
        detail.matches
          .map((match) => match.courtName)
          .sort((left, right) => (left ?? "").localeCompare(right ?? "")),
      ).toEqual([null, "Court 1", "Court 1", "Court 2", "Court 2", "Court 2"]);
    } finally {
      await close();
    }
  });
});

describe("gameById phase (TEM-177)", () => {
  it("is upcoming for a live Game whose window has not started", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() + 60 * 60 * 1000);
      const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);
      const { game, a } = await setUpSeatedFriendlyGame(db, {
        windowStart,
        windowEnd,
      });

      const detail = await gameById(db, { gameId: game.id, userId: a.id });

      expect(detail.phase).toBe("upcoming");
    } finally {
      await close();
    }
  });

  it("is needs_results once the window has ended with no result entered", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const windowEnd = new Date(Date.now() - 60 * 60 * 1000);
      const { game, a } = await setUpSeatedFriendlyGame(db, {
        windowStart,
        windowEnd,
      });

      const detail = await gameById(db, { gameId: game.id, userId: a.id });

      expect(detail.phase).toBe("needs_results");
    } finally {
      await close();
    }
  });

  it("is cancelled when the Game is cancelled", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() + 60 * 60 * 1000);
      const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);
      const { game, a } = await setUpSeatedFriendlyGame(db, {
        windowStart,
        windowEnd,
      });
      await db
        .update(games)
        .set({ cancelledAt: new Date() })
        .where(eq(games.id, game.id));

      const detail = await gameById(db, { gameId: game.id, userId: a.id });

      expect(detail.phase).toBe("cancelled");
    } finally {
      await close();
    }
  });

  it("is null for formats other than individual Friendly (e.g. Americano)", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "phase-americano@example.com");
      const venue = await insertVenue(db);
      const windowStart = new Date();
      const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);
      const group = await insertGroup(db, owner.id);
      const americano = await createGame(db, {
        createdBy: owner.id,
        groupId: group.id,
        isPublic: false,
        format: "americano",
        registrationMode: "individual",
        playersAllowed: 8,
        windowStart,
        windowEnd,
        venueId: venue.id,
      });

      const detail = await gameById(db, {
        gameId: americano.id,
        userId: owner.id,
      });

      expect(detail.phase).toBeNull();
    } finally {
      await close();
    }
  });
});

describe("gameById sides[].left/right levelBand (TEM-177)", () => {
  it("is the seated User's Rating band, and null with no Rating yet", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() + 60 * 60 * 1000);
      const windowEnd = new Date(windowStart.getTime() + 60 * 60 * 1000);
      const { game, a, b } = await setUpSeatedFriendlyGame(db, {
        windowStart,
        windowEnd,
      });
      await insertRating(db, a.id, 3.15);

      const detail = await gameById(db, { gameId: game.id, userId: a.id });

      const side1 = detail.sides.find((side) => side.sideIndex === 1);
      expect(side1?.left?.userId).toBe(a.id);
      expect(side1?.left?.levelBand).toBe("C2");
      expect(side1?.right?.userId).toBe(b.id);
      expect(side1?.right?.levelBand).toBeNull();
    } finally {
      await close();
    }
  });
});

describe("gameById matchResultConfirmation (TEM-177)", () => {
  it("reflects who has confirmed and who is still required", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const windowEnd = new Date(Date.now() - 60 * 60 * 1000);
      const { game, matchId, sets, a, b } = await setUpSeatedFriendlyGame(db, {
        windowStart,
        windowEnd,
      });
      const firstSet = sets[0];
      if (!firstSet) {
        throw new Error("Expected a Set shell");
      }

      await scoreSet(db, {
        gameId: game.id,
        matchId,
        setId: firstSet.id,
        userId: a.id,
        slot1GamesWon: 6,
        slot2GamesWon: 2,
      });

      const viewerA = await gameById(db, { gameId: game.id, userId: a.id });
      expect(viewerA.matchResultConfirmation?.confirmedUserIds).toEqual([a.id]);
      expect(viewerA.matchResultConfirmation?.requiredUserIds).toHaveLength(4);
      expect(viewerA.matchResultConfirmation?.viewerHasConfirmed).toBe(true);

      const viewerB = await gameById(db, { gameId: game.id, userId: b.id });
      expect(viewerB.matchResultConfirmation?.viewerHasConfirmed).toBe(false);
    } finally {
      await close();
    }
  });
});

describe("gameById ratingImpact (TEM-177)", () => {
  it("is populated for the viewer once the Match is Final, and omitted before", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const windowEnd = new Date(Date.now() - 60 * 60 * 1000);
      const { game, matchId, sets, a, b, c, d } = await setUpSeatedFriendlyGame(
        db,
        { windowStart, windowEnd },
      );
      const firstSet = sets[0];
      if (!firstSet) {
        throw new Error("Expected a Set shell");
      }

      await scoreSet(db, {
        gameId: game.id,
        matchId,
        setId: firstSet.id,
        userId: a.id,
        slot1GamesWon: 6,
        slot2GamesWon: 2,
      });

      const beforeFinal = await gameById(db, {
        gameId: game.id,
        userId: a.id,
      });
      expect(beforeFinal.phase).toBe("needs_results");
      expect(beforeFinal.ratingImpact).toBeNull();

      await confirmMatchResult(db, { gameId: game.id, matchId, userId: b.id });
      await confirmMatchResult(db, { gameId: game.id, matchId, userId: c.id });
      await confirmMatchResult(db, { gameId: game.id, matchId, userId: d.id });

      const afterFinal = await gameById(db, { gameId: game.id, userId: a.id });
      expect(afterFinal.phase).toBe("final");
      expect(
        afterFinal.matchResultConfirmation?.confirmedUserIds.sort(),
      ).toEqual([a.id, c.id].sort());
      expect(
        afterFinal.matchResultConfirmation?.sideConfirmedUserIds.sort(),
      ).toEqual([a.id, b.id, c.id, d.id].sort());
      expect(afterFinal.matchResultConfirmation?.confirmedByOrganizer).toBe(
        false,
      );
      expect(afterFinal.matchResultConfirmation?.confirmedAt).toBeInstanceOf(
        Date,
      );
      expect(beforeFinal.matchResultConfirmation?.confirmedAt).toBeNull();
      expect(afterFinal.ratingImpact?.newLevel).toBeGreaterThan(3);
      expect(afterFinal.ratingImpact?.levelChange).toBeGreaterThan(0);
      expect(afterFinal.ratingImpact?.muAfter).toBeGreaterThan(
        afterFinal.ratingImpact?.muBefore ?? Number.POSITIVE_INFINITY,
      );
      expect(afterFinal.ratingImpact?.isProvisional).toBe(true);
      expect(
        afterFinal.ratingImpact?.ratedMatchesRemainingToConfirm,
      ).toBeGreaterThan(0);
      expect(typeof afterFinal.ratingImpact?.newLevelBand).toBe("string");
    } finally {
      await close();
    }
  });

  it("is null for a viewing Organizer with no seat on the Match even once Final", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "organizer-final@example.com");
      const [a, b, c, d] = await Promise.all([
        insertUser(db, `a-${crypto.randomUUID()}@example.com`),
        insertUser(db, `b-${crypto.randomUUID()}@example.com`),
        insertUser(db, `c-${crypto.randomUUID()}@example.com`),
        insertUser(db, `d-${crypto.randomUUID()}@example.com`),
      ]);
      if (!a || !b || !c || !d) {
        throw new Error("Failed to insert Users");
      }
      const venue = await insertVenue(db);
      const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const windowEnd = new Date(Date.now() - 60 * 60 * 1000);
      const group = await insertGroup(db, organizer.id);
      const created = await createFriendlyGame(db, {
        createdBy: organizer.id,
        groupId: group.id,
        venueId: venue.id,
        windowStart,
        windowEnd,
      });
      await seatFriendlyMatch(db, {
        gameId: created.game.id,
        matchId: created.matchId,
        slot1: { left: a, right: b },
        slot2: { left: c, right: d },
      });
      const sets = await db.query.matchSets.findMany({
        where: eq(matchSets.matchId, created.matchId),
      });
      const firstSet = sets[0];
      if (!firstSet) {
        throw new Error("Expected a Set shell");
      }

      await scoreSet(db, {
        gameId: created.game.id,
        matchId: created.matchId,
        setId: firstSet.id,
        userId: a.id,
        slot1GamesWon: 6,
        slot2GamesWon: 2,
      });
      // Organizer force-completes without playing or confirming themselves.
      await completeMatch(db, {
        gameId: created.game.id,
        matchId: created.matchId,
        userId: organizer.id,
      });

      const detail = await gameById(db, {
        gameId: created.game.id,
        userId: organizer.id,
      });

      expect(detail.phase).toBe("final");
      expect(detail.ratingImpact).toBeNull();
    } finally {
      await close();
    }
  });
});

describe("gameById canReportWrongScore (TEM-185)", () => {
  it("is eligible for the organizer once Final; null before Final and for a non-organizer viewer", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const windowStart = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const windowEnd = new Date(Date.now() - 60 * 60 * 1000);
      const { game, matchId, sets, a, b, c, d } = await setUpSeatedFriendlyGame(
        db,
        { windowStart, windowEnd },
      );
      const firstSet = sets[0];
      if (!firstSet) {
        throw new Error("Expected a Set shell");
      }

      await scoreSet(db, {
        gameId: game.id,
        matchId,
        setId: firstSet.id,
        userId: a.id,
        slot1GamesWon: 6,
        slot2GamesWon: 2,
      });

      // `a` is both the seated Set-enterer and the Game's organizer
      // (`setUpSeatedFriendlyGame` creates the Game with `createdBy: a.id`).
      const beforeFinal = await gameById(db, {
        gameId: game.id,
        userId: a.id,
      });
      expect(beforeFinal.phase).toBe("needs_results");
      expect(beforeFinal.canReportWrongScore).toBeNull();

      await confirmMatchResult(db, { gameId: game.id, matchId, userId: b.id });
      await confirmMatchResult(db, { gameId: game.id, matchId, userId: c.id });
      await confirmMatchResult(db, { gameId: game.id, matchId, userId: d.id });

      const organizerView = await gameById(db, {
        gameId: game.id,
        userId: a.id,
      });
      expect(organizerView.phase).toBe("final");
      expect(organizerView.canReportWrongScore).toEqual({ eligible: true });

      // A non-organizer seated viewer does not get this organizer-only read.
      const nonOrganizerView = await gameById(db, {
        gameId: game.id,
        userId: b.id,
      });
      expect(nonOrganizerView.canReportWrongScore).toBeNull();
    } finally {
      await close();
    }
  });
});
