import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import { createPgliteDb } from "@repo/db/testing";
import { americanoWinners } from "@repo/domain/tournament-americano";
import { messagesFor } from "@repo/i18n/messages";

import {
  asDb,
  insertAmericano,
  insertAmericanoPlayers,
  insertAmericanoUser,
  registerAmericanoPlayers,
} from "#src/games/americano.test-support";
import { americanoBoard } from "#src/routers/games/americanoBoard";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { enterTournamentScore } from "#src/routers/games/enterTournamentScore";
import { postAmericanoRounds } from "#src/routers/games/postAmericanoRounds";
import { setAmericanoFixedPairs } from "#src/routers/games/setAmericanoFixedPairs";

const START = new Date("2026-09-25T09:00:00");
const END = new Date("2026-09-25T11:00:00");

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-01T12:00:00"));
});

afterAll(() => {
  vi.useRealTimers();
});

async function madeAmericano() {
  const { db: database, close } = await createPgliteDb();
  onTestFinished(close);
  const organizer = await insertAmericanoUser(database, "Hassan Haji");
  const gameId = await insertAmericano(database, {
    createdBy: organizer.id,
    players: 8,
    rounds: 3,
    windowStart: START,
    windowEnd: END,
  });
  const people = await insertAmericanoPlayers(database, 8);
  const gamePlayerIds = await registerAmericanoPlayers(
    database,
    gameId,
    people,
  );
  await postAmericanoRounds(asDb(database), {
    gameId,
    organizerUserId: organizer.id,
    gamePlayerIds,
  });
  const userOf = new Map(
    gamePlayerIds.map((gamePlayerId, index) => [
      gamePlayerId,
      people[index]!.id,
    ]),
  );
  return { database, organizer, gameId, people, gamePlayerIds, userOf };
}

