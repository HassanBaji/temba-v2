import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GroupSportEnum,
  gamePlayers,
  gameTeamPlayers,
  gameTeams,
  games,
  levelOverrides,
  matchSets,
  matches,
  ratingEvents,
  ratings,
  user,
  venues,
} from "@repo/db/schema";

import { loadRatingsMe } from "#src/routers/ratings/me";
import { levelFromOvr, muFromOvr } from "@repo/domain/football-ovr";
import {
  INITIAL_PHI,
  INITIAL_SIGMA,
  displayedLevelFromMu,
  muFromBand,
  muFromLevel,
} from "@repo/domain/level";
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

async function insertPadelRating(database: TestDatabase, userId: string) {
  await database.insert(ratings).values({
    userId,
    sport: GroupSportEnum.PADEL,
    mu: muFromLevel(3.2),
    phi: INITIAL_PHI,
    sigma: INITIAL_SIGMA,
    levelBand: "C2",
  });
}

async function insertGameWithMatches(
  database: TestDatabase,
  createdBy: string,
  matchCount: number,
) {
  const [venue] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Lisbon",
      country: "PT",
    })
    .returning({ id: venues.id });
  if (!venue) {
    throw new Error("Failed to insert venue");
  }

  const [game] = await database
    .insert(games)
    .values({
      name: "Rated night",
      venueId: venue.id,
      createdBy,
    })
    .returning({ id: games.id });
  if (!game) {
    throw new Error("Failed to insert game");
  }

  const rows = await database
    .insert(matches)
    .values(Array.from({ length: matchCount }, () => ({ gameId: game.id })))
    .returning({ id: matches.id });
  if (rows.length !== matchCount) {
    throw new Error("Failed to insert matches");
  }
  return rows;
}

async function insertRatingEvent(
  database: TestDatabase,
  args: {
    userId: string;
    matchId: string;
    sport?: (typeof GroupSportEnum)[keyof typeof GroupSportEnum];
    createdAt?: Date;
    muBefore?: number;
    muAfter?: number;
    outcomeScore?: number;
  },
) {
  await database.insert(ratingEvents).values({
    userId: args.userId,
    sport: args.sport ?? GroupSportEnum.PADEL,
    matchId: args.matchId,
    outcomeScore: args.outcomeScore ?? 1,
    weight: 1,
    muBefore: args.muBefore ?? muFromLevel(3.2),
    phiBefore: INITIAL_PHI,
    sigmaBefore: INITIAL_SIGMA,
    muAfter: args.muAfter ?? muFromLevel(3.3),
    phiAfter: INITIAL_PHI,
    sigmaAfter: INITIAL_SIGMA,
    createdAt: args.createdAt,
  });
}

describe("loadRatingsMe ratedMatchCount", () => {
  it("is 0 when the User has no rating", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-none@example.com");
      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.rating).toBeNull();
      expect(result.levelValue).toBeNull();
      expect(result.ratedMatchCount).toBe(0);
    } finally {
      await close();
    }
  });

  it("is 0 when the User has a rating and no padel ratingEvents", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-zero@example.com");
      await insertPadelRating(db, viewer.id);
      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.rating).not.toBeNull();
      expect(result.levelValue).toBeCloseTo(3.2, 10);
      expect(result.ratedMatchCount).toBe(0);
      expect(result.history).toEqual([]);
    } finally {
      await close();
    }
  });

  it("counts N padel ratingEvents", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-three@example.com");
      await insertPadelRating(db, viewer.id);
      const matchRows = await insertGameWithMatches(db, viewer.id, 3);
      for (const [index, match] of matchRows.entries()) {
        await insertRatingEvent(db, {
          userId: viewer.id,
          matchId: match.id,
          createdAt: new Date(Date.UTC(2026, 1, 1 + index)),
        });
      }

      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.ratedMatchCount).toBe(3);
      expect(result.history).toHaveLength(4);
      expect(result.historyMatchCount).toBe(3);
    } finally {
      await close();
    }
  });

  it("names the outcome that moved each history point", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-steps@example.com");
      await insertPadelRating(db, viewer.id);
      const matchRows = await insertGameWithMatches(db, viewer.id, 3);
      const scores = [1, 0, 0.5];
      for (const [index, match] of matchRows.entries()) {
        await insertRatingEvent(db, {
          userId: viewer.id,
          matchId: match.id,
          createdAt: new Date(Date.UTC(2026, 1, 1 + index)),
          outcomeScore: scores[index],
        });
      }

      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.historySteps).toEqual(["won", "lost", "drawn"]);
    } finally {
      await close();
    }
  });

  it("counts every padel event when N is greater than the 15-event history cap", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-twenty@example.com");
      await insertPadelRating(db, viewer.id);
      const matchRows = await insertGameWithMatches(db, viewer.id, 21);
      const padelMatches = matchRows.slice(0, 20);
      const footballMatch = matchRows[20];
      if (!footballMatch) {
        throw new Error("Expected a spare match for a football event");
      }

      for (const [index, match] of padelMatches.entries()) {
        await insertRatingEvent(db, {
          userId: viewer.id,
          matchId: match.id,
          createdAt: new Date(Date.UTC(2026, 0, 1 + index)),
        });
      }
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: footballMatch.id,
        sport: GroupSportEnum.FOOTBALL,
      });

      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.ratedMatchCount).toBe(20);
      expect(result.history).toHaveLength(16);

      const leftover = await db.query.ratingEvents.findMany({
        where: eq(ratingEvents.userId, viewer.id),
      });
      expect(leftover).toHaveLength(21);
    } finally {
      await close();
    }
  });
});

