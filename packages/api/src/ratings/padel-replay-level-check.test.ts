import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  levelCheckBallots,
  levelCheckResults,
  ratingReplayBackups,
  ratingReplayRuns,
  ratings,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import {
  initialRatingFromChoice,
  muFromBand,
  PADEL_DECLARED_START_PHI,
  type SelfDeclareChoice,
} from "@repo/domain/level";
import {
  storedBandFromDisplayLabel,
  type AssignableDisplayLevelBand,
} from "@repo/domain/level-bands";
import { padelCeilingMu } from "@repo/domain/level-ceiling";

import {
  settleLevelChecks,
  takeBackLevelChecks,
} from "#src/ratings/level-check";
import {
  levelCheckVerdictBands,
  padelReplayDifferences,
  replayPadelLedger,
  type PadelLedger,
  type ReplayLevelCheck,
} from "#src/ratings/padel-replay";
import {
  applyPadelReplay,
  backUpAndWrite,
} from "#src/ratings/padel-replay-apply";
import {
  dryRunPadelReplay,
  levelCheckRefusal,
} from "#src/ratings/padel-replay-dry-run";
import {
  asDb,
  at,
  insertUser,
  ratedMatch,
  readLedger,
  tableChecksums,
  world,
  writeHistory,
  type World,
} from "#src/ratings/padel-replay-history.test-support";
import { restorePadelReplay } from "#src/ratings/padel-replay-restore";
import { replayedRow, writtenObject } from "#src/ratings/padel-replay-tables";
import { selfDeclareRating } from "#src/routers/ratings/selfDeclare";

const CEILING_MU = padelCeilingMu(null);
const LEVEL_CHECK_REFUSED =
  "a Level check has settled, and the recalculation does not replay one";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
});

afterAll(() => {
  vi.useRealTimers();
});

