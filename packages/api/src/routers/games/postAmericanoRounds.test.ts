import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import {
  americanoSeats,
  gamePlayers,
  gameTeams,
  gameWaitlist,
  games,
  matches,
} from "@repo/db/schema";
import { createPgliteDb } from "@repo/db/testing";
import { isAmericanoFixedPair } from "@repo/domain/tournament-americano";
import {
  tournamentHomeView,
  tournamentStandingsView,
  type TournamentDetails,
} from "@repo/domain/tournament-details";
import { tournamentFinishedView } from "@repo/domain/tournament-finished";
import {
  kickableTournamentOccupants,
  tournamentOrganizerView,
} from "@repo/domain/tournament-organizer";

import {
  asDb,
  insertAmericano,
  insertAmericanoPlayers,
  insertAmericanoUser,
  registerAmericanoPlayers,
} from "#src/games/americano.test-support";
import { americanoMatchesOf } from "#src/games/americano-matches";
import { listMyGamesHubRows } from "#src/games/list-my-games";
import { addGuestPlayer } from "#src/routers/games/addGuestPlayer";
import { gameById } from "#src/routers/games/byId";
import { enterTournamentScore } from "#src/routers/games/enterTournamentScore";
import { createTournament } from "#src/routers/games/createTournament";
import { drawPools } from "#src/routers/games/drawPools";
import { kick } from "#src/routers/games/kick";
import { leaveGame } from "#src/routers/games/leave";
import { postAmericanoRounds } from "#src/routers/games/postAmericanoRounds";
import { setAmericanoFixedPairs } from "#src/routers/games/setAmericanoFixedPairs";
import { register } from "#src/games/new-player-registers.test-support";
import { repeatedPartners } from "#src/routers/games/swapAmericanoPlayers";
import { registerSeat } from "#src/games/new-player-registers.test-support";
import { undoPoolDraw } from "#src/routers/games/undoPoolDraw";

const START = new Date("2026-09-25T09:00:00");
const END = new Date("2026-09-25T12:30:00");

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-01T12:00:00"));
});

afterAll(() => {
  vi.useRealTimers();
});

async function testDatabase() {
  const { db, close } = await createPgliteDb();
  onTestFinished(close);
  return db;
}

async function expectRefused(run: () => Promise<unknown>, message: RegExp) {
  const error = await run().then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(TRPCError);
  expect((error as TRPCError).message).toMatch(message);
}

describe("createTournament, americano", () => {
  it("stores the players, the Rounds and the game length, and is never rated", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 16,
      rounds: 7,
      windowStart: START,
      windowEnd: END,
    });
    const game = await database.query.games.findFirst({
      where: eq(games.id, gameId),
    });
    expect(game).toMatchObject({
      format: "friendly_tournament",
      tournamentShape: "americano",
      playersAllowed: 16,
      teamsAllowed: 8,
      poolCount: null,
      roundCount: 7,
      matchMinutes: 30,
      allowSoloRegister: true,
      rated: false,
      groupRated: false,
    });
  });

  it("refuses players outside fours from 8 to 24, and more Rounds than partners", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    await expectRefused(
      () =>
        insertAmericano(database, {
          createdBy: organizer.id,
          players: 10,
          rounds: 3,
          windowStart: START,
          windowEnd: END,
        }),
      /8 to 24 players/,
    );
    await expectRefused(
      () =>
        createTournament(asDb(database), {
          createdBy: organizer.id,
          name: "Sunday Social",
          groupId: crypto.randomUUID(),
          isPublic: false,
          tournamentShape: "americano",
          teamCount: 4,
          roundCount: 8,
          venueId: crypto.randomUUID(),
          matchMinutes: 30,
          windowStart: START,
          windowEnd: END,
        }),
      /1 to 7 rounds/,
    );
  });
});