describe("loadRatingsMe history with Level sets", () => {
  it("merges sets and Rated Matches in time order and ends at the hero Level", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-set@example.com");
      const setter = await insertUser(db, "ratings-me-setter@example.com");
      const [match] = await insertGameWithMatches(db, viewer.id, 1);
      if (!match) {
        throw new Error("Expected a match");
      }
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: match.id,
        createdAt: new Date(Date.UTC(2026, 1, 1)),
      });
      const setMu = muFromLevel(5);
      await db.insert(levelOverrides).values({
        userId: viewer.id,
        sport: GroupSportEnum.PADEL,
        setByUserId: setter.id,
        setByRole: "operator",
        hadRating: true,
        muBefore: muFromLevel(3.3),
        phiBefore: INITIAL_PHI,
        sigmaBefore: INITIAL_SIGMA,
        levelBandBefore: "C2",
        muAfter: setMu,
        phiAfter: 150,
        sigmaAfter: INITIAL_SIGMA,
        levelBandAfter: "B2",
        createdAt: new Date(Date.UTC(2026, 1, 2)),
      });
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.PADEL,
        mu: setMu,
        phi: 150,
        sigma: INITIAL_SIGMA,
        levelBand: "B2",
      });

      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.history).toEqual([
        displayedLevelFromMu(muFromLevel(3.2)),
        displayedLevelFromMu(muFromLevel(3.3)),
        displayedLevelFromMu(setMu),
      ]);
      expect(result.history.at(-1)).toBe(result.rating?.level);
      expect(result.historySteps).toEqual(["won", "set"]);
      expect(result.ratedMatchCount).toBe(1);
      expect(result.historyMatchCount).toBe(1);
    } finally {
      await close();
    }
  });
});

describe("loadRatingsMe by sport", () => {
  it("reads the football Rating only when football is asked for", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-football@example.com");
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromLevel(4.1),
        phi: INITIAL_PHI,
        sigma: INITIAL_SIGMA,
        levelBand: "C1",
      });

      const padel = await loadRatingsMe(db, { userId: viewer.id });
      expect(padel.rating).toBeNull();

      const football = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(football.rating?.levelBand).toBe("C1");
      expect(football.ratedMatchCount).toBe(0);
    } finally {
      await close();
    }
  });

  it("reads a football Level as OVR, with its band and the progress to the next", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-ovr@example.com");
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromOvr(74),
        phi: 150,
        sigma: INITIAL_SIGMA,
        levelBand: "C1",
      });

      const football = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(football.face).toBe("ovr");
      expect(football.ovr).toBe(74);
      expect(football.rating?.levelBand).toBe("C1");
      expect(football.nextBand).toBe("B3");
      expect(football.progressPercent).toBe(
        Math.round(((levelFromOvr(74) - 3.5) / 0.7) * 100),
      );

      const padel = await loadRatingsMe(db, { userId: viewer.id });
      expect(padel.face).toBe("level");
      expect(padel.ovr).toBeNull();
    } finally {
      await close();
    }
  });

  it("reads a self-placed Competitive as OVR 72", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-ovr-placed@example.com");
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromBand("C1"),
        phi: INITIAL_PHI,
        sigma: INITIAL_SIGMA,
        levelBand: "C1",
      });

      const football = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(football.ovr).toBe(72);
      expect(football.history).toEqual([]);
    } finally {
      await close();
    }
  });

  it("draws the football history in OVR", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-ovr-history@example.com");
      const setter = await insertUser(db, "ratings-me-ovr-setter@example.com");
      await db.insert(levelOverrides).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        setByUserId: setter.id,
        setByRole: "operator",
        hadRating: true,
        muBefore: muFromBand("C1"),
        phiBefore: INITIAL_PHI,
        sigmaBefore: INITIAL_SIGMA,
        levelBandBefore: "C1",
        muAfter: muFromOvr(74),
        phiAfter: 150,
        sigmaAfter: INITIAL_SIGMA,
        levelBandAfter: "C1",
      });
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromOvr(74),
        phi: 150,
        sigma: INITIAL_SIGMA,
        levelBand: "C1",
      });

      const football = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(football.history).toEqual(["72", "74"]);
      expect(football.history.at(-1)).toBe(String(football.ovr));
      expect(football.historyMatchCount).toBe(0);
    } finally {
      await close();
    }
  });
});

