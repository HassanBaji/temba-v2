import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  courts,
  games,
  groupMembers,
  groups,
  matches,
  matchResultConfirmations,
  matchSets,
  notifications,
  tournamentDraftMatches,
  user,
  venueVerifiers,
  venues,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { type Db } from "@repo/db";
import { messagesFor } from "@repo/i18n/messages";

import { handle as scoreStands } from "#src/jobs/handlers/match.score-stands";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { scoreStandsJobKey } from "#src/jobs/specs";
import { addSet } from "#src/routers/games/addSet";
import { gameById } from "#src/routers/games/byId";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { createTournament } from "#src/routers/games/createTournament";
import { drawPools } from "#src/routers/games/drawPools";
import { enterTournamentScore } from "#src/routers/games/enterTournamentScore";
import { generateRounds } from "#src/routers/games/generateRounds";
import { markMatchNotFinished } from "#src/routers/games/markMatchNotFinished";
import { listPoolTables } from "#src/routers/games/poolTables";
import { postPoolDraw } from "#src/routers/games/postPoolDraw";
import { postRounds } from "#src/routers/games/postRounds";
import { registerSeat } from "#src/routers/games/registerSeat";
import { removeSet } from "#src/routers/games/removeSet";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { saveRoundPairings } from "#src/routers/games/saveRoundPairings";
import { scoreSet } from "#src/routers/games/scoreSet";
import { stampMatch } from "#src/routers/games/stampMatch";
import { swapRoundPairing } from "#src/routers/games/swapRoundPairing";
import { tournamentRounds } from "#src/routers/games/tournamentRounds";
import { undoPoolDraw } from "#src/routers/games/undoPoolDraw";

const NOW = new Date("2026-11-08T07:00:00.000Z");
const WINDOW_START = new Date("2026-11-08T07:00:00.000Z");
const WINDOW_END = new Date("2026-11-08T12:00:00.000Z");

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterAll(() => {
  vi.useRealTimers();
});

async function insertUser(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(user)
    .values({ name, email: `${name}-${crypto.randomUUID()}@example.com` })
    .returning({ id: user.id, name: user.name });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

type SeedOptions = {
  teamCount?: number;
  /** The Courts the Venue has on record, by name. */
  venueCourts?: readonly string[];
  /** The Courts of the Venue the Social names; all of them by default. */
  namedCourts?: readonly string[];
  matchMinutes?: number | null;
};

/** A Groups only Social of one group, its draw posted and no Round made. */
async function seedPostedDraw(
  database: TestDatabase,
  options: SeedOptions = {},
) {
  const teamCount = options.teamCount ?? 4;
  const venueCourts = options.venueCourts ?? ["Court 1", "Court 2"];
  const namedCourts = options.namedCourts ?? venueCourts;
  const owner = await insertUser(database, "Owner");
  const [venue] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Manama",
      country: "BH",
    })
    .returning({ id: venues.id });
  if (!venue) {
    throw new Error("Failed to insert venue");
  }
  const courtRows =
    venueCourts.length === 0
      ? []
      : await database
          .insert(courts)
          .values(venueCourts.map((name) => ({ venueId: venue.id, name })))
          .returning({ id: courts.id, name: courts.name });
  const [group] = await database
    .insert(groups)
    .values({
      verifiedAt: new Date(),
      name: "Sunday Social",
      createdBy: owner.id,
    })
    .returning({ id: groups.id });
  if (!group) {
    throw new Error("Failed to insert group");
  }
  await database
    .insert(groupMembers)
    .values({ groupId: group.id, userId: owner.id });
  const created = await createTournament(database, {
    createdBy: owner.id,
    name: "Sunday Social",
    groupId: group.id,
    isPublic: false,
    registrationMode: "individual",
    teamCount,
    poolCount: 1,
    venueId: venue.id,
    courtIds: courtRows
      .filter((court) => namedCourts.includes(court.name))
      .map((court) => court.id),
    matchMinutes:
      options.matchMinutes === undefined ? 30 : options.matchMinutes,
    windowStart: WINDOW_START,
    windowEnd: WINDOW_END,
  });
  const players = [];
  for (let index = 0; index < teamCount * 2; index += 1) {
    const player = await insertUser(database, `Player ${index + 1}`);
    await database
      .insert(groupMembers)
      .values({ groupId: group.id, userId: player.id });
    players.push(player);
  }
  for (let team = 0; team < teamCount; team += 1) {
    for (const [offset, position] of [
      [0, "left"],
      [1, "right"],
    ] as const) {
      const player = players[team * 2 + offset];
      if (!player) {
        throw new Error("Missing player");
      }
      await registerSeat(database, {
        gameId: created.id,
        userId: player.id,
        sideIndex: team + 1,
        position,
      });
    }
  }
  await drawPools(database, {
    gameId: created.id,
    organizerUserId: owner.id,
    shuffle: (items) => [...items],
  });
  await postPoolDraw(database, {
    gameId: created.id,
    organizerUserId: owner.id,
    rounds: "later",
  });
  return { owner, players, gameId: created.id, venueId: venue.id };
}

