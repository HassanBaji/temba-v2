import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GameFormatEnum,
  GameRegistrationModeEnum,
  GameSportEnum,
  GroupMemberRoleEnum,
  GroupSportEnum,
  MatchStatusEnum,
  gamePlayers,
  gameTeamPlayers,
  gameTeams,
  gameWaitlist,
  games,
  groupMembers,
  groupTierPoints,
  groups,
  matchSets,
  matches,
  ratingEvents,
  ratings,
  teamMembers,
  teams,
  user,
  venueVerifiers,
  venues,
} from "@repo/db/schema";

import {
  loadPlayerProfile,
  mayViewPlayer,
  sportRating,
} from "#src/routers/users/playerProfile";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { muFromLevel } from "@repo/domain/level";

const T1 = new Date("2026-01-10T12:00:00.000Z");
const NOW = new Date("2026-03-01T12:00:00.000Z");

const WIN = [{ slot1GamesWon: 6, slot2GamesWon: 4 }];
const LOSS = [{ slot1GamesWon: 4, slot2GamesWon: 6 }];
const DRAW = [
  { slot1GamesWon: 6, slot2GamesWon: 4 },
  { slot1GamesWon: 4, slot2GamesWon: 6 },
];

type Sets = { slot1GamesWon: number | null; slot2GamesWon: number | null }[];

function at(day: number) {
  return new Date(Date.UTC(2026, 0, day, 18));
}

async function withDb(run: (database: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

async function insertUser(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(user)
    .values({ name, email: `${crypto.randomUUID()}@example.com` })
    .returning();
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertVenue(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(venues)
    .values({ name, city: "Manama", country: "BH" })
    .returning();
  if (!row) {
    throw new Error("Failed to insert venue");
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
      name: "Tuesday Crew",
      createdBy: args.createdBy,
      venueId: args.venueId ?? null,
    })
    .returning();
  if (!row) {
    throw new Error("Failed to insert group");
  }
  return row;
}

async function joinGroup(
  database: TestDatabase,
  groupId: string,
  userIds: string[],
) {
  for (const userId of userIds) {
    await database.insert(groupMembers).values({ groupId, userId });
  }
}

async function insertGame(
  database: TestDatabase,
  args: {
    createdBy: string;
    venueId: string;
    format?: GameFormatEnum;
    sport?: GameSportEnum;
    isPublic?: boolean;
    cancelledAt?: Date | null;
  },
) {
  const [row] = await database
    .insert(games)
    .values({
      name: "Evening padel",
      format: args.format ?? GameFormatEnum.FRIENDLY_GAME,
      registrationMode: GameRegistrationModeEnum.INDIVIDUAL,
      venueId: args.venueId,
      createdBy: args.createdBy,
      isPublic: args.isPublic ?? false,
      sport: args.sport ?? GameSportEnum.PADEL,
      sideSize: args.sport === GameSportEnum.Football ? 5 : null,
      playersAllowed: 4,
      teamsAllowed: 2,
      windowStart: T1,
      windowEnd: T1,
      cancelledAt: args.cancelledAt ?? null,
    })
    .returning();
  if (!row) {
    throw new Error("Failed to insert game");
  }
  return row;
}

async function seat(database: TestDatabase, gameId: string, userId: string) {
  const [row] = await database
    .insert(gamePlayers)
    .values({ gameId, userId })
    .returning({ id: gamePlayers.id });
  if (!row) {
    throw new Error("Failed to insert game player");
  }
  return row;
}

async function gameTeam(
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
  const seatedFrom = Date.now();
  for (const [index, userId] of userIds.entries()) {
    const existing = await database.query.gamePlayers.findFirst({
      where: and(
        eq(gamePlayers.gameId, gameId),
        eq(gamePlayers.userId, userId),
      ),
    });
    const player = existing ?? (await seat(database, gameId, userId));
    await database.insert(gameTeamPlayers).values({
      gameTeamId: team.id,
      gamePlayerId: player.id,
      createdAt: new Date(seatedFrom + index),
    });
  }
  return team;
}

async function playMatch(
  database: TestDatabase,
  args: {
    gameId: string;
    slot1: string[];
    slot2: string[];
    sets: Sets;
    startTime: Date;
    status?: MatchStatusEnum;
  },
) {
  const slot1 = await gameTeam(database, args.gameId, 1, args.slot1);
  const slot2 = await gameTeam(database, args.gameId, 2, args.slot2);
  const [match] = await database
    .insert(matches)
    .values({
      gameId: args.gameId,
      startTime: args.startTime,
      slot1GameTeamId: slot1.id,
      slot2GameTeamId: slot2.id,
      status: args.status ?? MatchStatusEnum.COMPLETED,
    })
    .returning();
  if (!match) {
    throw new Error("Failed to insert match");
  }
  let setNumber = 1;
  for (const set of args.sets) {
    await database
      .insert(matchSets)
      .values({ matchId: match.id, setNumber, ...set });
    setNumber += 1;
  }
  return match;
}

async function seedFour(database: TestDatabase) {
  const player = await insertUser(database, "Elin Nilsson");
  const partner = await insertUser(database, "Jonas Berg");
  const left = await insertUser(database, "Sofia Lind");
  const right = await insertUser(database, "Adam Ross");
  const venue = await insertVenue(database, "Padelhuset");
  return { player, partner, left, right, venue };
}

async function friendlyMatch(
  database: TestDatabase,
  people: Awaited<ReturnType<typeof seedFour>>,
  args: {
    sets: Sets;
    startTime: Date;
    venueId?: string;
    format?: GameFormatEnum;
    sport?: GameSportEnum;
    cancelledAt?: Date | null;
    status?: MatchStatusEnum;
  },
) {
  const game = await insertGame(database, {
    createdBy: people.player.id,
    venueId: args.venueId ?? people.venue.id,
    format: args.format,
    sport: args.sport,
    cancelledAt: args.cancelledAt,
  });
  await playMatch(database, {
    gameId: game.id,
    slot1: [people.player.id, people.partner.id],
    slot2: [people.left.id, people.right.id],
    sets: args.sets,
    startTime: args.startTime,
    status: args.status,
  });
  return game;
}

async function recordPosition(
  database: TestDatabase,
  gameId: string,
  userId: string,
  position: "left" | "right" | null,
) {
  const seated = await database.query.gamePlayers.findFirst({
    where: and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)),
  });
  if (!seated) {
    throw new Error("Player is not seated");
  }
  await database
    .update(gameTeamPlayers)
    .set({ position })
    .where(eq(gameTeamPlayers.gamePlayerId, seated.id));
}

