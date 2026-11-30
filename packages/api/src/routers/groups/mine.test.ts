import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GameFormatEnum,
  GamePositionEnum,
  GameRegistrationModeEnum,
  MatchStatusEnum,
  gamePlayers,
  gameTeamPlayers,
  gameTeams,
  games,
  groupMembers,
  groups,
  matchSets,
  matches,
  user,
  venues,
} from "@repo/db/schema";

import { groupById } from "#src/routers/groups/byId";
import { mine } from "#src/routers/groups/mine";
import { loadHome } from "#src/routers/users/home";
import { nextMatchSetNumber } from "#src/games/next-match-set-number";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

const NOW = new Date("2026-09-15T12:00:00.000Z");
const PAST_START = new Date("2026-09-01T18:00:00.000Z");
const PAST_END = new Date("2026-09-01T20:00:00.000Z");
const NEXT_START = new Date("2026-09-17T18:00:00.000Z");
const NEXT_END = new Date("2026-09-17T20:00:00.000Z");
const LATER_START = new Date("2026-09-24T18:00:00.000Z");
const LATER_END = new Date("2026-09-24T20:00:00.000Z");

async function insertUser(database: TestDatabase, email: string) {
  const [row] = await database
    .insert(user)
    .values({ name: email.split("@")[0] ?? "User", email })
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

async function insertGroup(
  database: TestDatabase,
  args: {
    name: string;
    createdBy: string;
    members?: { userId: string }[];
  },
) {
  const [row] = await database
    .insert(groups)
    .values({ name: args.name, createdBy: args.createdBy })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  for (const member of args.members ?? []) {
    await database.insert(groupMembers).values({
      groupId: row.id,
      userId: member.userId,
    });
  }
  return row;
}

async function insertGame(
  database: TestDatabase,
  args: {
    createdBy: string;
    venueId: string;
    groupId: string;
    windowStart: Date;
    windowEnd: Date;
    rated?: boolean;
  },
) {
  const [game] = await database
    .insert(games)
    .values({
      name: "Session",
      format: GameFormatEnum.FRIENDLY_GAME,
      registrationMode: GameRegistrationModeEnum.INDIVIDUAL,
      venueId: args.venueId,
      createdBy: args.createdBy,
      groupId: args.groupId,
      isPublic: false,
      playersAllowed: 4,
      teamsAllowed: 2,
      windowStart: args.windowStart,
      windowEnd: args.windowEnd,
      rated: args.rated,
    })
    .returning({ id: games.id });
  if (!game) {
    throw new Error("Failed to insert game");
  }
  const [match] = await database
    .insert(matches)
    .values({ gameId: game.id, startTime: args.windowStart })
    .returning({ id: matches.id });
  if (!match) {
    throw new Error("Failed to insert match");
  }
  return { gameId: game.id, matchId: match.id };
}

/** Seats one player per slot on the Match and scores it. */
async function seatAndScore(
  database: TestDatabase,
  args: {
    gameId: string;
    matchId: string;
    slot1UserId: string;
    slot2UserId: string;
    sets: { slot1GamesWon: number | null; slot2GamesWon: number | null }[];
    status?: (typeof MatchStatusEnum)[keyof typeof MatchStatusEnum];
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

  async function occupy(gameTeamId: string, userId: string) {
    const [player] = await database
      .insert(gamePlayers)
      .values({ gameId: args.gameId, userId })
      .returning({ id: gamePlayers.id });
    if (!player) {
      throw new Error("Failed to insert game player");
    }
    await database.insert(gameTeamPlayers).values({
      gameTeamId,
      gamePlayerId: player.id,
      position: GamePositionEnum.LEFT,
    });
  }

  await occupy(slot1Team.id, args.slot1UserId);
  await occupy(slot2Team.id, args.slot2UserId);

  await database
    .update(matches)
    .set({
      slot1GameTeamId: slot1Team.id,
      slot2GameTeamId: slot2Team.id,
      status: args.status ?? MatchStatusEnum.COMPLETED,
    })
    .where(eq(matches.id, args.matchId));

  for (const set of args.sets) {
    await database.insert(matchSets).values({
      matchId: args.matchId,
      setNumber: await nextMatchSetNumber(database, args.matchId),
      slot1GamesWon: set.slot1GamesWon,
      slot2GamesWon: set.slot2GamesWon,
    });
  }
}

describe("groups.mine list facts", () => {
  it("returns member count, the viewer's rank, the soonest upcoming Game, and the viewer's form", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-viewer@example.com");
      const leader = await insertUser(db, "mine-leader@example.com");
      const rival = await insertUser(db, "mine-rival@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, {
        name: "Tuesday Crew",
        createdBy: viewer.id,
        members: [
          { userId: viewer.id },
          { userId: leader.id },
          { userId: rival.id },
        ],
      });

      const won = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: PAST_START,
        windowEnd: PAST_END,
      });
      await seatAndScore(db, {
        gameId: won.gameId,
        matchId: won.matchId,
        slot1UserId: viewer.id,
        slot2UserId: rival.id,
        sets: [{ slot1GamesWon: 6, slot2GamesWon: 2 }],
      });

      const lost = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: new Date(PAST_START.getTime() + 60 * 60 * 1000),
        windowEnd: new Date(PAST_END.getTime() + 60 * 60 * 1000),
      });
      await seatAndScore(db, {
        gameId: lost.gameId,
        matchId: lost.matchId,
        slot1UserId: rival.id,
        slot2UserId: viewer.id,
        sets: [{ slot1GamesWon: 6, slot2GamesWon: 1 }],
      });

      // Three more results: the leader beats everyone, so the viewer and the
      // rival tie on points and the viewer's better difference ranks second.
      const extra = [
        [leader.id, viewer.id],
        [leader.id, rival.id],
        [leader.id, rival.id],
      ] as const;
      for (const [index, [winnerId, loserId]] of extra.entries()) {
        const game = await insertGame(db, {
          createdBy: viewer.id,
          venueId: venue.id,
          groupId: group.id,
          windowStart: new Date(
            PAST_START.getTime() + (index + 2) * 60 * 60 * 1000,
          ),
          windowEnd: new Date(
            PAST_END.getTime() + (index + 2) * 60 * 60 * 1000,
          ),
        });
        await seatAndScore(db, {
          gameId: game.gameId,
          matchId: game.matchId,
          slot1UserId: winnerId,
          slot2UserId: loserId,
          sets: [{ slot1GamesWon: 6, slot2GamesWon: 4 }],
        });
      }

      // Two upcoming Games: the row reads the soonest one.
      await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: LATER_START,
        windowEnd: LATER_END,
      });
      await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: NEXT_START,
        windowEnd: NEXT_END,
      });

      const rows = await mine(db, { userId: viewer.id, now: NOW });

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: group.id,
        name: "Tuesday Crew",
        memberCount: 3,
        standingPosition: 2,
      });
      expect(rows[0]?.nextGameStartTime).toEqual(NEXT_START);
      // Fewer than five results render fewer marks; no padding.
      expect(rows[0]?.formMarks).toEqual(["won", "lost", "lost"]);
    } finally {
      await close();
    }
  });

  it("omits the rank and the next Game when the viewer has no results and the Group has none scheduled", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-newcomer@example.com");
      const other = await insertUser(db, "mine-other@example.com");
      const group = await insertGroup(db, {
        name: "Office League",
        createdBy: other.id,
        members: [{ userId: other.id }, { userId: viewer.id }],
      });

      const rows = await mine(db, { userId: viewer.id, now: NOW });

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: group.id,
        memberCount: 2,
        standingPosition: null,
        nextGameStartTime: null,
      });
      expect(rows[0]?.formMarks).toEqual([]);
    } finally {
      await close();
    }
  });

  it("keeps a Match with no clock time out of form until its Game's window has ended", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-drawn-viewer@example.com");
      const rival = await insertUser(db, "mine-drawn-rival@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, {
        name: "Drawn Ahead",
        createdBy: rival.id,
        members: [{ userId: rival.id }, { userId: viewer.id }],
      });
      const drawn = await insertGame(db, {
        createdBy: rival.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: NEXT_START,
        windowEnd: NEXT_END,
      });
      await seatAndScore(db, {
        ...drawn,
        slot1UserId: viewer.id,
        slot2UserId: rival.id,
        sets: [],
        status: MatchStatusEnum.PENDING,
      });
      // Posted before today, as a Social's draw is, with no start time.
      await db
        .update(matches)
        .set({
          startTime: null,
          createdAt: new Date(NOW.getTime() - 24 * 60 * 60 * 1000),
        })
        .where(eq(matches.id, drawn.matchId));

      const before = await mine(db, { userId: viewer.id, now: NOW });
      expect(before[0]?.formMarks).toEqual([]);

      const after = await mine(db, {
        userId: viewer.id,
        now: new Date(NEXT_END.getTime() + 60 * 1000),
      });
      expect(after[0]?.formMarks).toEqual(["not-played"]);
    } finally {
      await close();
    }
  });

  it("ranks the viewer in a Group that is not Verified from its Unrated Games", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-unrated-viewer@example.com");
      const rival = await insertUser(db, "mine-unrated-rival@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, {
        name: "Thursday Friends",
        createdBy: rival.id,
        members: [{ userId: rival.id }, { userId: viewer.id }],
      });
      for (const index of [0, 1, 2]) {
        const unrated = await insertGame(db, {
          createdBy: rival.id,
          venueId: venue.id,
          groupId: group.id,
          windowStart: new Date(PAST_START.getTime() + index * 60 * 60 * 1000),
          windowEnd: new Date(PAST_END.getTime() + index * 60 * 60 * 1000),
          rated: false,
        });
        await seatAndScore(db, {
          gameId: unrated.gameId,
          matchId: unrated.matchId,
          slot1UserId: viewer.id,
          slot2UserId: rival.id,
          sets: [{ slot1GamesWon: 6, slot2GamesWon: 3 }],
        });
      }

      const rows = await mine(db, { userId: viewer.id, now: NOW });

      expect(rows[0]).toMatchObject({ id: group.id, standingPosition: 1 });
    } finally {
      await close();
    }
  });

  it("reads a constant number of queries however many Groups the viewer is in", async () => {
    const { db, client, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-counter@example.com");
      const rival = await insertUser(db, "mine-counter-rival@example.com");
      const venue = await insertVenue(db);

      async function groupWithGame(name: string) {
        const group = await insertGroup(db, {
          name,
          createdBy: viewer.id,
          members: [{ userId: viewer.id }],
        });
        const played = await insertGame(db, {
          createdBy: viewer.id,
          venueId: venue.id,
          groupId: group.id,
          windowStart: PAST_START,
          windowEnd: PAST_END,
        });
        await seatAndScore(db, {
          gameId: played.gameId,
          matchId: played.matchId,
          slot1UserId: viewer.id,
          slot2UserId: rival.id,
          sets: [{ slot1GamesWon: 6, slot2GamesWon: 1 }],
        });
        await insertGame(db, {
          createdBy: viewer.id,
          venueId: venue.id,
          groupId: group.id,
          windowStart: NEXT_START,
          windowEnd: NEXT_END,
        });
        return group;
      }

      const original = client.query.bind(client);
      let queryCount = 0;
      // Drizzle's pglite driver runs every statement through `client.query`.
      client.query = ((...callArgs: Parameters<typeof original>) => {
        queryCount += 1;
        return original(...callArgs);
      }) as typeof client.query;

      await groupWithGame("One");
      queryCount = 0;
      const oneGroup = await mine(db, { userId: viewer.id, now: NOW });
      const oneGroupQueries = queryCount;

      await groupWithGame("Two");
      await groupWithGame("Three");
      queryCount = 0;
      const threeGroups = await mine(db, { userId: viewer.id, now: NOW });
      const threeGroupQueries = queryCount;

      expect(oneGroup).toHaveLength(1);
      expect(threeGroups).toHaveLength(3);
      expect(oneGroupQueries).toBe(5);
      expect(threeGroupQueries).toBe(oneGroupQueries);
    } finally {
      await close();
    }
  });

  it("returns a stored imageUrl when the column is set, and null otherwise", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "mine-image@example.com");
      const pictured = await insertGroup(db, {
        name: "Pictured",
        createdBy: viewer.id,
        members: [{ userId: viewer.id }],
      });
      const plain = await insertGroup(db, {
        name: "Plain",
        createdBy: viewer.id,
        members: [{ userId: viewer.id }],
      });
      await db
        .update(groups)
        .set({
          imageUrl: "/api/media/group-images/mine/image?v=1",
        })
        .where(eq(groups.id, pictured.id));

      const rows = await mine(db, { userId: viewer.id, now: NOW });
      const byId = new Map(rows.map((row) => [row.id, row]));
      expect(byId.get(pictured.id)?.imageUrl).toBe(
        "/api/media/group-images/mine/image?v=1",
      );
      expect(byId.get(plain.id)?.imageUrl).toBeNull();
    } finally {
      await close();
    }
  });
});