describe("createTournament, americano with nothing but its players", () => {
  it("needs no Round count, no Game length and no named Court, and stores a Court for every four players", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 16,
      matchMinutes: null,
      courtCount: 0,
      windowStart: START,
      windowEnd: END,
    });
    const game = await database.query.games.findFirst({
      where: eq(games.id, gameId),
      with: { gameCourts: true },
    });
    expect(game).toMatchObject({
      tournamentShape: "americano",
      playersAllowed: 16,
      roundCount: null,
      matchMinutes: null,
      courtCount: 4,
      gameCourts: [],
    });
  });

  it("takes a picked Round count the window is too short for", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 16,
      rounds: 7,
      courtCount: 2,
      windowStart: START,
      windowEnd: new Date(START.getTime() + 30 * 60 * 1000),
    });
    const game = await database.query.games.findFirst({
      where: eq(games.id, gameId),
    });
    expect(game).toMatchObject({ roundCount: 7, courtCount: 2 });
  });
});

describe("register on an americano", () => {
  it("takes a seat alone, and the player after the last seat waits", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 8,
      rounds: 3,
      windowStart: START,
      windowEnd: END,
    });
    const players = await insertAmericanoPlayers(database, 9);
    await registerAmericanoPlayers(database, gameId, players.slice(0, 8));
    const ninth = await register(asDb(database), {
      gameId,
      userId: players[8]!.id,
    });
    expect(ninth).toEqual({
      ok: true,
      waitlisted: true,
      requested: false,
    });
    const seated = await database.query.gamePlayers.findMany({
      where: eq(gamePlayers.gameId, gameId),
    });
    expect(seated).toHaveLength(8);
    await expectRefused(
      () =>
        registerSeat(asDb(database), {
          gameId,
          userId: organizer.id,
          sideIndex: 1,
          position: "left",
        }),
      /.+/,
    );
  });
});