describe("mayViewPlayer", () => {
  it("lets a User see their own profile", async () => {
    await withDb(async (db) => {
      const me = await insertUser(db, "Solo Player");
      expect(
        await mayViewPlayer(db, { viewerId: me.id, playerId: me.id }),
      ).toBe(true);
    });
  });

  it("allows a viewer who shares a Group", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const group = await insertGroup(db, { createdBy: viewer.id });
      await joinGroup(db, group.id, [viewer.id, player.id]);
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(true);
    });
  });

  it("allows a shared Club Group whose linked Venue is Soft-archived", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const venue = await insertVenue(db, "Club");
      await db
        .update(venues)
        .set({ archivedAt: T1 })
        .where(eq(venues.id, venue.id));
      const group = await insertGroup(db, {
        createdBy: viewer.id,
        venueId: venue.id,
      });
      await joinGroup(db, group.id, [viewer.id, player.id]);
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(true);
    });
  });

  it("allows a viewer who shares a Game, including a cancelled one", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const current = await insertUser(db, "Current");
      const cancelled = await insertUser(db, "Cancelled");
      const venue = await insertVenue(db, "Court One");
      const live = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
      });
      const dead = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        cancelledAt: T1,
      });
      await seat(db, live.id, viewer.id);
      await seat(db, live.id, current.id);
      await seat(db, dead.id, viewer.id);
      await seat(db, dead.id, cancelled.id);
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: current.id }),
      ).toBe(true);
      expect(
        await mayViewPlayer(db, {
          viewerId: viewer.id,
          playerId: cancelled.id,
        }),
      ).toBe(true);
    });
  });

  it("refuses a viewer who shares only a Team", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const [team] = await db
        .insert(teams)
        .values({ name: "Pair", createdBy: viewer.id })
        .returning();
      await db.insert(teamMembers).values([
        { teamId: team!.id, userId: viewer.id },
        { teamId: team!.id, userId: player.id },
      ]);
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(false);
    });
  });

  it("refuses a viewer who is only waitlisted on the Player's Game", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const venue = await insertVenue(db, "Court One");
      const game = await insertGame(db, {
        createdBy: player.id,
        venueId: venue.id,
      });
      await seat(db, game.id, player.id);
      await db
        .insert(gameWaitlist)
        .values({ gameId: game.id, userId: viewer.id });
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(false);
    });
  });

  it("refuses once the Player left the only shared Group", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const group = await insertGroup(db, { createdBy: viewer.id });
      await joinGroup(db, group.id, [viewer.id, player.id]);
      await db
        .delete(groupMembers)
        .where(
          and(
            eq(groupMembers.groupId, group.id),
            eq(groupMembers.userId, player.id),
          ),
        );
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(false);
    });
  });

  it("refuses once the Player was kicked from the only shared Game", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const venue = await insertVenue(db, "Court One");
      const game = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
      });
      await seat(db, game.id, viewer.id);
      const kicked = await seat(db, game.id, player.id);
      await db.delete(gamePlayers).where(eq(gamePlayers.id, kicked.id));
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(false);
    });
  });

  it("refuses an unknown User", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      expect(
        await mayViewPlayer(db, {
          viewerId: viewer.id,
          playerId: crypto.randomUUID(),
        }),
      ).toBe(false);
    });
  });

  it("refuses a non-member viewing a public Game they have not joined", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const player = await insertUser(db, "Player");
      const venue = await insertVenue(db, "Court One");
      const game = await insertGame(db, {
        createdBy: player.id,
        venueId: venue.id,
        isPublic: true,
      });
      await seat(db, game.id, player.id);
      expect(
        await mayViewPlayer(db, { viewerId: viewer.id, playerId: player.id }),
      ).toBe(false);
    });
  });
});