describe("americanoBoard", () => {
  it("lists every Round with its pairs, and the players before any score", async () => {
    const { database, gameId, people } = await madeAmericano();
    const board = await americanoBoard(asDb(database), {
      gameId,
      userId: people[0]!.id,
    });
    expect(board.posted).toBe(true);
    expect(board.rounds.map((round) => round.matches.length)).toEqual([
      2, 2, 2,
    ]);
    expect(board.rounds.every((round) => round.state === "scheduled")).toBe(
      true,
    );
    expect(board.rounds[0]?.canSwap).toBe(false);
    expect(board.table).toHaveLength(8);
    expect(board.table.every((row) => row.played === 0)).toBe(true);
    const mine = board.rounds[0]!.matches.find(
      (match) => match.viewerSlot != null,
    );
    expect(mine).toBeDefined();
    expect(mine!.slot1PlayerIds).toHaveLength(2);
    expect(mine!.slot2PlayerIds).toHaveLength(2);
  });

  it("scores a Match through the tournament door: one pair enters, it counts at once, both players get its games", async () => {
    const { database, organizer, gameId, people, userOf } =
      await madeAmericano();
    vi.setSystemTime(new Date("2026-09-25T09:20:00"));
    try {
      const first = (
        await americanoBoard(asDb(database), {
          gameId,
          userId: organizer.id,
        })
      ).rounds[0]!.matches[0]!;
      expect(first.state).toBe("on_court");
      const enterer = userOf.get(first.slot1PlayerIds[0]!)!;
      const opponent = userOf.get(first.slot2PlayerIds[0]!)!;
      const entered = await enterTournamentScore(asDb(database), {
        gameId,
        matchId: first.matchId,
        userId: enterer,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });
      expect(entered).toEqual({ ok: true, final: true });

      const asOpponent = await americanoBoard(asDb(database), {
        gameId,
        userId: opponent,
      });
      expect(asOpponent.rounds[0]!.matches[0]).toMatchObject({
        state: "confirmed",
        slot1GamesWon: 6,
        slot2GamesWon: 4,
        enteredBySlot: null,
        standsAt: null,
        canEnterScore: false,
        canConfirm: false,
        canMarkNotFinished: false,
      });
      await expect(
        enterTournamentScore(asDb(database), {
          gameId,
          matchId: first.matchId,
          userId: opponent,
          slot1GamesWon: 4,
          slot2GamesWon: 6,
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: messagesFor("en").tournament.errors.scoreConfirmed,
      });
      await expect(
        confirmMatchResult(asDb(database), {
          gameId,
          matchId: first.matchId,
          userId: opponent,
        }),
      ).resolves.toEqual({ ok: true });

      const board = await americanoBoard(asDb(database), {
        gameId,
        userId: people[0]!.id,
      });
      expect(board.rounds[0]!.matches[0]!.state).toBe("confirmed");
      expect(board.table.reduce((sum, row) => sum + row.played, 0)).toBe(4);
      const winners = board.table.slice(0, 2);
      expect(winners.map((row) => row.playerId).sort()).toEqual(
        [...first.slot1PlayerIds].sort(),
      );
      expect(winners.every((row) => row.gamesWon === 6 && row.won === 1)).toBe(
        true,
      );
      const losers = board.table.filter((row) =>
        first.slot2PlayerIds.includes(row.playerId),
      );
      expect(
        losers.every((row) => row.gamesWon === 4 && row.difference === -2),
      ).toBe(true);
      expect(board.rounds[0]!.canSwap).toBe(false);
    } finally {
      vi.setSystemTime(new Date("2026-09-01T12:00:00"));
    }
  });

  it("lets an Organizer's score stand at once, and finishes once every game is in", async () => {
    const { database, organizer, gameId } = await madeAmericano();
    vi.setSystemTime(new Date("2026-09-25T11:30:00"));
    try {
      const board = await americanoBoard(asDb(database), {
        gameId,
        userId: organizer.id,
      });
      for (const round of board.rounds) {
        for (const match of round.matches) {
          const result = await enterTournamentScore(asDb(database), {
            gameId,
            matchId: match.matchId,
            userId: organizer.id,
            slot1GamesWon: 5,
            slot2GamesWon: 3,
          });
          expect(result.final).toBe(true);
        }
      }
      const done = await americanoBoard(asDb(database), {
        gameId,
        userId: organizer.id,
      });
      expect(done.finished).toBe(true);
      expect(done.table.reduce((sum, row) => sum + row.played, 0)).toBe(24);
    } finally {
      vi.setSystemTime(new Date("2026-09-01T12:00:00"));
    }
  });

  it("gives fixed partners one place, so a pair at the top both win the day", async () => {
    const { db: database, close } = await createPgliteDb();
    onTestFinished(close);
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      players: 8,
      rounds: 3,
      windowStart: START,
      windowEnd: END,
    });
    const gamePlayerIds = await registerAmericanoPlayers(
      database,
      gameId,
      await insertAmericanoPlayers(database, 8),
    );
    const fixed = [gamePlayerIds[3]!, gamePlayerIds[6]!] as const;
    await setAmericanoFixedPairs(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      pairs: [{ firstGamePlayerId: fixed[0], secondGamePlayerId: fixed[1] }],
    });
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    const read = () =>
      americanoBoard(asDb(database), { gameId, userId: organizer.id });

    const before = await read();
    expect(before.fixedPairs).toEqual([[...fixed]]);
    const tiedRows = before.table.filter((row) => fixed.includes(row.playerId));
    expect(tiedRows[0]?.place).toBe(tiedRows[1]?.place);
    expect(before.table.indexOf(tiedRows[1]!)).toBe(
      before.table.indexOf(tiedRows[0]!) + 1,
    );

    vi.setSystemTime(new Date("2026-09-25T11:30:00"));
    try {
      for (const match of before.rounds.flatMap((round) => round.matches)) {
        const fixedOnSlot1 = match.slot1PlayerIds.includes(fixed[0]);
        const fixedOnSlot2 = match.slot2PlayerIds.includes(fixed[0]);
        await enterTournamentScore(asDb(database), {
          gameId,
          matchId: match.matchId,
          userId: organizer.id,
          slot1GamesWon: fixedOnSlot1 ? 6 : fixedOnSlot2 ? 0 : 3,
          slot2GamesWon: fixedOnSlot2 ? 6 : fixedOnSlot1 ? 0 : 3,
        });
      }
      const done = await read();
      expect(done.finished).toBe(true);
      // Sign-ups share one instant under the faked clock, so the two partners
      // have no fixed order between them.
      expect(
        americanoWinners(done.table)
          .map((row) => row.playerId)
          .sort(),
      ).toEqual([...fixed].sort());
      expect(done.table[2]?.place).toBe(3);
    } finally {
      vi.setSystemTime(new Date("2026-09-01T12:00:00"));
    }
  });
});

describe("americanoBoard before the Rounds are made", () => {
  async function openAmericano(
    args: Partial<Parameters<typeof insertAmericano>[1]> & { players: number },
  ) {
    const { db: database, close } = await createPgliteDb();
    onTestFinished(close);
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      windowStart: START,
      windowEnd: END,
      ...args,
    });
    const read = () =>
      americanoBoard(asDb(database), { gameId, userId: organizer.id });
    return { database, organizer, gameId, read };
  }

  it("plans seven Rounds on a Court for every four players when nothing is picked or named", async () => {
    const { read } = await openAmericano({
      players: 16,
      matchMinutes: null,
      courtCount: 0,
    });
    expect(await read()).toMatchObject({
      posted: false,
      roundCount: 7,
      roundCountPicked: false,
      matchMinutes: null,
      courtCount: 4,
      namedCourts: [],
      rounds: [],
    });
  });

  it("plans the Rounds that fit the window at the Game length, on the Courts the Venue has", async () => {
    const { read } = await openAmericano({
      players: 16,
      matchMinutes: 20,
      courtCount: 2,
      namedCourts: 1,
    });
    expect(await read()).toMatchObject({
      roundCount: 3,
      roundCountPicked: false,
      matchMinutes: 20,
      courtCount: 2,
      namedCourts: ["Court 1"],
    });
  });

  it("reads the picked Round count as picked", async () => {
    const { read } = await openAmericano({ players: 8, rounds: 5 });
    expect(await read()).toMatchObject({
      roundCount: 5,
      roundCountPicked: true,
      matchMinutes: 30,
      courtCount: 2,
      namedCourts: ["Court 1", "Court 2"],
    });
  });
});

