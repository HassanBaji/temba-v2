import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  challenges,
  games,
  levelCheckResults,
  levelDisputes,
  levelOverrides,
  ratings,
  teams,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import {
  initialRatingFromChoice,
  LEVEL_BANDS,
  levelFromMu,
} from "@repo/domain/level";
import { padelCeilingMu } from "@repo/domain/level-ceiling";

import { applyLevelOverride } from "#src/ratings/apply-level-override";
import {
  padelReplayDifferences,
  replayPadelLedger,
} from "#src/ratings/padel-replay";
import { applyPadelReplay } from "#src/ratings/padel-replay-apply";
import {
  dryRunPadelReplay,
  levelCheckRefusal,
} from "#src/ratings/padel-replay-dry-run";
import {
  asDb,
  at,
  insertGame,
  insertUser,
  override,
  ratedMatch,
  readLedger,
  tableChecksums,
  writeHistory,
  type World,
} from "#src/ratings/padel-replay-history.test-support";
import { formatPadelReplayReport } from "#src/ratings/padel-replay-report";

const RULES = "lower-band-ceiling" as const;
const NOW = at(70);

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

/**
 * A Level override above B- as a door wrote it before Placements: through
 * `role`, with no ceiling band on the row or on the Rating.
 */
async function unmarkedOverride(
  database: TestDatabase,
  w: World,
  userId: string,
  level: number,
  role: "operator" | "level_setter" | "verifier",
  when: Date,
) {
  vi.setSystemTime(when);
  const { overrideId } = await applyLevelOverride(asDb(database), {
    sport: "padel",
    setterUserId: w.organizer,
    setByRole: "operator",
    targetUserId: userId,
    groupId: null,
    level,
    reason: "correcting_a_mistake",
  });
  await database
    .update(levelOverrides)
    .set({ setByRole: role, ceilingBand: null })
    .where(eq(levelOverrides.id, overrideId));
  await database
    .update(ratings)
    .set({ ceilingBand: null })
    .where(and(eq(ratings.userId, userId), eq(ratings.sport, "padel")));
  return overrideId;
}

async function declareAbove(database: TestDatabase, userId: string) {
  await database.insert(ratings).values({
    userId,
    sport: "padel",
    ...initialRatingFromChoice("A", "padel"),
    declaredBand: "A",
    selfDeclaredAt: new Date(),
  });
}

/**
 * The live writers' history, then: a declared A who never played, three
 * unmarked overrides to 5.95 (one per door) and a Placement at 5.95, each
 * followed by wins over pairs at 4.70.
 */
async function ceilingHistory(database: TestDatabase) {
  const history = await writeHistory(database, "declared-band");
  const { w } = history;
  const [ace, olga, lena, vera, pia, o1, o2, o3, o4] = await Promise.all(
    ["ace", "olga", "lena", "vera", "pia", "o1", "o2", "o3", "o4"].map((name) =>
      insertUser(database, name),
    ),
  );
  vi.setSystemTime(at(54));
  await declareAbove(database, ace!);
  for (const opponent of [o1!, o2!, o3!, o4!]) {
    await override(database, w, opponent, 4.7, at(54, 1));
  }
  const olgaOverride = await unmarkedOverride(
    database,
    w,
    olga!,
    5.95,
    "operator",
    at(55),
  );
  const lenaOverride = await unmarkedOverride(
    database,
    w,
    lena!,
    5.95,
    "level_setter",
    at(55, 1),
  );
  const veraOverride = await unmarkedOverride(
    database,
    w,
    vera!,
    5.95,
    "verifier",
    at(55, 2),
  );
  await override(database, w, pia!, 5.95, at(55, 3));
  for (const day of [56, 57, 58]) {
    await ratedMatch(database, w, {
      where: "club",
      slot1: [olga!, lena!],
      slot2: [o1!, o2!],
      outcome: "slot1",
      when: at(day),
    });
    await ratedMatch(database, w, {
      where: "club",
      slot1: [pia!, vera!],
      slot2: [o3!, o4!],
      outcome: "slot1",
      when: at(day, 1),
    });
  }
  return {
    ...history,
    ace: ace!,
    olga: olga!,
    lena: lena!,
    vera: vera!,
    pia: pia!,
    olgaOverride,
    lenaOverride,
    veraOverride,
  };
}