describe("mayViewPlayer for a Verifier", () => {
  async function verifierAt(database: TestDatabase, venueId: string) {
    const verifier = await insertUser(database, "Sara Verifier");
    await database
      .insert(venueVerifiers)
      .values({ venueId, userId: verifier.id, kind: "referee" });
    return verifier;
  }

  it("opens a player who played a completed Match at the Verifier's Venue", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      const verifier = await verifierAt(db, people.venue.id);
      expect(
        await mayViewPlayer(db, {
          viewerId: verifier.id,
          playerId: people.player.id,
        }),
      ).toBe(true);
      const profile = await loadPlayerProfile(db, {
        viewerId: verifier.id,
        playerId: people.player.id,
        now: NOW,
      });
      expect(profile.viewerMayCalibrate).toBe(true);
    });
  });

  it("opens a member of one of the Venue's Club Groups", async () => {
    await withDb(async (db) => {
      const venue = await insertVenue(db, "Club Court");
      const member = await insertUser(db, "Club Member");
      const group = await insertGroup(db, {
        createdBy: member.id,
        venueId: venue.id,
      });
      await joinGroup(db, group.id, [member.id]);
      const verifier = await verifierAt(db, venue.id);
      expect(
        await mayViewPlayer(db, { viewerId: verifier.id, playerId: member.id }),
      ).toBe(true);
    });
  });

  it("refuses a player whose Matches were all at another Venue", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      const elsewhere = await insertVenue(db, "Elsewhere");
      const verifier = await verifierAt(db, elsewhere.id);
      expect(
        await mayViewPlayer(db, {
          viewerId: verifier.id,
          playerId: people.player.id,
        }),
      ).toBe(false);
      await expect(
        loadPlayerProfile(db, {
          viewerId: verifier.id,
          playerId: people.player.id,
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  it("refuses a player whose only Match at the Venue was in a cancelled Game", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(1),
        cancelledAt: at(2),
      });
      const verifier = await verifierAt(db, people.venue.id);
      expect(
        await mayViewPlayer(db, {
          viewerId: verifier.id,
          playerId: people.player.id,
        }),
      ).toBe(false);
    });
  });
});