async function withDb(run: (database: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

async function poolMatches(database: TestDatabase, gameId: string) {
  return database.query.matches.findMany({ where: eq(matches.gameId, gameId) });
}

describe("making Rounds", () => {
  const jobs = recordJobs();

  it("posts the draw without Matches and shows the Rounds as not made", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      expect(await poolMatches(database, seeded.gameId)).toHaveLength(0);
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(view.roundCount).toBe(3);
      expect(view.rounds.map((round) => round.state)).toEqual([
        "not_made",
        "not_made",
        "not_made",
      ]);
    });
  });

  it("drafts every Round for the Organizer only, then posts Round 1 on the Courts", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      const generated = await generateRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        scope: "all",
      });
      expect(generated.roundNumbers).toEqual([1, 2, 3]);
      expect(generated.repeats).toEqual([]);

      const organizerView = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(organizerView.rounds.map((round) => round.state)).toEqual([
        "draft",
        "draft",
        "draft",
      ]);
      const playerView = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.players[0]!.id,
      });
      expect(playerView.rounds.map((round) => round.state)).toEqual([
        "not_made",
        "not_made",
        "not_made",
      ]);

      await expect(
        postRounds(database, {
          gameId: seeded.gameId,
          organizerUserId: seeded.owner.id,
          roundNumbers: [2],
        }),
      ).rejects.toThrow("Post Round 1 first");

      const posted = await postRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        roundNumbers: [1],
      });
      expect(posted.matchCount).toBe(2);
      const rows = await poolMatches(database, seeded.gameId);
      expect(rows.map((row) => row.roundNumber)).toEqual([1, 1]);
      expect(rows.map((row) => row.courtNumber).sort()).toEqual([1, 2]);
      expect(new Set(rows.map((row) => row.courtId)).size).toBe(2);
      expect(
        rows.every(
          (row) =>
            row.startTime == null &&
            row.endTime == null &&
            row.durationInMinutes == null,
        ),
      ).toBe(true);
      const drafts = await database.query.tournamentDraftMatches.findMany({
        where: eq(tournamentDraftMatches.gameId, seeded.gameId),
      });
      expect(new Set(drafts.map((row) => row.roundNumber))).toEqual(
        new Set([2, 3]),
      );
    });
  });

  it("pairs by hand, fills the rest, and swaps a pairing keeping later drafts free of repeats", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const [a, b, c, d] = view.pools[0]!.gameTeamIds;
      const filled = await saveRoundPairings(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        roundNumber: 1,
        pairings: [{ slot1GameTeamId: a!, slot2GameTeamId: b! }],
        fill: true,
      });
      expect(filled.pairings).toHaveLength(2);
      expect(filled.pairings[0]).toEqual({
        slot1GameTeamId: a,
        slot2GameTeamId: b,
      });

      await expect(
        saveRoundPairings(database, {
          gameId: seeded.gameId,
          organizerUserId: seeded.owner.id,
          roundNumber: 2,
          pairings: [
            { slot1GameTeamId: a!, slot2GameTeamId: c! },
            { slot1GameTeamId: a!, slot2GameTeamId: d! },
          ],
          fill: false,
        }),
      ).rejects.toThrow("A team plays once a Round");

      await generateRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        scope: "rest",
      });
      const swapped = await swapRoundPairing(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        roundNumber: 1,
        gameTeamId: a!,
        opponentGameTeamId: c!,
      });
      expect(swapped.repeats).toEqual([]);
      const after = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const round1 = after.rounds[0]!.matches;
      expect(
        round1.some(
          (match) =>
            [match.slot1GameTeamId, match.slot2GameTeamId].includes(a!) &&
            [match.slot1GameTeamId, match.slot2GameTeamId].includes(c!),
        ),
      ).toBe(true);
    });
  });

  it("clears the drafts when the draw is undone", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await generateRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        scope: "all",
      });
      await undoPoolDraw(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
      });
      const drafts = await database.query.tournamentDraftMatches.findMany({
        where: eq(tournamentDraftMatches.gameId, seeded.gameId),
      });
      expect(drafts).toHaveLength(0);
      expect(
        jobs.added.filter((job) => job.name === "match.score-stands"),
      ).toEqual([]);
    });
  });
});