describe("loadRatingsMe changeOverLast", () => {
  it("is null without a counting Match", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-change-none@example.com");
      await insertPadelRating(db, viewer.id);
      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.changeOverLast).toBeNull();
    } finally {
      await close();
    }
  });

  it("sums the last eight padel Matches on the Level face, oldest point first", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(
        db,
        "ratings-me-change-padel@example.com",
      );
      await insertPadelRating(db, viewer.id);
      const matchRows = await insertGameWithMatches(db, viewer.id, 10);
      for (const [index, match] of matchRows.entries()) {
        await insertRatingEvent(db, {
          userId: viewer.id,
          matchId: match.id,
          createdAt: new Date(Date.UTC(2026, 1, 1 + index)),
          muBefore: muFromLevel(3 + index * 0.05),
          muAfter: muFromLevel(3 + (index + 1) * 0.05),
        });
      }

      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.changeOverLast?.matches).toBe(8);
      expect(result.changeOverLast?.delta).toBeCloseTo(0.4, 10);
      expect(result.changeOverLast?.points).toHaveLength(9);
      expect(result.changeOverLast?.points[0]).toBeCloseTo(3.1, 10);
      expect(result.changeOverLast?.points.at(-1)).toBeCloseTo(3.5, 10);
    } finally {
      await close();
    }
  });

  it("reads football in OVR points and leaves a Level override out", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-change-ovr@example.com");
      const setter = await insertUser(
        db,
        "ratings-me-change-setter@example.com",
      );
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromOvr(80),
        phi: 150,
        sigma: INITIAL_SIGMA,
        levelBand: "B3",
      });
      const [first, second] = await insertGameWithMatches(db, viewer.id, 2);
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: first!.id,
        sport: GroupSportEnum.FOOTBALL,
        createdAt: new Date(Date.UTC(2026, 1, 1)),
        muBefore: muFromOvr(72),
        muAfter: muFromOvr(73),
      });
      await db.insert(levelOverrides).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        setByUserId: setter.id,
        setByRole: "operator",
        hadRating: true,
        muBefore: muFromOvr(73),
        phiBefore: 150,
        sigmaBefore: INITIAL_SIGMA,
        levelBandBefore: "C1",
        muAfter: muFromOvr(78),
        phiAfter: 150,
        sigmaAfter: INITIAL_SIGMA,
        levelBandAfter: "B3",
        createdAt: new Date(Date.UTC(2026, 1, 2)),
      });
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: second!.id,
        sport: GroupSportEnum.FOOTBALL,
        createdAt: new Date(Date.UTC(2026, 1, 3)),
        muBefore: muFromOvr(78),
        muAfter: muFromOvr(80),
      });

      const football = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(football.changeOverLast?.matches).toBe(2);
      expect(football.changeOverLast?.delta).toBeCloseTo(3, 10);
      const padel = await loadRatingsMe(db, { userId: viewer.id });
      expect(padel.changeOverLast).toBeNull();
    } finally {
      await close();
    }
  });
});

async function seatSide(
  database: TestDatabase,
  gameId: string,
  sideIndex: number,
  userIds: string[],
) {
  const [team] = await database
    .insert(gameTeams)
    .values({ gameId, sideIndex })
    .returning({ id: gameTeams.id });
  if (!team) {
    throw new Error("Failed to insert game team");
  }
  for (const userId of userIds) {
    const [seat] = await database
      .insert(gamePlayers)
      .values({ gameId, userId })
      .returning({ id: gamePlayers.id });
    if (!seat) {
      throw new Error("Failed to insert game player");
    }
    await database
      .insert(gameTeamPlayers)
      .values({ gameTeamId: team.id, gamePlayerId: seat.id });
  }
  return team;
}