describe("loadPlayerProfile", () => {
  it("throws NOT_FOUND for an unknown and for an unshared User alike", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Viewer");
      const stranger = await insertUser(db, "Stranger");
      for (const playerId of [stranger.id, crypto.randomUUID()]) {
        await expect(
          loadPlayerProfile(db, { viewerId: viewer.id, playerId }),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
      }
    });
  });

  it("returns the header, no Rating and zero Overall for a new User", async () => {
    await withDb(async (db) => {
      const viewer = await insertUser(db, "Elin Nilsson");
      const result = await loadPlayerProfile(db, {
        viewerId: viewer.id,
        playerId: viewer.id,
        now: NOW,
      });
      expect(result).toEqual({
        player: {
          id: viewer.id,
          name: "Elin Nilsson",
          image: null,
          isViewer: true,
        },
        historyHidden: false,
        sports: ["padel"],
        venue: null,
        rating: null,
        overall: {
          played: 0,
          won: 0,
          lost: 0,
          drawn: 0,
          setsWon: 0,
          setsPlayed: 0,
        },
        streaks: { current: 0, best: 0, bestReachedAt: null },
        position: {
          declared: null,
          recordedCount: 0,
          leftCount: 0,
          rightCount: 0,
        },
        trend: null,
        lastMatches: [],
        partners: [],
        withViewer: null,
        viewerMayCalibrate: false,
        sharedGroupTiers: [],
      });
    });
  });

  it("reads the current and best Win streak, giving a tie to the more recent one", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const oldestFirst = [WIN, WIN, LOSS, WIN, WIN, DRAW, WIN];
      for (const [index, sets] of oldestFirst.entries()) {
        await friendlyMatch(db, people, { sets, startTime: at(index + 1) });
      }
      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });
      expect(result.streaks).toEqual({
        current: 1,
        best: 2,
        bestReachedAt: at(5),
      });
    });
  });

  it("has no current streak when the newest Match is lost", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      for (const [index, sets] of [WIN, WIN, WIN, LOSS].entries()) {
        await friendlyMatch(db, people, { sets, startTime: at(index + 1) });
      }
      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });
      expect(result.streaks).toEqual({
        current: 0,
        best: 3,
        bestReachedAt: at(3),
      });
    });
  });

  it("counts the played side over Matches with a recorded Position only", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await db
        .update(user)
        .set({ preferredPosition: "left" })
        .where(eq(user.id, people.player.id));
      const positions = ["left", "left", "right", null] as const;
      for (const [index, position] of positions.entries()) {
        const game = await friendlyMatch(db, people, {
          sets: WIN,
          startTime: at(index + 1),
        });
        await recordPosition(db, game.id, people.player.id, position);
      }
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(9),
        sport: GameSportEnum.Football,
      });
      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });
      expect(result.position).toEqual({
        declared: "left",
        recordedCount: 3,
        leftCount: 2,
        rightCount: 1,
      });
    });
  });

  it("counts every padel format and leaves out cancelled Games, Walkovers and football", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(2),
        format: GameFormatEnum.AMERICANO,
      });
      await friendlyMatch(db, people, {
        sets: LOSS,
        startTime: at(3),
        format: GameFormatEnum.FRIENDLY_TOURNAMENT,
      });
      await friendlyMatch(db, people, { sets: DRAW, startTime: at(4) });
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(5),
        cancelledAt: T1,
      });
      await friendlyMatch(db, people, {
        sets: [],
        startTime: at(6),
        status: MatchStatusEnum.CANCELLED,
      });
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(7),
        sport: GameSportEnum.Football,
      });

      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });
      expect(result.player.isViewer).toBe(false);
      expect(result.overall).toEqual({
        played: 4,
        won: 2,
        lost: 1,
        drawn: 1,
        setsWon: 3,
        setsPlayed: 5,
      });
    });
  });

  it("counts Sets from the Player's side and a drawn Set as played", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, {
        startTime: at(1),
        sets: [
          { slot1GamesWon: 6, slot2GamesWon: 6 },
          { slot1GamesWon: 3, slot2GamesWon: 6 },
          { slot1GamesWon: null, slot2GamesWon: null },
        ],
      });
      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.left.id,
      });
      expect(result.overall).toEqual({
        played: 1,
        won: 1,
        lost: 0,
        drawn: 0,
        setsWon: 1,
        setsPlayed: 2,
      });
    });
  });

  it("names the most-played Venue of the ten newest Matches", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const other = await insertVenue(db, "Rafa Club");
      for (const day of [1, 2, 3]) {
        await friendlyMatch(db, people, {
          sets: WIN,
          startTime: at(day),
          venueId: other.id,
        });
      }
      for (const day of [4, 5]) {
        await friendlyMatch(db, people, { sets: WIN, startTime: at(day) });
      }
      const result = await loadPlayerProfile(db, {
        viewerId: people.player.id,
        playerId: people.player.id,
      });
      expect(result.venue).toEqual({ name: "Rafa Club" });
    });
  });

  it("breaks a Venue tie toward the more recent Match and ignores older Matches", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const old = await insertVenue(db, "Old Club");
      const recent = await insertVenue(db, "New Club");
      for (const day of [1, 2, 3]) {
        await friendlyMatch(db, people, {
          sets: WIN,
          startTime: at(day),
          venueId: old.id,
        });
      }
      for (const day of [10, 12, 14, 16, 18]) {
        await friendlyMatch(db, people, {
          sets: WIN,
          startTime: at(day),
          venueId: people.venue.id,
        });
      }
      for (const day of [11, 13, 15, 17, 19]) {
        await friendlyMatch(db, people, {
          sets: WIN,
          startTime: at(day),
          venueId: recent.id,
        });
      }
      const result = await loadPlayerProfile(db, {
        viewerId: people.player.id,
        playerId: people.player.id,
      });
      expect(result.venue).toEqual({ name: "New Club" });
    });
  });

  it("hides the Venue below two Matches there", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const other = await insertVenue(db, "Rafa Club");
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(2),
        venueId: other.id,
      });
      const result = await loadPlayerProfile(db, {
        viewerId: people.player.id,
        playerId: people.player.id,
      });
      expect(result.venue).toBeNull();
    });
  });

  it("reads the padel Rating the way ratings.me does: Provisional by its Matches in a Verified Group, whatever its φ or idle time", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const match = await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(1),
      });
      const [row] = await db
        .select({ id: matches.id })
        .from(matches)
        .where(eq(matches.gameId, match.id));
      await db.insert(ratings).values({
        userId: people.player.id,
        sport: GroupSportEnum.PADEL,
        mu: muFromLevel(4.55),
        phi: 190,
        sigma: 0.06,
        levelBand: "B3",
        lastRatedAt: new Date("2020-01-01T00:00:00.000Z"),
      });
      await db.insert(ratingEvents).values({
        userId: people.player.id,
        sport: GroupSportEnum.PADEL,
        matchId: row!.id,
        outcomeScore: 1,
        weight: 1,
        muBefore: muFromLevel(4.4),
        phiBefore: 200,
        sigmaBefore: 0.06,
        muAfter: muFromLevel(4.55),
        phiAfter: 190,
        sigmaAfter: 0.06,
      });

      const fresh = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
        now: new Date("2020-01-02T00:00:00.000Z"),
      });
      // A groupless Game's Match moves the Level but does not confirm it.
      expect(fresh.rating).toEqual({
        level: "4.6",
        levelBand: "B3",
        provisional: true,
        ratedMatchCount: 1,
        ratedMatchesRemaining: 5,
        levelValue: expect.closeTo(4.55, 6),
        ceilingBand: "B3",
        atCeiling: false,
      });

      const idle = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
        now: NOW,
      });
      expect(idle.rating).toEqual(fresh.rating);
    });
  });

  it("returns the ten newest Matches with kind fields, both teams and the owner's side", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      for (let index = 1; index <= 11; index++) {
        await friendlyMatch(db, people, {
          sets: index % 2 === 0 ? LOSS : WIN,
          startTime: at(index),
        });
      }
      const group = await insertGroup(db, { createdBy: people.player.id });
      const grouped = await insertGame(db, {
        createdBy: people.player.id,
        venueId: people.venue.id,
      });
      await db
        .update(games)
        .set({ groupId: group.id })
        .where(eq(games.id, grouped.id));
      await playMatch(db, {
        gameId: grouped.id,
        slot1: [people.left.id, people.right.id],
        slot2: [people.player.id, people.partner.id],
        sets: [
          { slot1GamesWon: 4, slot2GamesWon: 6 },
          { slot1GamesWon: 7, slot2GamesWon: 6 },
          { slot1GamesWon: 3, slot2GamesWon: 6 },
          { slot1GamesWon: null, slot2GamesWon: null },
        ],
        startTime: at(20),
      });
      await db.insert(ratings).values({
        userId: people.left.id,
        sport: GroupSportEnum.PADEL,
        mu: muFromLevel(4.3),
        phi: 120,
        sigma: 0.06,
        levelBand: "B3",
        lastRatedAt: at(19),
      });

      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
        now: at(21),
      });

      expect(result.lastMatches).toHaveLength(10);
      expect(result.lastMatches.map((match) => match.playedAt)).toEqual([
        at(20),
        ...[11, 10, 9, 8, 7, 6, 5, 4, 3].map((day) => at(day)),
      ]);
      const [newest] = result.lastMatches;
      expect(newest).toMatchObject({
        gameId: grouped.id,
        outcome: "won",
        ownerSlot: 2,
        game: {
          name: "Evening padel",
          format: GameFormatEnum.FRIENDLY_GAME,
          groupName: "Tuesday Crew",
          roundNumber: null,
          knockoutRound: null,
          venueName: "Padelhuset",
        },
        sets: [
          { slot1GamesWon: 4, slot2GamesWon: 6 },
          { slot1GamesWon: 7, slot2GamesWon: 6 },
          { slot1GamesWon: 3, slot2GamesWon: 6 },
        ],
        rating: null,
        canOpenGame: true,
      });
      expect(newest?.slot1).toEqual([
        {
          userId: people.left.id,
          name: "Sofia Lind",
          image: null,
          levelBand: "B3",
          level: "4.3",
          provisional: true,
          guest: false,
        },
        {
          userId: people.right.id,
          name: "Adam Ross",
          image: null,
          levelBand: null,
          level: null,
          provisional: false,
          guest: false,
        },
      ]);
      expect(newest?.slot2.map((player) => player.userId)).toEqual([
        people.player.id,
        people.partner.id,
      ]);
      expect(result.lastMatches[1]?.outcome).toBe("won");
      expect(result.lastMatches[2]?.outcome).toBe("lost");
      expect(result.trend).toBeNull();
    });
  });

  it("reads a draw and the Pool, Knockout and Americano kind fields", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const americano = await friendlyMatch(db, people, {
        sets: DRAW,
        startTime: at(1),
        format: GameFormatEnum.AMERICANO,
      });
      const tournament = await friendlyMatch(db, people, {
        sets: WIN,
        startTime: at(2),
        format: GameFormatEnum.FRIENDLY_TOURNAMENT,
      });
      await db
        .update(matches)
        .set({ roundNumber: 3 })
        .where(eq(matches.gameId, tournament.id));
      const knockout = await friendlyMatch(db, people, {
        sets: LOSS,
        startTime: at(3),
        format: GameFormatEnum.FRIENDLY_TOURNAMENT,
      });
      await db
        .update(matches)
        .set({ knockoutRound: 1, knockoutPosition: 1 })
        .where(eq(matches.gameId, knockout.id));
      await db.insert(matches).values({
        gameId: knockout.id,
        knockoutRound: 2,
        knockoutPosition: 1,
      });

      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });

      expect(
        result.lastMatches.map((match) => ({
          outcome: match.outcome,
          gameId: match.gameId,
          roundNumber: match.game.roundNumber,
          knockoutRound: match.game.knockoutRound,
          format: match.game.format,
        })),
      ).toEqual([
        {
          outcome: "lost",
          gameId: knockout.id,
          roundNumber: null,
          knockoutRound: { round: 1, roundCount: 2 },
          format: GameFormatEnum.FRIENDLY_TOURNAMENT,
        },
        {
          outcome: "won",
          gameId: tournament.id,
          roundNumber: 3,
          knockoutRound: null,
          format: GameFormatEnum.FRIENDLY_TOURNAMENT,
        },
        {
          outcome: "draw",
          gameId: americano.id,
          roundNumber: null,
          knockoutRound: null,
          format: GameFormatEnum.AMERICANO,
        },
      ]);
    });
  });

  it("reads the owner's rating change per Match and sums the trend", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const played = [];
      for (const day of [1, 2, 3]) {
        played.push(
          await friendlyMatch(db, people, { sets: WIN, startTime: at(day) }),
        );
      }
      const steps: [number, number][] = [
        [4.12, 4.18],
        [4.18, 4.31],
      ];
      for (const [index, [before, after]] of steps.entries()) {
        const [row] = await db
          .select({ id: matches.id })
          .from(matches)
          .where(eq(matches.gameId, played[index]!.id));
        await db.insert(ratingEvents).values({
          userId: people.player.id,
          sport: GroupSportEnum.PADEL,
          matchId: row!.id,
          outcomeScore: 1,
          weight: 1,
          muBefore: muFromLevel(before),
          phiBefore: 120,
          sigmaBefore: 0.06,
          muAfter: muFromLevel(after),
          phiAfter: 118,
          sigmaAfter: 0.06,
        });
      }

      const result = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
      });

      expect(result.lastMatches.map((match) => match.rating)).toEqual([
        null,
        {
          levelBefore: 4.2,
          levelAfter: 4.3,
          bandBefore: "C1",
          bandAfter: "B3",
          levelChange: 0.1,
          muBefore: muFromLevel(4.18),
          muAfter: muFromLevel(4.31),
        },
        {
          levelBefore: 4.1,
          levelAfter: 4.2,
          bandBefore: "C1",
          bandAfter: "C1",
          levelChange: 0.1,
          muBefore: muFromLevel(4.12),
          muAfter: muFromLevel(4.18),
        },
      ]);
      expect(result.trend).toEqual({ levelChange: 0.2 });
    });
  });

  it("lets the viewer open only the Games canViewGame allows", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const viewer = await insertUser(db, "Group friend");
      const group = await insertGroup(db, { createdBy: viewer.id });
      await joinGroup(db, group.id, [viewer.id, people.player.id]);
      const groupGame = await insertGame(db, {
        createdBy: people.player.id,
        venueId: people.venue.id,
      });
      await db
        .update(games)
        .set({ groupId: group.id })
        .where(eq(games.id, groupGame.id));
      await playMatch(db, {
        gameId: groupGame.id,
        slot1: [people.player.id, people.partner.id],
        slot2: [people.left.id, people.right.id],
        sets: WIN,
        startTime: at(2),
      });
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });

      const result = await loadPlayerProfile(db, {
        viewerId: viewer.id,
        playerId: people.player.id,
      });

      expect(result.lastMatches.map((match) => match.canOpenGame)).toEqual([
        true,
        false,
      ]);
    });
  });

  it("ranks the most played partners with the record made together", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const other = await insertUser(db, "Nora Ek");
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      await friendlyMatch(db, people, { sets: LOSS, startTime: at(2) });
      const game = await insertGame(db, {
        createdBy: people.player.id,
        venueId: people.venue.id,
      });
      await playMatch(db, {
        gameId: game.id,
        slot1: [people.player.id, other.id],
        slot2: [people.left.id, people.right.id],
        sets: WIN,
        startTime: at(3),
      });

      const result = await loadPlayerProfile(db, {
        viewerId: people.player.id,
        playerId: people.player.id,
        now: NOW,
      });

      expect(result.partners).toEqual([
        {
          userId: people.partner.id,
          name: "Jonas Berg",
          image: null,
          won: 1,
          lost: 1,
          played: 2,
        },
        {
          userId: other.id,
          name: "Nora Ek",
          image: null,
          won: 1,
          lost: 0,
          played: 1,
        },
      ]);
    });
  });

  it("reads the viewer's record with and against the owner and the Groups they share", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      const group = await insertGroup(db, { createdBy: people.player.id });
      await joinGroup(db, group.id, [people.player.id, people.left.id]);
      const footballGroup = await insertGroup(db, {
        createdBy: people.player.id,
      });
      await db
        .update(groups)
        .set({ name: "Five a side", sport: GroupSportEnum.FOOTBALL })
        .where(eq(groups.id, footballGroup.id));
      await joinGroup(db, footballGroup.id, [people.player.id, people.left.id]);
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      await friendlyMatch(db, people, { sets: LOSS, startTime: at(2) });
      await friendlyMatch(db, people, { sets: WIN, startTime: at(3) });

      const asOpponent = await loadPlayerProfile(db, {
        viewerId: people.left.id,
        playerId: people.player.id,
        now: NOW,
      });
      const asPartner = await loadPlayerProfile(db, {
        viewerId: people.partner.id,
        playerId: people.player.id,
        now: NOW,
      });
      const own = await loadPlayerProfile(db, {
        viewerId: people.player.id,
        playerId: people.player.id,
        now: NOW,
      });

      expect(asOpponent.withViewer).toEqual({
        together: { played: 0, won: 0, lost: 0, drawn: 0 },
        against: { played: 3, won: 2, lost: 1, drawn: 0 },
        sharedGroups: ["Tuesday Crew"],
      });
      expect(asPartner.withViewer).toEqual({
        together: { played: 3, won: 2, lost: 1, drawn: 0 },
        against: { played: 0, won: 0, lost: 0, drawn: 0 },
        sharedGroups: [],
      });
      expect(own.withViewer).toBeNull();
    });
  });

  it("leaves out what the viewer shares while the owner hides their history", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });
      await db
        .update(user)
        .set({ matchHistoryVisibility: "only_me" })
        .where(eq(user.id, people.player.id));

      const result = await loadPlayerProfile(db, {
        viewerId: people.partner.id,
        playerId: people.player.id,
        now: NOW,
      });

      expect(result.withViewer).toBeNull();
      expect(result.partners).toEqual([]);
    });
  });
});