async function postEveryRound(
  database: TestDatabase,
  seeded: { gameId: string; owner: { id: string } },
) {
  const generated = await generateRounds(database, {
    gameId: seeded.gameId,
    organizerUserId: seeded.owner.id,
    scope: "all",
  });
  await postRounds(database, {
    gameId: seeded.gameId,
    organizerUserId: seeded.owner.id,
    roundNumbers: generated.roundNumbers,
  });
}

describe("the Court of a Round's Matches", () => {
  recordJobs();

  const courtsOf = (
    round:
      | Awaited<ReturnType<typeof tournamentRounds>>["rounds"][number]
      | undefined,
  ) =>
    round?.matches.map((match) => ({
      courtNumber: match.courtNumber,
      courtName: match.courtName,
    }));

  it("reads Court 1, Court 2 when the Social names no Court", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database, {
        venueCourts: [],
        matchMinutes: null,
      });
      await generateRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        scope: "all",
      });
      const numbered = [
        { courtNumber: 1, courtName: "Court 1" },
        { courtNumber: 2, courtName: "Court 2" },
      ];
      const drafted = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(drafted).toMatchObject({ courtCount: 2, matchMinutes: null });
      expect(drafted.rounds[0]?.state).toBe("draft");
      expect(drafted.rounds[0]?.courts).toEqual(numbered);
      expect(courtsOf(drafted.rounds[0])).toEqual(numbered);

      await postRounds(database, {
        gameId: seeded.gameId,
        organizerUserId: seeded.owner.id,
        roundNumbers: [1],
      });
      const rows = await poolMatches(database, seeded.gameId);
      expect(
        rows
          .map((row) => ({
            courtNumber: row.courtNumber,
            courtId: row.courtId,
            startTime: row.startTime,
          }))
          .sort((left, right) => left.courtNumber! - right.courtNumber!),
      ).toEqual([
        { courtNumber: 1, courtId: null, startTime: null },
        { courtNumber: 2, courtId: null, startTime: null },
      ]);
      const posted = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.players[0]!.id,
      });
      expect(courtsOf(posted.rounds[0])).toEqual(numbered);
    });
  });

  it("reads a named Court by its name, a numbered one as set on the day, and the rest as next free", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database, {
        teamCount: 8,
        venueCourts: ["Centre", "East", "West"],
        namedCourts: ["Centre"],
      });
      await postEveryRound(database, seeded);
      const centre = await database.query.courts.findFirst({
        where: and(
          eq(courts.venueId, seeded.venueId),
          eq(courts.name, "Centre"),
        ),
      });
      const rows = await poolMatches(database, seeded.gameId);
      expect(
        rows
          .filter((row) => row.roundNumber === 1)
          .map((row) => [row.courtNumber, row.courtId])
          .sort(
            ([left], [right]) =>
              (Number(left) || Number.MAX_SAFE_INTEGER) -
              (Number(right) || Number.MAX_SAFE_INTEGER),
          ),
      ).toEqual([
        [1, centre?.id],
        [2, null],
        [3, null],
        [null, null],
      ]);
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(view.courtCount).toBe(3);
      expect(view.matchMinutes).toBe(30);
      for (const round of view.rounds) {
        expect(courtsOf(round)).toEqual([
          { courtNumber: 1, courtName: "Centre" },
          { courtNumber: 2, courtName: "Court set on the day" },
          { courtNumber: 3, courtName: "Court set on the day" },
          { courtNumber: null, courtName: "Next free court" },
        ]);
        expect(round.matches.map((match) => match.position)).toEqual([
          0, 1, 2, 3,
        ]);
      }
    });
  });

  it("reads every Court by its name when every Court is named", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await postEveryRound(database, seeded);
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(courtsOf(view.rounds[0])).toEqual([
        { courtNumber: 1, courtName: "Court 1" },
        { courtNumber: 2, courtName: "Court 2" },
      ]);
    });
  });
});