describe("postAmericanoRounds", () => {
  async function fullAmericano(players = 16, rounds = 7) {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players,
      rounds,
      windowStart: START,
      windowEnd: END,
    });
    const people = await insertAmericanoPlayers(database, players);
    const gamePlayerIds = await registerAmericanoPlayers(
      database,
      gameId,
      people,
    );
    return { database, organizer, gameId, people, gamePlayerIds };
  }

  it("makes every Round from the order, four seats a Match, nobody with the same partner twice", async () => {
    const { database, organizer, gameId, gamePlayerIds } =
      await fullAmericano();
    const result = await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    expect(result).toEqual({ ok: true, roundCount: 7, matchCount: 28 });

    const rows = await database.query.matches.findMany({
      where: eq(matches.gameId, gameId),
      with: { americanoSeats: true },
    });
    expect(rows).toHaveLength(28);
    for (const row of rows) {
      expect(row.slot1GameTeamId).toBeNull();
      expect(row.americanoSeats.map((seat) => seat.slot).sort()).toEqual([
        1, 1, 2, 2,
      ]);
    }
    const pairings = rows.map((row) => {
      const side = (slot: number) =>
        row.americanoSeats
          .filter((seat) => seat.slot === slot)
          .map((seat) => seat.gamePlayerId);
      return {
        roundNumber: row.roundNumber ?? 0,
        slot1: side(1),
        slot2: side(2),
      };
    });
    expect(repeatedPartners(pairings)).toEqual([]);

    for (let roundNumber = 1; roundNumber <= 7; roundNumber += 1) {
      const inRound = rows.filter((row) => row.roundNumber === roundNumber);
      expect(
        inRound
          .map((row) => row.courtNumber)
          .sort((left, right) => left! - right!),
      ).toEqual([1, 2, 3, 4]);
      expect(new Set(inRound.map((row) => row.courtId)).size).toBe(4);
    }
    for (const row of rows) {
      expect(row).toMatchObject({
        startTime: null,
        endTime: null,
        durationInMinutes: null,
      });
    }

    const game = await database.query.games.findFirst({
      where: eq(games.id, gameId),
    });
    expect(game?.drawPostedAt).not.toBeNull();
    expect(game?.registrationClosedAt).not.toBeNull();
  });

  it("empties the waitlist and closes the seats", async () => {
    const { database, organizer, gameId, gamePlayerIds } = await fullAmericano(
      8,
      3,
    );
    const late = await insertAmericanoUser(database, "Late Haji");
    await register(asDb(database), { gameId, userId: late.id });
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    const waiting = await database.query.gameWaitlist.findMany({
      where: eq(gameWaitlist.gameId, gameId),
    });
    expect(waiting).toEqual([]);
    await expectRefused(
      () =>
        postAmericanoRounds(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          gamePlayerIds,
        }),
      /already made/,
    );
  });

  it("keeps the Rounds to one fewer than the players", async () => {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 12,
      rounds: 11,
      windowStart: START,
      windowEnd: new Date("2026-09-25T23:00:00"),
    });
    const people = await insertAmericanoPlayers(database, 8);
    const gamePlayerIds = await registerAmericanoPlayers(
      database,
      gameId,
      people,
    );
    const result = await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    expect(result.roundCount).toBe(7);
    expect(result.matchCount).toBe(14);
  });

  it("refuses a field not in fours, a changed field and anyone but an Organizer", async () => {
    const { database, organizer, gameId, people, gamePlayerIds } =
      await fullAmericano(12, 3);
    await expectRefused(
      () =>
        postAmericanoRounds(asDb(database), {
          gameId,
          organizerUserId: people[0]!.id,
          gamePlayerIds,
        }),
      /.+/,
    );
    await expectRefused(
      () =>
        postAmericanoRounds(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          gamePlayerIds: gamePlayerIds.slice(1),
        }),
      /players changed/,
    );
    await leaveGame(asDb(database), { gameId, userId: people[0]!.id });
    await expectRefused(
      () =>
        postAmericanoRounds(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          gamePlayerIds: gamePlayerIds.slice(1),
        }),
      /in fours/,
    );
  });

  it("makes a picked Round count even when it runs past the end of the Social", async () => {
    const { database, organizer, gameId, gamePlayerIds } = await fullAmericano(
      8,
      3,
    );
    await database
      .update(games)
      .set({ windowEnd: new Date("2026-09-25T09:30:00") })
      .where(eq(games.id, gameId));
    const result = await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    expect(result).toEqual({ ok: true, roundCount: 3, matchCount: 6 });
  });

  it("lets an Organizer add a player alone before the Rounds, never after", async () => {
    const { database, organizer, gameId } = await fullAmericano(8, 3);
    await leaveGame(asDb(database), {
      gameId,
      userId: (await database.query.gamePlayers.findFirst({
        where: eq(gamePlayers.gameId, gameId),
      }))!.userId!,
    });
    await addGuestPlayer(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      name: "Guest Haji",
    });
    const links = await database.query.gameTeams.findMany({
      where: eq(gameTeams.gameId, gameId),
    });
    expect(links).toEqual([]);
    const gamePlayerIds = (
      await database.query.gamePlayers.findMany({
        where: eq(gamePlayers.gameId, gameId),
        orderBy: (table, { asc }) => [asc(table.createdAt)],
      })
    ).map((row) => row.id);
    expect(gamePlayerIds).toHaveLength(8);
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    await expectRefused(
      () =>
        addGuestPlayer(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          name: "Late Haji",
        }),
      /.+/,
    );
  });

  it("leaves My Games once every Match is settled", async () => {
    const { database, organizer, gameId, people, gamePlayerIds } =
      await fullAmericano(8, 3);
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    const listed = async () =>
      (await listMyGamesHubRows(asDb(database), people[0]!.id)).some(
        (row) => row.id === gameId,
      );
    expect(await listed()).toBe(true);
    const rows = await database.query.matches.findMany({
      where: eq(matches.gameId, gameId),
    });
    for (const row of rows) {
      await enterTournamentScore(asDb(database), {
        gameId,
        matchId: row.id,
        userId: organizer.id,
        slot1GamesWon: 6,
        slot2GamesWon: 2,
      });
    }
    expect(await listed()).toBe(false);
  });

  it("refuses the Pool draw doors", async () => {
    const { database, organizer, gameId } = await fullAmericano(8, 3);
    await expectRefused(
      () =>
        drawPools(asDb(database), { gameId, organizerUserId: organizer.id }),
      /Make rounds/,
    );
  });

  it("keeps every player in after the Rounds are made", async () => {
    const { database, organizer, gameId, people, gamePlayerIds } =
      await fullAmericano(8, 3);
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    await expectRefused(
      () => leaveGame(asDb(database), { gameId, userId: people[0]!.id }),
      /.+/,
    );
    await expectRefused(
      () =>
        kick(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          userId: people[0]!.id,
        }),
      /every round/,
    );
    const seats = await database.query.americanoSeats.findMany({
      where: eq(americanoSeats.gamePlayerId, gamePlayerIds[0]!),
    });
    expect(seats).toHaveLength(3);
  });

  it("undoes the Rounds until a score is in, and makes them again", async () => {
    const { database, organizer, gameId, people, gamePlayerIds } =
      await fullAmericano(8, 3);
    const make = (order: readonly string[]) =>
      postAmericanoRounds(asDb(database), {
        gameId,
        organizerUserId: organizer.id,
        gamePlayerIds: order,
      });
    const canUndo = async () =>
      (await gameById(asDb(database), { gameId, userId: organizer.id }))
        .canUndoDraw;
    await make(gamePlayerIds);
    expect(await canUndo()).toBe(true);
    await expectRefused(
      () =>
        undoPoolDraw(asDb(database), {
          gameId,
          organizerUserId: people[0]!.id,
        }),
      /.+/,
    );

    await undoPoolDraw(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
    });
    const game = await database.query.games.findFirst({
      where: eq(games.id, gameId),
    });
    expect(game?.drawPostedAt).toBeNull();
    expect(
      await database.query.matches.findMany({
        where: eq(matches.gameId, gameId),
      }),
    ).toEqual([]);
    expect(await database.query.americanoSeats.findMany()).toEqual([]);
    await expectRefused(
      () =>
        undoPoolDraw(asDb(database), { gameId, organizerUserId: organizer.id }),
      /not made yet/,
    );

    await make([...gamePlayerIds].reverse());
    const [first] = await database.query.matches.findMany({
      where: eq(matches.gameId, gameId),
    });
    await enterTournamentScore(asDb(database), {
      gameId,
      matchId: first!.id,
      userId: organizer.id,
      slot1GamesWon: 6,
      slot2GamesWon: 2,
    });
    expect(await canUndo()).toBe(false);
    await expectRefused(
      () =>
        undoPoolDraw(asDb(database), { gameId, organizerUserId: organizer.id }),
      /score is in/,
    );
  });

  it("keeps each fixed pair together in every Round, and everyone else rotates", async () => {
    const { database, organizer, gameId, gamePlayerIds } =
      await fullAmericano();
    const fixedPairs = [
      [gamePlayerIds[0]!, gamePlayerIds[5]!],
      [gamePlayerIds[2]!, gamePlayerIds[9]!],
    ] as const;
    await setAmericanoFixedPairs(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      pairs: fixedPairs.map(([firstGamePlayerId, secondGamePlayerId]) => ({
        firstGamePlayerId,
        secondGamePlayerId,
      })),
    });
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds: [...gamePlayerIds].reverse(),
    });

    const pairings = americanoMatchesOf(
      await database.query.matches.findMany({
        where: eq(matches.gameId, gameId),
        with: { americanoSeats: true },
      }),
    );
    expect(pairings).toHaveLength(28);
    for (let roundNumber = 1; roundNumber <= 7; roundNumber += 1) {
      const sides = pairings
        .filter((pairing) => pairing.roundNumber === roundNumber)
        .flatMap((pairing) => [pairing.slot1, pairing.slot2]);
      for (const fixed of fixedPairs) {
        expect(sides.some((side) => isAmericanoFixedPair([fixed], side))).toBe(
          true,
        );
      }
    }
    const repeats = repeatedPartners(pairings);
    expect(repeats).toHaveLength(2);
    expect(
      repeats.every((side) => isAmericanoFixedPair(fixedPairs, side)),
    ).toBe(true);
  });

  it("refuses when the fixed pairs no longer leave a new partner every Round", async () => {
    const { database, organizer, gameId, gamePlayerIds } = await fullAmericano(
      8,
      5,
    );
    await setAmericanoFixedPairs(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      pairs: [
        {
          firstGamePlayerId: gamePlayerIds[0]!,
          secondGamePlayerId: gamePlayerIds[1]!,
        },
      ],
    });
    await database
      .update(games)
      .set({ roundCount: 7 })
      .where(eq(games.id, gameId));
    await expectRefused(
      () =>
        postAmericanoRounds(asDb(database), {
          gameId,
          organizerUserId: organizer.id,
          gamePlayerIds,
        }),
      /leaves 6 players to rotate/,
    );
  });

  it("reads through byId with the players on the roster", async () => {
    const { database, organizer, gameId, gamePlayerIds } = await fullAmericano(
      8,
      3,
    );
    const before = await gameById(asDb(database), {
      gameId,
      userId: organizer.id,
    });
    expect(before.roster?.count).toBe(8);
    expect(before.tournamentShape).toBe("americano");
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    const after = await gameById(asDb(database), {
      gameId,
      userId: organizer.id,
    });
    expect(after.drawPostedAt).not.toBeNull();
    // The tournament screen reads these before it hands off to the Americano screen.
    for (const read of [before, after]) {
      const details = read as unknown as TournamentDetails;
      const home = tournamentHomeView(details, "en");
      expect(home.drawn).toBe(read === after);
      expect(() => tournamentFinishedView(details, "en")).not.toThrow();
      expect(() => tournamentStandingsView(details, "en")).not.toThrow();
      expect(() =>
        tournamentOrganizerView(details, {
          drawn: home.drawn,
          partnerRequired: home.partnerRequired,
        }),
      ).not.toThrow();
      expect(() => kickableTournamentOccupants(details)).not.toThrow();
    }
  });
});