describe("Standing agrees across Group home, the Groups list and Home", () => {
  it("ranks the winner first on all three, ignores a Match awaiting confirmation, and reverts with no write when the score is removed", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const abe = await insertUser(db, "abe@example.com");
      const zed = await insertUser(db, "zed@example.com");
      const venue = await insertVenue(db);
      const group = await insertGroup(db, {
        name: "Pair",
        createdBy: abe.id,
        members: [{ userId: abe.id }, { userId: zed.id }],
      });

      async function positions() {
        const result = [];
        for (const viewer of [abe, zed]) {
          const [listRow] = await mine(db, { userId: viewer.id, now: NOW });
          const detail = await groupById(db, {
            groupId: group.id,
            userId: viewer.id,
            now: NOW,
          });
          const home = await loadHome(db, { userId: viewer.id });
          result.push({
            list: listRow?.standingPosition ?? null,
            groupHome: detail.membership?.standingPosition ?? null,
            leaderboard:
              detail.standing.leaderboard.find(
                (entry) => entry.userId === viewer.id,
              )?.position ?? null,
            home: home.standing[0]?.position ?? null,
          });
        }
        return result;
      }

      const before = await positions();
      // Nobody holds a rank before a result, Home included.
      expect(before[0]).toMatchObject({
        list: null,
        groupHome: null,
        leaderboard: null,
        home: null,
      });

      // One result each way, so the next one decides the order.
      const warmups = [
        [zed.id, abe.id],
        [abe.id, zed.id],
      ] as const;
      for (const [index, [winnerId, loserId]] of warmups.entries()) {
        const warmup = await insertGame(db, {
          createdBy: abe.id,
          venueId: venue.id,
          groupId: group.id,
          windowStart: new Date(
            PAST_START.getTime() - (index + 1) * 60 * 60 * 1000,
          ),
          windowEnd: new Date(
            PAST_END.getTime() - (index + 1) * 60 * 60 * 1000,
          ),
        });
        await seatAndScore(db, {
          gameId: warmup.gameId,
          matchId: warmup.matchId,
          slot1UserId: winnerId,
          slot2UserId: loserId,
          sets: [{ slot1GamesWon: 6, slot2GamesWon: 4 }],
        });
      }

      // One result each ranks both; equal records fall through to the name.
      const warmedUp = await positions();
      expect(warmedUp[0]).toEqual({
        list: 1,
        groupHome: 1,
        leaderboard: 1,
        home: 1,
      });
      expect(warmedUp[1]).toEqual({
        list: 2,
        groupHome: 2,
        leaderboard: 2,
        home: 2,
      });

      const played = await insertGame(db, {
        createdBy: abe.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: PAST_START,
        windowEnd: PAST_END,
      });
      await seatAndScore(db, {
        gameId: played.gameId,
        matchId: played.matchId,
        slot1UserId: abe.id,
        slot2UserId: zed.id,
        sets: [{ slot1GamesWon: 2, slot2GamesWon: 6 }],
      });

      const scored = await positions();
      expect(scored[0]).toEqual({
        list: 2,
        groupHome: 2,
        leaderboard: 2,
        home: 2,
      });
      expect(scored[1]).toEqual({
        list: 1,
        groupHome: 1,
        leaderboard: 1,
        home: 1,
      });

      const awaiting = await insertGame(db, {
        createdBy: abe.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: new Date(PAST_START.getTime() + 60 * 60 * 1000),
        windowEnd: new Date(PAST_END.getTime() + 60 * 60 * 1000),
      });
      await seatAndScore(db, {
        gameId: awaiting.gameId,
        matchId: awaiting.matchId,
        slot1UserId: abe.id,
        slot2UserId: zed.id,
        sets: [
          { slot1GamesWon: 6, slot2GamesWon: 0 },
          { slot1GamesWon: 6, slot2GamesWon: 0 },
        ],
        status: MatchStatusEnum.PENDING,
      });
      expect(await positions()).toEqual(scored);

      const cancelled = await insertGame(db, {
        createdBy: abe.id,
        venueId: venue.id,
        groupId: group.id,
        windowStart: new Date(PAST_START.getTime() + 2 * 60 * 60 * 1000),
        windowEnd: new Date(PAST_END.getTime() + 2 * 60 * 60 * 1000),
      });
      await seatAndScore(db, {
        gameId: cancelled.gameId,
        matchId: cancelled.matchId,
        slot1UserId: abe.id,
        slot2UserId: zed.id,
        sets: [
          { slot1GamesWon: 6, slot2GamesWon: 0 },
          { slot1GamesWon: 6, slot2GamesWon: 0 },
        ],
      });
      await db
        .update(games)
        .set({ cancelledAt: NOW })
        .where(eq(games.id, cancelled.gameId));
      expect(await positions()).toEqual(scored);

      await db.delete(matchSets).where(eq(matchSets.matchId, played.matchId));
      await db
        .update(matches)
        .set({ status: MatchStatusEnum.PENDING })
        .where(eq(matches.id, played.matchId));
      expect(await positions()).toEqual(warmedUp);
    } finally {
      await close();
    }
  });
});