describe("the Round on court", () => {
  recordJobs();

  const statesOf = (view: Awaited<ReturnType<typeof tournamentRounds>>) =>
    view.rounds.map((round) => round.matches.map((match) => match.state));

  it("keeps the next Round scheduled until every Match of the Round before it is settled", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await postEveryRound(database, seeded);
      const read = () =>
        tournamentRounds(database, {
          gameId: seeded.gameId,
          userId: seeded.owner.id,
        });
      const start = await read();
      expect(statesOf(start)).toEqual([
        ["on_court", "on_court"],
        ["scheduled", "scheduled"],
        ["scheduled", "scheduled"],
      ]);
      expect(start.rounds.map((round) => round.state)).toEqual([
        "on_court",
        "scheduled",
        "scheduled",
      ]);
      expect(start.currentRoundNumber).toBe(1);

      const [first, second] = start.rounds[0]!.matches;
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId: first!.matchId!,
        userId: seeded.owner.id,
        slot1GamesWon: 6,
        slot2GamesWon: 3,
      });
      expect(statesOf(await read())).toEqual([
        ["confirmed", "on_court"],
        ["scheduled", "scheduled"],
        ["scheduled", "scheduled"],
      ]);

      await markMatchNotFinished(database, {
        gameId: seeded.gameId,
        matchId: second!.matchId!,
        userId: seeded.owner.id,
      });
      const next = await read();
      expect(statesOf(next)).toEqual([
        ["confirmed", "not_finished"],
        ["on_court", "on_court"],
        ["scheduled", "scheduled"],
      ]);
      expect(next.currentRoundNumber).toBe(2);
    });
  });

  it("shows every Match as scheduled, with no score to enter, before the Social's window starts", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await postEveryRound(database, seeded);
      const before = new Date(WINDOW_START.getTime() - 60 * 60 * 1000);
      for (const userId of [seeded.owner.id, seeded.players[0]!.id]) {
        const view = await tournamentRounds(database, {
          gameId: seeded.gameId,
          userId,
          now: before,
        });
        const all = view.rounds.flatMap((round) => round.matches);
        expect(all).toHaveLength(6);
        expect(all.every((match) => match.state === "scheduled")).toBe(true);
        expect(all.every((match) => !match.canEnterScore)).toBe(true);
        expect(all.every((match) => !match.canMarkNotFinished)).toBe(true);
      }
    });
  });

  it("lets a seated player enter the score of a scheduled Match of a later Round once the Social has started", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await postEveryRound(database, seeded);
      const player = seeded.players[0]!;
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: player.id,
      });
      const later = view.rounds[1]!.matches;
      const mine = later.find((match) => match.viewerSlot != null)!;
      const theirs = later.find((match) => match.viewerSlot == null)!;
      expect(mine).toMatchObject({ state: "scheduled", canEnterScore: true });
      expect(theirs).toMatchObject({
        state: "scheduled",
        canEnterScore: false,
      });

      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId: mine.matchId!,
        userId: player.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });
      const after = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: player.id,
      });
      expect(
        after.rounds[1]!.matches.find(
          (match) => match.matchId === mine.matchId,
        ),
      ).toMatchObject({
        state: "confirmed",
        slot1GamesWon: 6,
        slot2GamesWon: 4,
        standsAt: null,
        canEnterScore: false,
        canConfirm: false,
      });
      expect(after.rounds[0]!.matches.map((match) => match.state)).toEqual([
        "on_court",
        "on_court",
      ]);
      expect(after.currentRoundNumber).toBe(1);
    });
  });

  it("lets the Organizer enter the score of any scheduled Match once the Social has started", async () => {
    await withDb(async (database) => {
      const seeded = await seedPostedDraw(database);
      await postEveryRound(database, seeded);
      const view = await tournamentRounds(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(
        view.rounds
          .flatMap((round) => round.matches)
          .every((match) => match.canEnterScore),
      ).toBe(true);
    });
  });
});