describe("loadRatingsMe lastMatch", () => {
  it("is null without a Rated Match", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-last-none@example.com");
      await insertPadelRating(db, viewer.id);
      const result = await loadRatingsMe(db, { userId: viewer.id });
      expect(result.lastMatch).toBeNull();
    } finally {
      await close();
    }
  });

  it("reads the newest football Match from the viewer's side, with the Level either side of it", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-last-ovr@example.com");
      const opponent = await insertUser(
        db,
        "ratings-me-last-opponent@example.com",
      );
      await db.insert(ratings).values({
        userId: viewer.id,
        sport: GroupSportEnum.FOOTBALL,
        mu: muFromOvr(68),
        phi: 150,
        sigma: INITIAL_SIGMA,
        levelBand: "C2",
      });
      const [older, newest] = await insertGameWithMatches(db, viewer.id, 2);
      const match = await db.query.matches.findFirst({
        where: eq(matches.id, newest!.id),
        columns: { gameId: true },
      });
      const theirs = await seatSide(db, match!.gameId, 1, [opponent.id]);
      const ours = await seatSide(db, match!.gameId, 2, [viewer.id]);
      await db
        .update(matches)
        .set({ slot1GameTeamId: theirs.id, slot2GameTeamId: ours.id })
        .where(eq(matches.id, newest!.id));
      await db.insert(matchSets).values({
        matchId: newest!.id,
        setNumber: 1,
        slot1GamesWon: 4,
        slot2GamesWon: 2,
      });
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: older!.id,
        sport: GroupSportEnum.FOOTBALL,
        createdAt: new Date(Date.UTC(2026, 1, 1)),
        muBefore: muFromOvr(67),
        muAfter: muFromOvr(69),
        outcomeScore: 1,
      });
      await insertRatingEvent(db, {
        userId: viewer.id,
        matchId: newest!.id,
        sport: GroupSportEnum.FOOTBALL,
        createdAt: new Date(Date.UTC(2026, 1, 2)),
        muBefore: muFromOvr(69),
        muAfter: muFromOvr(68),
        outcomeScore: 0,
      });

      const result = await loadRatingsMe(db, {
        userId: viewer.id,
        sport: "football",
      });
      expect(result.lastMatch).toMatchObject({
        outcome: "lost",
        sets: [{ own: 2, opponent: 4 }],
      });
      expect(result.lastMatch?.muBefore).toBeCloseTo(muFromOvr(69), 10);
      expect(result.lastMatch?.muAfter).toBeCloseTo(muFromOvr(68), 10);
    } finally {
      await close();
    }
  });
});

describe("loadRatingsMe Level ceiling", () => {
  async function insertRating(
    database: TestDatabase,
    userId: string,
    values: {
      sport?: GroupSportEnum;
      level: number;
      levelBand: (typeof ratings.$inferInsert)["levelBand"];
      ceilingBand?: (typeof ratings.$inferInsert)["ceilingBand"];
    },
  ) {
    await database.insert(ratings).values({
      userId,
      sport: values.sport ?? GroupSportEnum.PADEL,
      mu: muFromLevel(values.level),
      phi: 80,
      sigma: INITIAL_SIGMA,
      levelBand: values.levelBand,
      ceilingBand: values.ceilingBand ?? null,
    });
  }

  it("sends the default B- ceiling, and whether the Level has reached it", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const under = await insertUser(db, "ratings-me-under@example.com");
      await insertRating(db, under.id, { level: 4.5, levelBand: "B3" });
      const at = await insertUser(db, "ratings-me-at@example.com");
      await insertRating(db, at.id, { level: 4.8, levelBand: "B3" });

      expect(
        (await loadRatingsMe(db, { userId: under.id })).rating,
      ).toMatchObject({ ceilingBand: "B3", atCeiling: false });
      expect((await loadRatingsMe(db, { userId: at.id })).rating).toMatchObject(
        { ceilingBand: "B3", atCeiling: true },
      );
    } finally {
      await close();
    }
  });

  it("sends a placed Rating's own ceiling", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const placed = await insertUser(db, "ratings-me-placed@example.com");
      await insertRating(db, placed.id, {
        level: 4.8,
        levelBand: "B3",
        ceilingBand: "B2",
      });

      expect(
        (await loadRatingsMe(db, { userId: placed.id })).rating,
      ).toMatchObject({ ceilingBand: "B2", atCeiling: false });
    } finally {
      await close();
    }
  });

  it("sends no ceiling on football", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "ratings-me-ceiling-fb@example.com");
      await insertRating(db, viewer.id, {
        sport: GroupSportEnum.FOOTBALL,
        level: 5.2,
        levelBand: "B2",
      });

      expect(
        (await loadRatingsMe(db, { userId: viewer.id, sport: "football" }))
          .rating,
      ).toMatchObject({ ceilingBand: null, atCeiling: false });
    } finally {
      await close();
    }
  });
});