describe("americanoBoard Courts and the Round on court", () => {
  async function madeOn(
    args: Partial<Parameters<typeof insertAmericano>[1]> & { players: number },
  ) {
    const { db: database, close } = await createPgliteDb();
    onTestFinished(close);
    const organizer = await insertAmericanoUser(database, "Hassan Haji");
    const gameId = await insertAmericano(database, {
      createdBy: organizer.id,
      rounds: 3,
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
    await postAmericanoRounds(asDb(database), {
      gameId,
      organizerUserId: organizer.id,
      gamePlayerIds,
    });
    return { database, organizer, gameId, people };
  }

  const courtsOf = (board: Awaited<ReturnType<typeof americanoBoard>>) =>
    board.rounds.map((round) =>
      round.matches.map((match) => [match.courtNumber, match.courtName]),
    );

  it("reads Court 1, Court 2 when the Social names no Court", async () => {
    const { database, organizer, gameId } = await madeOn({
      players: 8,
      courtCount: 0,
    });
    const board = await americanoBoard(asDb(database), {
      gameId,
      userId: organizer.id,
    });
    const round = [
      [1, "Court 1"],
      [2, "Court 2"],
    ];
    expect(courtsOf(board)).toEqual([round, round, round]);
    expect(board).toMatchObject({ courtCount: 2, namedCourts: [] });
    expect(
      board.rounds.some(
        (entry) =>
          "startTime" in entry ||
          entry.matches.some((match) => "startTime" in match),
      ),
    ).toBe(false);
  });

  it("reads a named Court by its name, a numbered one as set on the day, and the rest as next free", async () => {
    const { database, organizer, gameId } = await madeOn({
      players: 16,
      courtCount: 3,
      namedCourts: 1,
    });
    const board = await americanoBoard(asDb(database), {
      gameId,
      userId: organizer.id,
    });
    const round = [
      [1, "Court 1"],
      [2, "Court set on the day"],
      [3, "Court set on the day"],
      [null, "Next free court"],
    ];
    expect(courtsOf(board)).toEqual([round, round, round]);
    expect(board).toMatchObject({ courtCount: 3, namedCourts: ["Court 1"] });
  });

  it("puts Round 1 on court when the Social starts, and the next Round when the one before it is settled", async () => {
    const { database, organizer, gameId, people } = await madeOn({
      players: 8,
    });
    const statesAt = async (now: Date, userId = organizer.id) => {
      const board = await americanoBoard(asDb(database), {
        gameId,
        userId,
        now,
      });
      return board.rounds.map((round) =>
        round.matches.map((match) => match.state),
      );
    };
    const before = new Date(START.getTime() - 60 * 1000);
    const during = new Date(START.getTime() + 20 * 60 * 1000);
    expect(await statesAt(before)).toEqual([
      ["scheduled", "scheduled"],
      ["scheduled", "scheduled"],
      ["scheduled", "scheduled"],
    ]);
    const early = await americanoBoard(asDb(database), {
      gameId,
      userId: organizer.id,
      now: before,
    });
    expect(
      early.rounds
        .flatMap((round) => round.matches)
        .some((match) => match.canEnterScore),
    ).toBe(false);

    expect(await statesAt(during)).toEqual([
      ["on_court", "on_court"],
      ["scheduled", "scheduled"],
      ["scheduled", "scheduled"],
    ]);
    const seated = await americanoBoard(asDb(database), {
      gameId,
      userId: people[0]!.id,
      now: during,
    });
    expect(
      seated.rounds.map((round) =>
        round.matches.map(
          (match) => match.canEnterScore === (match.viewerSlot != null),
        ),
      ),
    ).toEqual([
      [true, true],
      [true, true],
      [true, true],
    ]);
    expect(
      seated.rounds.map(
        (round) => round.matches.filter((match) => match.canEnterScore).length,
      ),
    ).toEqual([1, 1, 1]);

    vi.setSystemTime(during);
    try {
      const roundOne = seated.rounds[0]!.matches;
      for (const match of roundOne) {
        await enterTournamentScore(asDb(database), {
          gameId,
          matchId: match.matchId,
          userId: organizer.id,
          slot1GamesWon: 6,
          slot2GamesWon: 4,
        });
      }
    } finally {
      vi.setSystemTime(new Date("2026-09-01T12:00:00"));
    }
    expect(await statesAt(during)).toEqual([
      ["confirmed", "confirmed"],
      ["on_court", "on_court"],
      ["scheduled", "scheduled"],
    ]);
  });
});