async function postedRound1(database: TestDatabase) {
  const seeded = await seedPostedDraw(database);
  await generateRounds(database, {
    gameId: seeded.gameId,
    organizerUserId: seeded.owner.id,
    scope: "all",
  });
  await postRounds(database, {
    gameId: seeded.gameId,
    organizerUserId: seeded.owner.id,
    roundNumbers: [1],
  });
  const view = await tournamentRounds(database, {
    gameId: seeded.gameId,
    userId: seeded.players[0]!.id,
  });
  const match = view.rounds[0]!.matches.find((row) => row.viewerSlot != null)!;
  const teamOf = new Map(view.teams.map((team) => [team.gameTeamId, team]));
  const mine =
    match.viewerSlot === 1 ? match.slot1GameTeamId : match.slot2GameTeamId;
  const theirs =
    match.viewerSlot === 1 ? match.slot2GameTeamId : match.slot1GameTeamId;
  return {
    ...seeded,
    match,
    viewerSlot: match.viewerSlot!,
    teammate: teamOf
      .get(mine)!
      .members.find((m) => m.id !== seeded.players[0]!.id)!,
    opponent: teamOf.get(theirs)!.members[0]!,
  };
}

describe("tournament scores", () => {
  const jobs = recordJobs();

  async function statusOf(database: TestDatabase, matchId: string) {
    const row = await database.query.matches.findFirst({
      where: eq(matches.id, matchId),
      columns: { status: true },
    });
    return row?.status;
  }

  async function gamesOf(database: TestDatabase, matchId: string) {
    const sets = await database.query.matchSets.findMany({
      where: eq(matchSets.matchId, matchId),
    });
    return sets.map((set) => [set.slot1GamesWon, set.slot2GamesWon]);
  }

  async function confirmationsOf(database: TestDatabase, matchId: string) {
    const rows = await database.query.matchResultConfirmations.findMany({
      where: eq(matchResultConfirmations.matchId, matchId),
    });
    return rows.map((row) => [row.userId, row.confirmedAt]);
  }

  async function roundsRow(
    database: TestDatabase,
    seeded: { gameId: string; match: { matchId: string | null } },
    userId: string,
  ) {
    const view = await tournamentRounds(database, {
      gameId: seeded.gameId,
      userId,
    });
    return view.rounds[0]!.matches.find(
      (match) => match.matchId === seeded.match.matchId,
    )!;
  }

  /**
   * A score as it waited before ADR-0123: entered by a seated player, its
   * Match still pending. No door leaves a tournament Match like this now.
   */
  async function insertWaitingScore(
    database: TestDatabase,
    matchId: string,
    userId: string,
  ) {
    await database
      .insert(matchSets)
      .values({ matchId, setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 4 });
    await database
      .insert(matchResultConfirmations)
      .values({ matchId, userId, confirmedAt: NOW });
  }

  it("completes on a seated player's entry, with no Job queued and nobody asked to confirm", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const enterer = seeded.players[0]!;
      const matchId = seeded.match.matchId!;
      const entered = await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: enterer.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });

      expect(entered).toEqual({ ok: true, final: true });
      expect(await statusOf(database, matchId)).toBe("completed");
      expect(await confirmationsOf(database, matchId)).toEqual([
        [enterer.id, NOW],
      ]);
      expect(jobs.added.map((job) => job.key)).not.toContain(
        scoreStandsJobKey(matchId),
      );
      expect(
        await database.query.notifications.findMany({
          where: eq(notifications.type, "match_score_to_confirm"),
        }),
      ).toEqual([]);

      expect(
        await roundsRow(database, seeded, seeded.opponent.id),
      ).toMatchObject({
        state: "confirmed",
        slot1GamesWon: 6,
        slot2GamesWon: 4,
        enteredBySlot: null,
        enteredByName: null,
        standsAt: null,
        canEnterScore: false,
        canConfirm: false,
        canMarkNotFinished: false,
      });
      const tables = await listPoolTables(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      expect(
        tables?.pools[0]?.rows.flatMap((row) =>
          row.played ? [row.points] : [],
        ),
      ).toEqual([3, 0]);

      for (const userId of [seeded.teammate.id, seeded.opponent.id]) {
        await expect(
          confirmMatchResult(database, {
            gameId: seeded.gameId,
            matchId,
            userId,
          }),
        ).resolves.toEqual({ ok: true });
      }
      expect(await confirmationsOf(database, matchId)).toEqual([
        [enterer.id, NOW],
      ]);
    });
  });

  it("refuses the other team's score over an entered one, and takes the Organizer's correction", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const matchId = seeded.match.matchId!;
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });

      await expect(
        enterTournamentScore(database, {
          gameId: seeded.gameId,
          matchId,
          userId: seeded.opponent.id,
          slot1GamesWon: 5,
          slot2GamesWon: 5,
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: messagesFor("en").tournament.errors.scoreConfirmed,
      });
      expect(await statusOf(database, matchId)).toBe("completed");
      expect(await gamesOf(database, matchId)).toEqual([[6, 4]]);

      await expect(
        enterTournamentScore(database, {
          gameId: seeded.gameId,
          matchId,
          userId: seeded.owner.id,
          slot1GamesWon: 5,
          slot2GamesWon: 5,
        }),
      ).resolves.toEqual({ ok: true, final: true });
      expect(await statusOf(database, matchId)).toBe("completed");
      expect(await gamesOf(database, matchId)).toEqual([[5, 5]]);

      const tables = await listPoolTables(database, {
        gameId: seeded.gameId,
        userId: seeded.owner.id,
      });
      const points = tables?.pools[0]?.rows.map((row) => row.points);
      expect(points?.filter((value) => value === 1)).toHaveLength(2);
      expect(tables?.finished).toBe(false);
    });
  });

  it("completes a score left waiting from before, as soon as its queued Job wakes", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const enterer = seeded.players[0]!;
      const matchId = seeded.match.matchId!;
      await insertWaitingScore(database, matchId, enterer.id);
      expect(
        await roundsRow(database, seeded, seeded.opponent.id),
      ).toMatchObject({
        state: "awaiting_confirmation",
        enteredBySlot: seeded.viewerSlot,
        enteredByName: enterer.name,
        canConfirm: true,
      });

      await scoreStands(database as unknown as Db, { matchId });

      expect(await statusOf(database, matchId)).toBe("completed");
      expect(
        await roundsRow(database, seeded, seeded.opponent.id),
      ).toMatchObject({
        state: "confirmed",
        canConfirm: false,
        standsAt: null,
      });
    });
  });

  it("leaves an entered score as it was when its own team taps confirm or a queued Job wakes", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const matchId = seeded.match.matchId!;
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });
      vi.setSystemTime(new Date(NOW.getTime() + 5 * 60 * 1000));
      try {
        for (const userId of [seeded.players[0]!.id, seeded.teammate.id]) {
          await expect(
            confirmMatchResult(database, {
              gameId: seeded.gameId,
              matchId,
              userId,
            }),
          ).resolves.toEqual({ ok: true });
        }
        await scoreStands(database as unknown as Db, { matchId });
      } finally {
        vi.setSystemTime(NOW);
      }

      expect(await confirmationsOf(database, matchId)).toEqual([
        [seeded.players[0]!.id, NOW],
      ]);
      const match = await database.query.matches.findFirst({
        where: eq(matches.id, matchId),
      });
      expect(match).toMatchObject({ status: "completed", completedAt: NOW });
    });
  });

  it("keeps a tournament score off the generic Set doors", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const matchId = seeded.match.matchId!;
      await expect(
        addSet(database, {
          gameId: seeded.gameId,
          matchId,
          userId: seeded.owner.id,
        }),
      ).rejects.toThrow("Enter a Social score with enterTournamentScore");
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });
      const [set] = await database.query.matchSets.findMany({
        where: eq(matchSets.matchId, matchId),
      });
      await expect(
        scoreSet(database, {
          gameId: seeded.gameId,
          matchId,
          setId: set!.id,
          userId: seeded.opponent.id,
          slot1GamesWon: 0,
          slot2GamesWon: 6,
        }),
      ).rejects.toThrow("Enter a Social score with enterTournamentScore");
      await expect(
        removeSet(database, {
          gameId: seeded.gameId,
          matchId,
          setId: set!.id,
          userId: seeded.opponent.id,
        }),
      ).rejects.toThrow("Enter a Social score with enterTournamentScore");
    });
  });

  it("takes an Organizer's score as final and lets them change a confirmed one", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId: seeded.match.matchId!,
        userId: seeded.owner.id,
        slot1GamesWon: 6,
        slot2GamesWon: 3,
      });
      const first = await database.query.matches.findFirst({
        where: eq(matches.id, seeded.match.matchId!),
      });
      expect(first?.status).toBe("completed");

      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId: seeded.match.matchId!,
        userId: seeded.owner.id,
        slot1GamesWon: 3,
        slot2GamesWon: 6,
      });
      const sets = await database.query.matchSets.findMany();
      expect(sets.map((set) => [set.slot1GamesWon, set.slot2GamesWon])).toEqual(
        [[3, 6]],
      );
    });
  });

  it("takes the score of an Organizer playing in the Match as final", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const game = await database.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      await database
        .update(groups)
        .set({ createdBy: seeded.players[0]!.id })
        .where(eq(groups.id, game!.groupId!));

      const result = await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId: seeded.match.matchId!,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 6,
        slot2GamesWon: 3,
      });

      expect(result.final).toBe(true);
      const match = await database.query.matches.findFirst({
        where: eq(matches.id, seeded.match.matchId!),
      });
      expect(match?.status).toBe("completed");
      expect(jobs.added.map((job) => job.key)).not.toContain(
        scoreStandsJobKey(seeded.match.matchId!),
      );
    });
  });

  it("lets an Organizer playing in the Match confirm a score they reopened as wrong", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const organizer = seeded.players[0]!;
      const matchId = seeded.match.matchId!;
      const game = await database.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      await database
        .update(groups)
        .set({ createdBy: organizer.id })
        .where(eq(groups.id, game!.groupId!));
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.teammate.id,
        slot1GamesWon: 6,
        slot2GamesWon: 3,
      });
      expect(await roundsRow(database, seeded, organizer.id)).toMatchObject({
        state: "confirmed",
        canConfirm: false,
        canEnterScore: true,
      });

      await reportWrongScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: organizer.id,
      });

      expect(await roundsRow(database, seeded, organizer.id)).toMatchObject({
        state: "awaiting_confirmation",
        slot1GamesWon: 6,
        slot2GamesWon: 3,
        enteredBySlot: null,
        standsAt: null,
        canConfirm: true,
      });
      expect(await confirmationsOf(database, matchId)).toEqual([]);
      // Nobody stands behind a reopened score, so a Job queued for it completes nothing.
      await scoreStands(database as unknown as Db, { matchId });
      expect(await statusOf(database, matchId)).toBe("pending");

      await confirmMatchResult(database, {
        gameId: seeded.gameId,
        matchId,
        userId: organizer.id,
      });
      expect(await statusOf(database, matchId)).toBe("completed");
      expect(await confirmationsOf(database, matchId)).toEqual([
        [organizer.id, NOW],
      ]);
    });
  });

  it("refuses to mark a Match not finished once its score is entered", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const matchId = seeded.match.matchId!;
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 2,
        slot2GamesWon: 1,
      });

      for (const userId of [seeded.opponent.id, seeded.owner.id]) {
        expect(
          (await roundsRow(database, seeded, userId)).canMarkNotFinished,
        ).toBe(false);
        await expect(
          markMatchNotFinished(database, {
            gameId: seeded.gameId,
            matchId,
            userId,
          }),
        ).rejects.toMatchObject({
          code: "FORBIDDEN",
          message: messagesFor("en").tournament.errors.notFinishedInPlay,
        });
      }
      expect(await statusOf(database, matchId)).toBe("completed");
      expect(await gamesOf(database, matchId)).toEqual([[2, 1]]);
    });
  });

  it("marks a Match reopened as wrong not finished, clearing its score until a new one", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const matchId = seeded.match.matchId!;
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 2,
        slot2GamesWon: 1,
      });
      await reportWrongScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.owner.id,
      });
      expect(
        await roundsRow(database, seeded, seeded.opponent.id),
      ).toMatchObject({
        state: "awaiting_confirmation",
        slot1GamesWon: 2,
        slot2GamesWon: 1,
        canMarkNotFinished: true,
      });
      jobs.clear();

      await markMatchNotFinished(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.opponent.id,
      });

      expect(await roundsRow(database, seeded, seeded.owner.id)).toMatchObject({
        state: "not_finished",
        slot1GamesWon: null,
        slot2GamesWon: null,
      });
      expect(await statusOf(database, matchId)).toBe("pending");
      expect(jobs.removed).toContain(scoreStandsJobKey(matchId));
      const game = await database.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
      });
      expect(game?.drawPostedAt).not.toBeNull();

      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.opponent.id,
        slot1GamesWon: 4,
        slot2GamesWon: 6,
      });
      expect(await roundsRow(database, seeded, seeded.owner.id)).toMatchObject({
        state: "confirmed",
        slot1GamesWon: 4,
        slot2GamesWon: 6,
      });
    });
  });

  it("refuses a score from someone outside the Match", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const outsider = (
        await tournamentRounds(database, {
          gameId: seeded.gameId,
          userId: seeded.owner.id,
        })
      ).teams
        .flatMap((team) => team.members)
        .find(
          (member) =>
            ![seeded.players[0]!.id, seeded.teammate.id].includes(member.id) &&
            !(seeded.match.slot1GameTeamId === seeded.match.slot2GameTeamId),
        );
      const otherMatch = (await poolMatches(database, seeded.gameId)).find(
        (row) => row.id !== seeded.match.matchId,
      )!;
      await expect(
        enterTournamentScore(database, {
          gameId: seeded.gameId,
          matchId: otherMatch.id,
          userId: seeded.players[0]!.id,
          slot1GamesWon: 6,
          slot2GamesWon: 4,
        }),
      ).rejects.toThrow(
        "Only the two teams or an organizer can enter this score",
      );
      expect(outsider).toBeDefined();
    });
  });
});