describe("postAmericanoRounds, Courts and the Round count nobody picked", () => {
  async function openAmericano(
    args: Partial<Parameters<typeof insertAmericano>[1]> & { players: number },
  ) {
    const database = await testDatabase();
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      windowStart: START,
      windowEnd: END,
      ...args,
    });
    const people = await insertAmericanoPlayers(database, args.players);
    const gamePlayerIds = await registerAmericanoPlayers(
      database,
      gameId,
      people,
    );
    const make = () =>
      postAmericanoRounds(asDb(database), {
        gameId,
        organizerUserId: organizer.id,
        gamePlayerIds,
      });
    const courtsOfRound = async (roundNumber: number) =>
      (
        await database.query.matches.findMany({
          where: eq(matches.gameId, gameId),
          with: { court: { columns: { name: true } } },
        })
      )
        .filter((row) => row.roundNumber === roundNumber)
        .sort(
          (left, right) =>
            (left.courtNumber ?? Number.MAX_SAFE_INTEGER) -
            (right.courtNumber ?? Number.MAX_SAFE_INTEGER),
        )
        .map((row) => ({
          courtNumber: row.courtNumber,
          court: row.court?.name ?? null,
        }));
    return { database, organizer, gameId, gamePlayerIds, make, courtsOfRound };
  }

  it("needs no named Court: the Courts are numbered from 1", async () => {
    const { database, gameId, make, courtsOfRound } = await openAmericano({
      players: 8,
      rounds: 3,
      courtCount: 0,
    });
    await expect(make()).resolves.toEqual({
      ok: true,
      roundCount: 3,
      matchCount: 6,
    });
    for (const roundNumber of [1, 2, 3]) {
      expect(await courtsOfRound(roundNumber)).toEqual([
        { courtNumber: 1, court: null },
        { courtNumber: 2, court: null },
      ]);
    }
    const rows = await database.query.matches.findMany({
      where: eq(matches.gameId, gameId),
    });
    expect(
      rows.every(
        (row) =>
          row.startTime == null &&
          row.endTime == null &&
          row.durationInMinutes == null,
      ),
    ).toBe(true);
  });

  it("puts the named Courts first in name order, and the Matches past the Court count wait", async () => {
    const { make, courtsOfRound } = await openAmericano({
      players: 16,
      rounds: 2,
      courtCount: 3,
      namedCourts: 2,
    });
    await make();
    for (const roundNumber of [1, 2]) {
      expect(await courtsOfRound(roundNumber)).toEqual([
        { courtNumber: 1, court: "Court 1" },
        { courtNumber: 2, court: "Court 2" },
        { courtNumber: 3, court: null },
        { courtNumber: null, court: null },
      ]);
    }
  });

  it("makes the Rounds that fit the window at the Game length", async () => {
    const { database, gameId, make } = await openAmericano({
      players: 8,
      matchMinutes: 30,
      windowEnd: new Date("2026-09-25T11:00:00"),
    });
    await expect(make()).resolves.toMatchObject({
      roundCount: 4,
      matchCount: 8,
    });
  });

  it("stores no Round count nobody picked, so undoing the Rounds leaves it free", async () => {
    const { database, organizer, gameId, gamePlayerIds, make } =
      await openAmericano({ players: 8 });
    await expect(make()).resolves.toMatchObject({ roundCount: 7 });
    const made = await database.query.games.findFirst({
      where: eq(games.id, gameId),
    });
    expect(made?.roundCount).toBeNull();

    await undoPoolDraw(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
    });
    await setAmericanoFixedPairs(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      pairs: [
        {
          firstGamePlayerId: gamePlayerIds[0]!,
          secondGamePlayerId: gamePlayerIds[1]!,
        },
      ],
    });
    await expect(make()).resolves.toMatchObject({ roundCount: 5 });
  });

  it("counts a Round as two turns of the Courts when half the Matches wait", async () => {
    const { make } = await openAmericano({
      players: 16,
      matchMinutes: 30,
      courtCount: 2,
    });
    await expect(make()).resolves.toMatchObject({
      roundCount: 3,
      matchCount: 12,
    });
  });

  it("stops at everyone with everyone when more Rounds would fit", async () => {
    const { make } = await openAmericano({
      players: 8,
      matchMinutes: 10,
    });
    await expect(make()).resolves.toMatchObject({ roundCount: 7 });
  });

  it("makes seven Rounds with no Game length", async () => {
    const { make } = await openAmericano({
      players: 16,
      matchMinutes: null,
    });
    await expect(make()).resolves.toMatchObject({
      roundCount: 7,
      matchCount: 28,
    });
  });

  it("makes the picked Round count whatever fits the window", async () => {
    const { make } = await openAmericano({
      players: 8,
      rounds: 5,
      matchMinutes: 30,
      windowEnd: new Date("2026-09-25T11:00:00"),
    });
    await expect(make()).resolves.toMatchObject({ roundCount: 5 });
  });

  it("gives way to the fixed pairs instead of refusing them", async () => {
    const { database, organizer, gameId, gamePlayerIds, make } =
      await openAmericano({ players: 8, matchMinutes: null });
    await setAmericanoFixedPairs(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      pairs: [
        {
          firstGamePlayerId: gamePlayerIds[0]!,
          secondGamePlayerId: gamePlayerIds[1]!,
        },
      ],
    });
    await expect(make()).resolves.toMatchObject({
      roundCount: 5,
      matchCount: 10,
    });
    const pairings = americanoMatchesOf(
      await database.query.matches.findMany({
        where: eq(matches.gameId, gameId),
        with: { americanoSeats: true },
      }),
    );
    const repeats = repeatedPartners(pairings);
    expect(repeats).toHaveLength(1);
    expect(
      isAmericanoFixedPair(
        [[gamePlayerIds[0]!, gamePlayerIds[1]!]],
        repeats[0]!,
      ),
    ).toBe(true);
  });
});