describe("loadPlayerProfile sharedGroupTiers", () => {
  async function footballGroup(
    database: TestDatabase,
    args: {
      name: string;
      createdBy: string;
      memberIds: readonly string[];
      sport?: (typeof GroupSportEnum)[keyof typeof GroupSportEnum];
      verifiedAt?: Date;
    },
  ) {
    const [group] = await database
      .insert(groups)
      .values({
        name: args.name,
        createdBy: args.createdBy,
        sport: args.sport ?? GroupSportEnum.FOOTBALL,
        verifiedAt: args.verifiedAt ?? null,
      })
      .returning({ id: groups.id });
    if (!group) {
      throw new Error("Failed to insert group");
    }
    await joinGroup(database, group.id, [...args.memberIds]);
    return group.id;
  }

  async function members(database: TestDatabase, count: number) {
    const rows = [];
    for (let index = 0; index < count; index += 1) {
      rows.push(await insertUser(database, `Member ${index + 1}`));
    }
    return rows.map((row) => row.id);
  }

  it("shows the player's fish in the tier Groups the viewer is also in, and nowhere else", async () => {
    await withDb(async (db) => {
      const player = await insertUser(db, "Mahmood");
      const viewer = await insertUser(db, "Hussain");
      const others = await members(db, 4);
      const shared = await footballGroup(db, {
        name: "Thursday Football",
        createdBy: viewer.id,
        memberIds: [player.id, viewer.id, ...others],
      });
      await footballGroup(db, {
        name: "Karbabad Friday Football",
        createdBy: player.id,
        memberIds: [player.id, ...others],
      });
      await footballGroup(db, {
        name: "Verified Football",
        createdBy: viewer.id,
        memberIds: [player.id, viewer.id],
        verifiedAt: new Date(),
      });
      await footballGroup(db, {
        name: "Padel Crew",
        createdBy: viewer.id,
        memberIds: [player.id, viewer.id],
        sport: GroupSportEnum.PADEL,
      });
      const ranked = [player.id, viewer.id, ...others];
      await db.insert(groupTierPoints).values(
        ranked.map((userId, index) => ({
          groupId: shared,
          userId,
          points: [1320, 1260, 1240, 1200, 1180, 1100][index]!,
          gamesCounted: 5,
        })),
      );

      const result = await loadPlayerProfile(db, {
        viewerId: viewer.id,
        playerId: player.id,
        now: NOW,
      });

      expect(result.sharedGroupTiers).toEqual([
        {
          groupId: shared,
          name: "Thursday Football",
          imageUrl: null,
          memberCount: 6,
          rankedCount: 6,
          band: "shark",
          place: 1,
          points: 1320,
          provisional: false,
          gamesOfFive: 5,
        },
      ]);
    });
  });

  it("shows no fish to a viewer who shares no tier Group, only a Game", async () => {
    await withDb(async (db) => {
      const people = await seedFour(db);
      await footballGroup(db, {
        name: "Thursday Football",
        createdBy: people.player.id,
        memberIds: [people.player.id, ...(await members(db, 4))],
      });
      await friendlyMatch(db, people, { sets: WIN, startTime: at(1) });

      const result = await loadPlayerProfile(db, {
        viewerId: people.right.id,
        playerId: people.player.id,
        now: NOW,
      });

      expect(result.sharedGroupTiers).toEqual([]);
    });
  });

  it("shows a Provisional player's points to the player and the Group's Organizers, never to other members", async () => {
    await withDb(async (db) => {
      const player = await insertUser(db, "Mahmood");
      const creator = await insertUser(db, "Hussain");
      const appointed = await insertUser(db, "Yousif");
      const member = await insertUser(db, "Salman");
      const group = await footballGroup(db, {
        name: "Gooz of Arad",
        createdBy: creator.id,
        memberIds: [player.id, creator.id, appointed.id, member.id],
      });
      await db
        .update(groupMembers)
        .set({ role: GroupMemberRoleEnum.ORGANIZER })
        .where(
          and(
            eq(groupMembers.groupId, group),
            eq(groupMembers.userId, appointed.id),
          ),
        );
      await db.insert(groupTierPoints).values({
        groupId: group,
        userId: player.id,
        points: 1230,
        gamesCounted: 2,
      });

      const tiersSeenBy = async (viewerId: string) =>
        (
          await loadPlayerProfile(db, {
            viewerId,
            playerId: player.id,
            now: NOW,
          })
        ).sharedGroupTiers;

      expect(await tiersSeenBy(member.id)).toMatchObject([
        { groupId: group, provisional: true, band: null, points: null },
      ]);
      expect(await tiersSeenBy(creator.id)).toMatchObject([
        { groupId: group, provisional: true, band: null, points: 1230 },
      ]);
      expect(await tiersSeenBy(appointed.id)).toMatchObject([
        { groupId: group, provisional: true, band: null, points: 1230 },
      ]);
      expect(await tiersSeenBy(player.id)).toMatchObject([
        { groupId: group, provisional: true, points: 1230 },
      ]);
    });
  });
});