async function withDb(run: (database: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

type Played = Awaited<ReturnType<typeof ratedMatch>>;
type Answer = [rater: string, ratee: string, band: AssignableDisplayLevelBand];

async function player(
  database: TestDatabase,
  name: string,
  choice: SelfDeclareChoice,
) {
  const userId = await insertUser(database, name);
  await selfDeclareRating(asDb(database), userId, "padel", choice);
  return userId;
}

/** A declaration above B- as the door recorded it before it stopped at the Level ceiling. */
async function declaredAboveCeiling(database: TestDatabase, name: string) {
  const userId = await insertUser(database, name);
  await database.insert(ratings).values({
    userId,
    sport: "padel",
    ...initialRatingFromChoice("B2", "padel"),
    declaredBand: "B2",
    selfDeclaredAt: new Date(),
  });
  return userId;
}

/** The answers as the Level check door stores them, settled by the live writer at `when`. */
async function settleCheck(
  database: TestDatabase,
  played: Played,
  answers: Answer[],
  when: Date,
) {
  vi.setSystemTime(when);
  await database.insert(levelCheckBallots).values(
    answers.map(([raterUserId, rateeUserId, band]) => ({
      matchId: played.match.id,
      raterUserId,
      rateeUserId,
      band: storedBandFromDisplayLabel(band),
    })),
  );
  return settleLevelChecks(asDb(database), {
    match: played.match,
    game: played.game,
    now: when,
  });
}

function checkOf(ledger: PadelLedger, matchId: string, userId: string) {
  const check = ledger.levelChecks?.find(
    (row) => row.matchId === matchId && row.userId === userId,
  );
  if (!check) {
    throw new Error(`No Level check for ${userId} on ${matchId}`);
  }
  return check;
}

function eventOf(ledger: PadelLedger, matchId: string, userId: string) {
  const event = ledger.events.find(
    (row) => row.matchId === matchId && row.userId === userId,
  );
  if (!event) {
    throw new Error(`No event for ${userId} on ${matchId}`);
  }
  return event;
}

/**
 * The live writers' history: three Matches of the same four players, each of
 * the first two followed by its Level check as the Rating window settles it.
 * The first check moves one player, agrees with another on a verdict split
 * across C and C+, and holds a B- at the ceiling. With `takeBackFirst`, the
 * live writer takes the first check back before anything rates on top.
 */
async function checkedHistory(
  database: TestDatabase,
  options: { takeBackFirst?: boolean; w?: World } = {},
) {
  vi.setSystemTime(at(-1));
  const w = options.w ?? (await world(database));
  const bea = await player(database, "bea", "B3");
  const cal = await player(database, "cal", "C1");
  const cid = await player(database, "cid", "C2");
  const dan = await player(database, "dan", "C2");

  const first = await ratedMatch(database, w, {
    where: "club",
    slot1: [bea, cal],
    slot2: [cid, dan],
    outcome: "slot1",
    when: at(1),
  });
  await settleCheck(
    database,
    first,
    [
      [bea, cid, "C+"],
      [cal, cid, "C+"],
      [bea, dan, "C"],
      [cal, dan, "C+"],
      [cid, bea, "A"],
      [dan, bea, "A"],
      [cid, cal, "C+"],
      [bea, cal, "C+"],
    ],
    at(2),
  );
  if (options.takeBackFirst) {
    vi.setSystemTime(at(2, 1));
    await takeBackLevelChecks(asDb(database), first.match.id, at(2, 1));
  }
  const second = await ratedMatch(database, w, {
    where: "loose",
    slot1: [bea, cal],
    slot2: [cid, dan],
    outcome: "slot2",
    when: at(3),
  });
  await settleCheck(
    database,
    second,
    [
      [bea, cid, "C"],
      [cal, cid, "C"],
      [cid, bea, "C+"],
      [dan, bea, "B-"],
    ],
    at(4),
  );
  const third = await ratedMatch(database, w, {
    where: "public",
    slot1: [bea, cid],
    slot2: [cal, dan],
    outcome: "slot1",
    when: at(5),
  });
  return { w, bea, cal, cid, dan, first, second, third };
}

describe("the recalculation's Level check unit", () => {
  it("reproduces what the live writers stored, under the rules they wrote it by and under the Declared band rules", async () => {
    await withDb(async (database) => {
      const h = await checkedHistory(database);
      const ledger = await readLedger(database);
      const firstMatch = h.first.match.id;

      expect(ledger.levelChecks).toHaveLength(6);
      expect(checkOf(ledger, firstMatch, h.cid)).toMatchObject({
        agreed: false,
        verdictLevelHundredths: 385,
      });
      const split = checkOf(ledger, firstMatch, h.dan);
      expect(levelCheckVerdictBands(split)).toEqual(["C", "C+"]);
      expect(split.agreed).toBe(true);
      const held = checkOf(ledger, firstMatch, h.bea);
      expect(held.ceilingPart).toBeLessThan(0);
      expect(held.muAfter).toBe(CEILING_MU);

      for (const rules of ["lower-band-ceiling", "declared-band"] as const) {
        const replay = replayPadelLedger(ledger, rules);
        expect(replay.levelChecks.size).toBe(6);
        expect(padelReplayDifferences(ledger, replay)).toEqual([]);
        expect(replay.anomalies).toEqual([]);
      }
    });
  });

  it("replays a check in its place, from the stored verdict, on the replayed Rating", async () => {
    await withDb(async (database) => {
      const h = await checkedHistory(database);
      const ledger = await readLedger(database);
      const replay = replayPadelLedger(ledger, "baseline");
      const check = checkOf(ledger, h.first.match.id, h.cid);
      const replayed = replay.levelChecks.get(check.id);
      const before = replay.events.get(
        eventOf(ledger, h.first.match.id, h.cid).id,
      );
      const after = replay.events.get(
        eventOf(ledger, h.second.match.id, h.cid).id,
      );

      expect(replayed?.muBefore).toBe(before?.muAfter);
      expect(replayed?.phiBefore).toBe(before?.phiAfter);
      expect(replayed?.muBefore).not.toBe(check.muBefore);
      expect(replayed?.muAfter).toBeGreaterThan(replayed?.muBefore ?? 0);
      expect(after?.muBefore).toBe(replayed?.muAfter);
      expect(after?.phiBefore).toBe(replayed?.phiAfter);
      expect(
        padelReplayDifferences(ledger, replay).some(
          (row) =>
            row.table === "level_check_results" && row.rowId === check.id,
        ),
      ).toBe(true);
    });
  });

  it("holds a check that agreed with a stored B and would lift the replayed B- past the ceiling, and moves no Level on one that now agrees", async () => {
    await withDb(async (database) => {
      vi.setSystemTime(at(-1));
      const w = await world(database);
      const ben = await declaredAboveCeiling(database, "ben");
      const bo = await declaredAboveCeiling(database, "bo");
      const cy = await player(database, "cy", "C1");
      const cat = await player(database, "cat", "C1");
      const played = await ratedMatch(database, w, {
        where: "club",
        slot1: [ben, bo],
        slot2: [cy, cat],
        outcome: "slot1",
        when: at(1),
      });
      await settleCheck(
        database,
        played,
        [
          [cy, ben, "B"],
          [cat, ben, "B"],
          [cy, bo, "B-"],
          [cat, bo, "B-"],
        ],
        at(2),
      );
      const ledger = await readLedger(database);
      const benCheck = checkOf(ledger, played.match.id, ben);
      const boCheck = checkOf(ledger, played.match.id, bo);
      expect(benCheck).toMatchObject({ agreed: true, levelBandBefore: "B2" });
      expect(benCheck.muAfter).toBe(benCheck.muBefore);
      expect(boCheck).toMatchObject({ agreed: false, levelBandBefore: "B2" });
      expect(boCheck.muAfter).toBeLessThan(boCheck.muBefore);

      const replay = replayPadelLedger(ledger, "lower-band-ceiling");
      const benReplayed = replay.levelChecks.get(benCheck.id);
      expect(benReplayed).toMatchObject({
        agreed: false,
        levelBandBefore: "B3",
        muBefore: CEILING_MU,
        muAfter: CEILING_MU,
      });
      expect(benReplayed?.ceilingPart).toBeLessThan(0);
      expect(benReplayed?.phiAfter).toBeLessThan(benReplayed?.phiBefore ?? 0);
      expect(replay.ratings.get(ben)).toMatchObject({
        mu: CEILING_MU,
        levelBand: "B3",
      });

      const boReplayed = replay.levelChecks.get(boCheck.id);
      expect(boReplayed).toMatchObject({
        agreed: true,
        levelBandBefore: "B3",
        ceilingPart: null,
      });
      expect(boReplayed?.muAfter).toBe(boReplayed?.muBefore);
      expect(replay.ratings.get(bo)?.mu).toBe(boReplayed?.muBefore);
    });
  });

  it("does not replay a held check the live writer took back, and re-applies no ceiling for it", async () => {
    await withDb(async (database) => {
      const h = await checkedHistory(database, { takeBackFirst: true });
      const ledger = await readLedger(database);
      expect(ledger.levelChecks).toHaveLength(2);
      expect(
        ledger.levelChecks?.some((row) => row.matchId === h.first.match.id),
      ).toBe(false);
      expect(eventOf(ledger, h.second.match.id, h.bea).muBefore).toBe(
        eventOf(ledger, h.first.match.id, h.bea).muAfter,
      );
      const replay = replayPadelLedger(ledger, "lower-band-ceiling");
      expect(padelReplayDifferences(ledger, replay)).toEqual([]);
    });
  });

  it("reproduces a disagreeing check on a verdict split across D and C-, whose Level has a third decimal", async () => {
    await withDb(async (database) => {
      vi.setSystemTime(at(-1));
      const w = await world(database);
      const dot = await player(database, "dot", "D1");
      const dev = await player(database, "dev", "D1");
      const cas = await player(database, "cas", "C3");
      const col = await player(database, "col", "C3");
      const played = await ratedMatch(database, w, {
        where: "club",
        slot1: [dot, dev],
        slot2: [cas, col],
        outcome: "slot2",
        when: at(1),
      });
      await settleCheck(
        database,
        played,
        [
          [cas, dot, "D"],
          [col, dot, "C-"],
        ],
        at(2),
      );
      await ratedMatch(database, w, {
        where: "club",
        slot1: [dot, cas],
        slot2: [dev, col],
        outcome: "slot1",
        when: at(3),
      });
      const ledger = await readLedger(database);
      const check = checkOf(ledger, played.match.id, dot);
      expect(levelCheckVerdictBands(check)).toEqual(["D", "C-"]);
      expect(check.agreed).toBe(false);
      expect(check.muAfter).not.toBe(check.muBefore);

      for (const rules of ["lower-band-ceiling", "declared-band"] as const) {
        const replay = replayPadelLedger(ledger, rules);
        expect(padelReplayDifferences(ledger, replay)).toEqual([]);
        expect(replay.anomalies).toEqual([]);
      }
    });
  });

  it("replays a check settled at the instant of a later Match after that Match, as the live writers wrote it", async () => {
    await withDb(async (database) => {
      vi.setSystemTime(at(-1));
      const w = await world(database);
      const [ana, abe, cal, cid] = [
        await player(database, "ana", "C2"),
        await player(database, "abe", "C2"),
        await player(database, "cal", "C2"),
        await player(database, "cid", "C2"),
      ];
      const first = await ratedMatch(database, w, {
        where: "club",
        slot1: [ana!, abe!],
        slot2: [cal!, cid!],
        outcome: "slot1",
        when: at(1),
      });
      const second = await ratedMatch(database, w, {
        where: "club",
        slot1: [ana!, cal!],
        slot2: [abe!, cid!],
        outcome: "slot1",
        when: at(3),
      });
      await settleCheck(
        database,
        first,
        [
          [ana!, cal!, "C+"],
          [abe!, cal!, "C+"],
        ],
        at(3),
      );
      const ledger = await readLedger(database);
      const check = checkOf(ledger, first.match.id, cal!);
      expect(check.createdAt).toEqual(
        eventOf(ledger, second.match.id, cal!).createdAt,
      );
      expect(check.muBefore).toBe(
        eventOf(ledger, second.match.id, cal!).muAfter,
      );

      const replay = replayPadelLedger(ledger, "lower-band-ceiling");
      expect(padelReplayDifferences(ledger, replay)).toEqual([]);
      expect(replay.levelChecks.get(check.id)?.muBefore).toBe(
        replay.events.get(eventOf(ledger, second.match.id, cal!).id)?.muAfter,
      );
    });
  });
});

/** A hand-written ledger: one player declared at `declared`, with one Level check on a verdict of C+. */
function checkedLedger(args: {
  declared: "C2" | "C1" | "B3";
  stored: Pick<ReplayLevelCheck, "agreed" | "levelBandBefore" | "muAfter">;
}): { ledger: PadelLedger; check: ReplayLevelCheck } {
  const declaredAt = new Date("2026-06-01T18:00:00Z");
  const mu = muFromBand(args.declared);
  const phi = PADEL_DECLARED_START_PHI[args.declared];
  const check: ReplayLevelCheck = {
    id: "check-1",
    userId: "player",
    sport: "padel",
    matchId: "match-1",
    verdictLevelHundredths: 385,
    ballotsCounted: 2,
    weight: 1,
    muBefore: mu,
    phiBefore: phi,
    phiAfter: phi - 10,
    ceilingPart: null,
    answers: ["C+", "C+"],
    createdAt: new Date("2026-06-03T18:00:00Z"),
    ...args.stored,
  };
  return {
    check,
    ledger: {
      ratings: [
        {
          userId: "player",
          sport: "padel",
          mu,
          phi,
          sigma: 0.06,
          levelBand: args.declared,
          declaredBand: args.declared,
          ceilingBand: null,
          selfDeclaredAt: declaredAt,
          lastRatedAt: null,
          createdAt: declaredAt,
        },
      ],
      events: [],
      overrides: [],
      awards: [],
      levelChecks: [check],
      matches: [],
      kingGames: [],
      players: [
        { id: "player", name: "Player", guest: false, accountHolder: true },
      ],
    },
  };
}

describe("a Level check read again against the replayed band", () => {
  it("moves the Level when a check that agreed with the stored band no longer agrees with the replayed one", () => {
    const { ledger, check } = checkedLedger({
      declared: "C2",
      stored: {
        agreed: true,
        levelBandBefore: "C1",
        muAfter: muFromBand("C2"),
      },
    });
    const replay = replayPadelLedger(ledger, "declared-band");
    const replayed = replay.levelChecks.get(check.id);
    expect(replayed?.agreed).toBe(false);
    expect(replayed?.levelBandBefore).toBe("C2");
    expect(replayed?.muAfter).toBeGreaterThan(muFromBand("C2"));
    expect(replay.ratings.get("player")?.mu).toBe(replayed?.muAfter);
    expect(padelReplayDifferences(ledger, replay)).toContainEqual({
      table: "level_check_results",
      rowId: check.id,
      columns: expect.arrayContaining(["agreed", "muAfter", "levelBandBefore"]),
    });
  });

  it("moves no Level when a check that disagreed with the stored band agrees with the replayed one", () => {
    const { ledger, check } = checkedLedger({
      declared: "C1",
      stored: {
        agreed: false,
        levelBandBefore: "C2",
        muAfter: muFromBand("C1") + 40,
      },
    });
    const replay = replayPadelLedger(ledger, "declared-band");
    const replayed = replay.levelChecks.get(check.id);
    expect(replayed?.agreed).toBe(true);
    expect(replayed?.muAfter).toBe(muFromBand("C1"));
    expect(replayed?.phiAfter).toBeLessThan(replayed?.phiBefore ?? 0);
    expect(replay.ratings.get("player")).toMatchObject({
      mu: muFromBand("C1"),
      levelBand: "C1",
    });
  });

  it("carries over a check whose answers no longer give its verdict", () => {
    const { ledger, check } = checkedLedger({
      declared: "C2",
      stored: {
        agreed: false,
        levelBandBefore: "C2",
        muAfter: muFromBand("C2") + 50,
      },
    });
    const replay = replayPadelLedger(
      { ...ledger, levelChecks: [{ ...check, answers: ["B", "B"] }] },
      "declared-band",
    );
    expect(replay.levelChecks.get(check.id)).toMatchObject({
      agreed: false,
      muAfter: muFromBand("C2") + 50,
    });
    expect(replay.anomalies.map((row) => row.rule)).toEqual(["carried-over"]);
  });

  it("names what the ceiling kept out of a carried-over check it holds", () => {
    const start = muFromBand("B3");
    const { ledger, check } = checkedLedger({
      declared: "B3",
      stored: { agreed: false, levelBandBefore: "B3", muAfter: start + 200 },
    });
    const replay = replayPadelLedger(
      { ...ledger, levelChecks: [{ ...check, answers: ["A", "A"] }] },
      "lower-band-ceiling",
    );
    expect(replay.levelChecks.get(check.id)).toMatchObject({
      muAfter: CEILING_MU,
      ceilingPart: CEILING_MU - (start + 200),
    });
    expect(replay.anomalies.map((row) => row.rule)).toEqual(["carried-over"]);
  });
});

describe("reading a verdict's bands back from its answers", () => {
  it.each([
    [["C", "C+", "C+"], 385, ["C+"]],
    [["C", "C+"], 350, ["C", "C+"]],
    [["C-", "C+"], 315, ["C-", "C+"]],
    [["C-", "C", "C+"], 315, ["C"]],
    [["C-", "C", "C+"], 350, ["C", "C+"]],
    [["D", "D+", "A"], 175, ["D+"]],
    [["D", "D+"], 123, ["D", "D+"]],
    [["D", "C-"], 158, ["D", "C-"]],
  ] as const)(
    "reads %j with a verdict of %d as %j",
    (answers, hundredths, bands) => {
      expect(
        levelCheckVerdictBands({
          answers: [...answers],
          verdictLevelHundredths: hundredths,
        }),
      ).toEqual(bands);
    },
  );

  it("reads nothing when no picked band or pair of neighbouring picks gives the verdict", () => {
    expect(
      levelCheckVerdictBands({
        answers: ["C", "C"],
        verdictLevelHundredths: 385,
      }),
    ).toBeNull();
  });
});

describe("the command with settled Level checks", () => {
  it("dry-runs under the new rules, writing nothing, while the apply and the restore of an earlier rule set's run still refuse", async () => {
    await withDb(async (database) => {
      const { w } = await writeHistory(database, "before-declared-band");
      vi.setSystemTime(at(60));
      const applied = await applyPadelReplay(asDb(database), {
        host: "pglite",
        carryUnplaced: true,
        now: at(60),
      });
      if (applied.kind !== "applied") {
        throw new Error(`Expected an applied run, got ${applied.kind}`);
      }
      await checkedHistory(database, { w });

      expect(await levelCheckRefusal(asDb(database))).toBe(LEVEL_CHECK_REFUSED);
      expect(await levelCheckRefusal(asDb(database), "declared-band")).toBe(
        LEVEL_CHECK_REFUSED,
      );
      expect(
        await levelCheckRefusal(asDb(database), "lower-band-ceiling"),
      ).toBeNull();

      const before = await tableChecksums(database);
      const report = await dryRunPadelReplay(asDb(database), {
        host: "pglite",
        now: at(70),
      });
      expect(report.rules).toBe("lower-band-ceiling");
      expect(report.counts.levelChecks).toBe(6);
      expect(await tableChecksums(database)).toEqual(before);

      expect(
        await applyPadelReplay(asDb(database), {
          host: "pglite",
          carryUnplaced: true,
          now: at(70),
        }),
      ).toMatchObject({ kind: "refused", reason: LEVEL_CHECK_REFUSED });
      expect(
        await restorePadelReplay(asDb(database), { runId: applied.runId }),
      ).toEqual({ kind: "refused", reason: LEVEL_CHECK_REFUSED });
      expect(await tableChecksums(database)).toEqual(before);
    });
  });

  it("restores a Level check result a run under the new rules wrote, and refuses once it changed after the run", async () => {
    for (const changedSince of [false, true]) {
      await withDb(async (database) => {
        const h = await checkedHistory(database);
        const check = checkOf(
          await readLedger(database),
          h.first.match.id,
          h.cid,
        );
        const original = await rowJson(database, check.id);
        const ledger = await readLedger(database);
        const [run] = await database
          .insert(ratingReplayRuns)
          .values({
            appliedAt: at(10),
            rules: "lower-band-ceiling",
            summary: {
              changed: {
                ratings: 0,
                rating_events: 0,
                king_place_awards: 0,
                level_overrides: 0,
                level_check_results: 1,
              },
              ledger: {
                events: ledger.events.length,
                overrides: ledger.overrides.length,
                awards: ledger.awards.length,
                levelChecks: ledger.levelChecks?.length ?? 0,
              },
              carriedUnplaced: 0,
            },
          })
          .returning({ id: ratingReplayRuns.id });
        await database
          .update(levelCheckResults)
          .set({
            agreed: !check.agreed,
            muAfter: check.muAfter + 1,
            ceilingPart: -1,
          })
          .where(eq(levelCheckResults.id, check.id));
        await database.execute(sql`
          insert into ${ratingReplayBackups} (run_id, table_name, row_id, row, written)
          select ${run!.id}::uuid, 'level_check_results', t.id, ${original}::jsonb,
            ${writtenObject("level_check_results", "t")}
          from level_check_results as t where t.id = ${check.id}
        `);
        if (changedSince) {
          await database
            .update(levelCheckResults)
            .set({ phiAfter: check.phiAfter + 1 })
            .where(eq(levelCheckResults.id, check.id));
        }

        const restored = await restorePadelReplay(asDb(database), {
          runId: run!.id,
        });
        if (changedSince) {
          expect(restored).toEqual({
            kind: "refused",
            reason: "1 level_check_results rows the run wrote changed after it",
          });
          return;
        }
        expect(restored).toEqual({
          kind: "restored",
          restored: {
            ratings: 0,
            rating_events: 0,
            king_place_awards: 0,
            level_overrides: 0,
            level_check_results: 1,
          },
        });
        expect(await rowJson(database, check.id)).toBe(original);
      });
    }
  });

  it.each(["settled", "taken back"] as const)(
    "refuses to restore a run under the new rules once a Level check was %s after it",
    async (change) => {
      await withDb(async (database) => {
        const h = await checkedHistory(database);
        const ledger = await readLedger(database);
        const [run] = await database
          .insert(ratingReplayRuns)
          .values({
            appliedAt: at(10),
            rules: "lower-band-ceiling",
            summary: {
              changed: {
                ratings: 0,
                rating_events: 0,
                king_place_awards: 0,
                level_overrides: 0,
                level_check_results: 0,
              },
              ledger: {
                events: ledger.events.length,
                overrides: ledger.overrides.length,
                awards: ledger.awards.length,
                levelChecks: ledger.levelChecks?.length ?? 0,
              },
              carriedUnplaced: 0,
            },
          })
          .returning({ id: ratingReplayRuns.id });
        if (change === "settled") {
          await settleCheck(
            database,
            h.third,
            [
              [h.cal, h.bea, "B-"],
              [h.dan, h.bea, "B-"],
            ],
            at(11),
          );
        } else {
          vi.setSystemTime(at(11));
          await takeBackLevelChecks(asDb(database), h.second.match.id, at(11));
        }
        expect(
          await restorePadelReplay(asDb(database), { runId: run!.id }),
        ).toEqual({
          kind: "refused",
          reason:
            "a padel Rated Match, Level override, Place award or Level check was written or removed after the run",
        });
        expect(
          await database.$count(
            ratingReplayRuns,
            eq(ratingReplayRuns.id, run!.id),
          ),
        ).toBe(1);
      });
    },
  );

  it("backs up and writes a replayed Level check result as the apply does, and restores it byte for byte", async () => {
    await withDb(async (database) => {
      const h = await checkedHistory(database);
      const ledger = await readLedger(database);
      const check = checkOf(ledger, h.first.match.id, h.bea);
      const original = await rowJson(database, check.id);
      const replay = replayPadelLedger(ledger, "baseline");
      const replayed = replay.levelChecks.get(check.id);
      const written = {
        ...replayed!,
        agreed: !check.agreed,
        muBefore: check.muBefore - 0.123456789,
      };
      replay.levelChecks.set(check.id, written);
      const [run] = await database
        .insert(ratingReplayRuns)
        .values({
          appliedAt: at(10),
          rules: "lower-band-ceiling",
          summary: {
            changed: {
              ratings: 0,
              rating_events: 0,
              king_place_awards: 0,
              level_overrides: 0,
              level_check_results: 1,
            },
            ledger: {
              events: ledger.events.length,
              overrides: ledger.overrides.length,
              awards: ledger.awards.length,
              levelChecks: ledger.levelChecks?.length ?? 0,
            },
            carriedUnplaced: 0,
          },
        })
        .returning({ id: ratingReplayRuns.id });
      await database.transaction((tx) =>
        backUpAndWrite(tx as unknown as Parameters<typeof backUpAndWrite>[0], {
          runId: run!.id,
          table: "level_check_results",
          rows: [replayedRow("level_check_results", check.id, replay, at(10))],
        }),
      );

      const stored = await database.query.levelCheckResults.findFirst({
        where: eq(levelCheckResults.id, check.id),
      });
      expect(stored).toMatchObject({
        agreed: written.agreed,
        muBefore: written.muBefore,
        phiBefore: written.phiBefore,
        muAfter: written.muAfter,
        phiAfter: written.phiAfter,
        ceilingPart: written.ceilingPart,
        levelBandBefore: written.levelBandBefore,
        verdictLevelHundredths: check.verdictLevelHundredths,
        weight: check.weight,
      });
      const [backup] = await database
        .select()
        .from(ratingReplayBackups)
        .where(eq(ratingReplayBackups.runId, run!.id));
      expect(backup).toMatchObject({
        tableName: "level_check_results",
        rowId: check.id,
      });
      expect(JSON.stringify(backup?.row)).toEqual(
        JSON.stringify(JSON.parse(original!)),
      );

      expect(
        await restorePadelReplay(asDb(database), { runId: run!.id }),
      ).toMatchObject({ kind: "restored" });
      expect(await rowJson(database, check.id)).toBe(original);
    });
  });
});

async function rowJson(database: TestDatabase, id: string) {
  const result = await database.execute<{ row: string }>(
    sql`select to_jsonb(t)::text as row from level_check_results t where t.id = ${id}`,
  );
  return result.rows[0]?.row;
}