function dryRun(database: TestDatabase) {
  vi.setSystemTime(NOW);
  return dryRunPadelReplay(asDb(database), { host: "pglite", now: NOW });
}

describe("the padel recalculation under the Lower-band rule and the Level ceiling", () => {
  it("leaves the Declared band rules as they were: they still reproduce what the live writers stored", async () => {
    await withDb(async (database) => {
      await ceilingHistory(database);
      const ledger = await readLedger(database);
      const replay = replayPadelLedger(ledger, "declared-band");
      expect(padelReplayDifferences(ledger, replay)).toEqual([]);
      expect(replay.startsAboveCeiling).toEqual([]);
      expect(replay.overridesAboveCeiling).toEqual([]);
    });
  });

  it("holds every replayed Rating at its ceiling, and only a Placement shows B or above", async () => {
    await withDb(async (database) => {
      const { pia, olga } = await ceilingHistory(database);
      const ledger = await readLedger(database);
      const stored = new Map(ledger.ratings.map((row) => [row.userId, row]));
      expect(stored.get(olga)?.levelBand).toBe("B1");
      expect(levelFromMu(stored.get(olga)!.mu)).toBeGreaterThan(5.9);

      const replay = replayPadelLedger(ledger, RULES);
      const b = LEVEL_BANDS.indexOf("B2");
      for (const [userId, rating] of replay.ratings) {
        const ceilingBand = stored.get(userId)?.ceilingBand ?? null;
        expect(rating.mu).toBeLessThanOrEqual(padelCeilingMu(ceilingBand));
        if (LEVEL_BANDS.indexOf(rating.levelBand) >= b) {
          expect(userId).toBe(pia);
        }
      }
      expect(stored.get(pia)?.ceilingBand).toBe("B1");
      expect(replay.ratings.get(pia)?.levelBand).toBe("B1");
      expect(levelFromMu(replay.ratings.get(pia)!.mu)).toBeGreaterThan(5.95);
      expect(
        replay.anomalies.filter((row) => row.rule === "ceiling-mismatch"),
      ).toEqual([]);
    });
  });

  it("reports a declared A who never played at 4.80 under start-above-ceiling", async () => {
    await withDb(async (database) => {
      const { ace } = await ceilingHistory(database);
      const report = await dryRun(database);
      const row = report.startsAboveCeiling.find(
        (start) => start.userId === ace,
      );
      expect(row).toMatchObject({
        declaredBand: "A",
        levelStart: expect.closeTo(4.8, 9),
        levelAfter: expect.closeTo(4.8, 9),
      });
      expect(row!.levelBefore).toBeCloseTo(6.65, 2);
      expect(report.lostBOrAbove.map((player) => player.userId)).toContain(ace);
      expect(formatPadelReplayReport(report).join("\n")).toMatch(
        /ace \([^)]+\): declared A at 6\.65, starts at 4\.80; today 6\.65, after 4\.80/,
      );
    });
  });

  it("reads an unmarked override to 5.95 as the ceiling whatever its door, names the door, and keeps a Placement at 5.95", async () => {
    await withDb(async (database) => {
      const h = await ceilingHistory(database);
      const report = await dryRun(database);
      const listed = report.overridesAboveCeiling.map((row) => ({
        overrideId: row.overrideId,
        setByRole: row.setByRole,
        levelReadAs: row.levelReadAs,
      }));
      expect(listed).toEqual(
        expect.arrayContaining([
          {
            overrideId: h.olgaOverride,
            setByRole: "operator",
            levelReadAs: expect.closeTo(4.8, 9),
          },
          {
            overrideId: h.lenaOverride,
            setByRole: "level_setter",
            levelReadAs: expect.closeTo(4.8, 9),
          },
          {
            overrideId: h.veraOverride,
            setByRole: "verifier",
            levelReadAs: expect.closeTo(4.8, 9),
          },
        ]),
      );
      expect(
        report.overridesAboveCeiling.map((row) => row.userId),
      ).not.toContain(h.pia);
      const olga = report.overridesAboveCeiling.find(
        (row) => row.userId === h.olga,
      )!;
      expect(olga.levelSet).toBeCloseTo(5.95, 9);
      expect(olga.levelBefore).toBeCloseTo(5.95, 9);
      expect(olga.levelAfter).toBeLessThanOrEqual(4.8 + 1e-9);
      expect(report.differences.level_overrides).toBeGreaterThanOrEqual(3);
      expect(formatPadelReplayReport(report).join("\n")).toContain(
        `set by level_setter on ${at(55, 1).toISOString().slice(0, 10)} to 5.95, read as 4.80`,
      );
      expect(report.confirmationChanges).toEqual([]);
      expect(report.failed).toBe(false);
    });
  });

  it("takes a listed player off the list once an Operator places them", async () => {
    await withDb(async (database) => {
      const h = await ceilingHistory(database);
      expect(
        (await dryRun(database)).overridesAboveCeiling.map((row) => row.userId),
      ).toContain(h.olga);

      await override(database, h.w, h.olga, 5.95, at(60));
      const again = await dryRun(database);
      expect(
        again.overridesAboveCeiling.map((row) => row.userId),
      ).not.toContain(h.olga);
      expect(again.overridesAboveCeilingPlacedSince).toBe(1);
      expect(
        again.rows.find((row) => row.userId === h.olga)?.levelAfter,
      ).toBeCloseTo(5.95, 9);
    });
  });

  it("prints the stored ledger check first, and lists open disputes on lowered overrides and Games and Challenges asking for B", async () => {
    await withDb(async (database) => {
      const h = await ceilingHistory(database);
      await database.insert(levelDisputes).values({
        levelOverrideId: h.lenaOverride,
        raisedByUserId: h.lena,
        note: "Too high",
      });
      const askingB = await insertGame(database, h.w, "public");
      const askingBMinus = await insertGame(database, h.w, "public");
      for (const [game, levelMinTenths] of [
        [askingB, 49],
        [askingBMinus, 48],
      ] as const) {
        await database
          .update(games)
          .set({ levelMinTenths, windowStart: at(80), windowEnd: at(80, 2) })
          .where(eq(games.id, game.id));
      }
      const [team] = await database
        .insert(teams)
        .values({ createdBy: h.w.organizer })
        .returning({ id: teams.id });
      const [challenge] = await database
        .insert(challenges)
        .values({
          teamId: team!.id,
          sport: "padel",
          postedBy: h.w.organizer,
          levelMinTenths: 49,
          durationMinutes: 90,
          expiresAt: at(75),
        })
        .returning({ id: challenges.id });

      const report = await dryRun(database);
      expect(report.disputesOnLoweredOverrides).toEqual([
        expect.objectContaining({
          levelOverrideId: h.lenaOverride,
          userId: h.lena,
        }),
      ]);
      expect(
        report.levelMinimumsAboveCeiling.map((row) => [row.kind, row.id]),
      ).toEqual([
        ["game", askingB.id],
        ["challenge", challenge!.id],
      ]);

      const lines = formatPadelReplayReport(report);
      expect(lines[1]).toBe("Rules: lower-band-ceiling.");
      expect(lines[3]).toMatch(/^Baseline pass/);
      expect(lines[4]).toMatch(/^Declared band pass: reproduces/);
      expect(report.declaredBandCheck).toEqual({
        events: report.baseline.events,
        reproduced: report.baseline.events,
        withinTolerance: report.baseline.events,
      });
    });
  });

  it("writes nothing, the apply refuses this rule set, and every command still refuses once a Level check has settled", async () => {
    await withDb(async (database) => {
      const h = await ceilingHistory(database);
      const before = await tableChecksums(database);
      await dryRun(database);
      expect(await tableChecksums(database)).toEqual(before);

      const applied = await applyPadelReplay(asDb(database), {
        host: "pglite",
        carryUnplaced: true,
        now: NOW,
        rules: RULES,
      });
      expect(applied.kind).toBe("refused");
      expect(await tableChecksums(database)).toEqual(before);

      expect(await levelCheckRefusal(asDb(database))).toBeNull();
      await database.insert(levelCheckResults).values({
        userId: h.carl,
        sport: "padel",
        matchId: h.last.match.id,
        verdictLevelHundredths: 300,
        agreed: true,
        ballotsCounted: 3,
        weight: 1,
        muBefore: 1500,
        phiBefore: 200,
        muAfter: 1500,
        phiAfter: 190,
        levelBandBefore: "C2",
      });
      expect(await levelCheckRefusal(asDb(database))).not.toBeNull();
    });
  });
});