describe("sportRating Level ceiling", () => {
  async function rate(
    database: TestDatabase,
    userId: string,
    sport: GroupSportEnum,
    ceilingBand: (typeof ratings.$inferInsert)["ceilingBand"] = null,
  ) {
    await database.insert(ratings).values({
      userId,
      sport,
      mu: muFromLevel(4.8),
      phi: 80,
      sigma: 0.06,
      levelBand: "B3",
      ceilingBand,
    });
  }

  it("sends the default B- ceiling, reached at 4.80", async () => {
    await withDb(async (db) => {
      const player = await insertUser(db, "Ceiling Default");
      await rate(db, player.id, GroupSportEnum.PADEL);
      expect(
        await sportRating(db, {
          userId: player.id,
          sport: GroupSportEnum.PADEL,
        }),
      ).toMatchObject({ ceilingBand: "B3", atCeiling: true });
    });
  });

  it("sends a placed Rating's own ceiling", async () => {
    await withDb(async (db) => {
      const player = await insertUser(db, "Ceiling Placed");
      await rate(db, player.id, GroupSportEnum.PADEL, "B2");
      expect(
        await sportRating(db, {
          userId: player.id,
          sport: GroupSportEnum.PADEL,
        }),
      ).toMatchObject({ ceilingBand: "B2", atCeiling: false });
    });
  });

  it("sends no ceiling on football", async () => {
    await withDb(async (db) => {
      const player = await insertUser(db, "Ceiling Football");
      await rate(db, player.id, GroupSportEnum.FOOTBALL);
      expect(
        await sportRating(db, {
          userId: player.id,
          sport: GroupSportEnum.FOOTBALL,
        }),
      ).toMatchObject({ ceilingBand: null, atCeiling: false });
    });
  });
});