describe("a Verifier on a tournament's Rounds (ADR-0072)", () => {
  recordJobs();

  it("opens the Rounds of a private tournament at their Venue and stamps a score reopened as wrong", async () => {
    await withDb(async (database) => {
      const seeded = await postedRound1(database);
      const game = await database.query.games.findFirst({
        where: eq(games.id, seeded.gameId),
        columns: { venueId: true },
      });
      const verifier = await insertUser(database, "Sara");
      await database.insert(venueVerifiers).values({
        venueId: game!.venueId,
        userId: verifier.id,
        kind: "referee",
      });
      const outsider = await insertUser(database, "Outsider");
      const matchId = seeded.match.matchId!;
      const stampable = async () => {
        const details = await gameById(database, {
          gameId: seeded.gameId,
          userId: verifier.id,
        });
        return details.matches.flatMap((match) =>
          match.canStamp ? [match.id] : [],
        );
      };
      await enterTournamentScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.players[0]!.id,
        slot1GamesWon: 6,
        slot2GamesWon: 4,
      });

      await expect(
        tournamentRounds(database, {
          gameId: seeded.gameId,
          userId: outsider.id,
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      const viewerMayOnlyRead = async () => {
        const view = await tournamentRounds(database, {
          gameId: seeded.gameId,
          userId: verifier.id,
        });
        return (
          !view.isOrganizer &&
          view.rounds
            .flatMap((round) => round.matches)
            .every(
              (match) =>
                match.viewerSlot === null &&
                !match.canEnterScore &&
                !match.canConfirm &&
                !match.canMarkNotFinished &&
                !match.canSwap,
            )
        );
      };
      expect(await viewerMayOnlyRead()).toBe(true);

      expect(await stampable()).toEqual([]);
      await expect(
        stampMatch(database, { matchId, userId: verifier.id }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: messagesFor("en").game.errors.matchCompleted,
      });

      await reportWrongScore(database, {
        gameId: seeded.gameId,
        matchId,
        userId: seeded.owner.id,
      });

      expect(await viewerMayOnlyRead()).toBe(true);
      expect(await stampable()).toEqual([matchId]);
      await expect(
        markMatchNotFinished(database, {
          gameId: seeded.gameId,
          matchId,
          userId: verifier.id,
        }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await stampMatch(database, { matchId, userId: verifier.id });
      const done = await database.query.matches.findFirst({
        where: eq(matches.id, matchId),
      });
      expect(done?.status).toBe("completed");
      expect(await stampable()).toEqual([]);
    });
  });
});
