import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { ratingEvents, ratings } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { bandFromLevel, muFromLevel, type LevelBand } from "@repo/domain/level";
import {
  rateDoublesMatch,
  type DoublesPlayerInput,
} from "@repo/domain/rate-doubles-match";

import { applyLevelOverride } from "#src/ratings/apply-level-override";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";
import {
  padelReplayDifferences,
  replayPadelLedger,
  type PadelReplayRules,
} from "#src/ratings/padel-replay";
import { readLedger } from "#src/ratings/padel-replay-history.test-support";
import { gameById } from "#src/routers/games/byId";
import { completeMatch } from "#src/routers/games/completeMatch";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";

type ApiDb = Parameters<typeof completeMatch>[0];

async function withDb(run: (database: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

function api(database: TestDatabase) {
  return database as unknown as ApiDb & Parameters<typeof gameById>[0];
}

type PadelMatch = Awaited<ReturnType<typeof setUpMatch>>;
type Seat = "a" | "b" | "c" | "d";
const SEATS = ["a", "b", "c", "d"] as const;

type Start = {
  level: number;
  declaredBand?: LevelBand;
  reliability?: number;
};

function startState(level: number) {
  return {
    mu: muFromLevel(level),
    phi: 100,
    sigma: 0.06,
    levelBand: bandFromLevel(level),
  };
}

/** a and b beat c and d 6–2 on a Game that counts for Temba Level. */
async function playedPadel(
  database: TestDatabase,
  starts: Record<Seat, Start>,
) {
  const match = await setUpMatch(database, { rated: true, groupRated: false });
  await database.insert(ratings).values(
    SEATS.map((seat) => ({
      userId: match[seat].id,
      sport: "padel" as const,
      ...startState(starts[seat].level),
      declaredBand: starts[seat].declaredBand ?? null,
      reliability: starts[seat].reliability ?? 100,
    })),
  );
  await completeMatch(api(database), {
    gameId: match.gameId,
    matchId: match.matchId,
    userId: match.a.id,
  });
  return match;
}

async function eventsOf(database: TestDatabase, match: PadelMatch) {
  const rows = await database.query.ratingEvents.findMany({
    where: eq(ratingEvents.matchId, match.matchId),
  });
  return Object.fromEntries(
    SEATS.map((seat) => {
      const event = rows.find((row) => row.userId === match[seat].id);
      if (!event) {
        throw new Error(`Expected a rating event for ${seat}`);
      }
      return [seat, event];
    }),
  ) as Record<Seat, (typeof rows)[number]>;
}

/** The four moves the step makes without the Lower-band rule. */
function plainMoves(starts: Record<Seat, Start>, weight: number) {
  const input = (seat: Seat): DoublesPlayerInput => ({
    state: startState(starts[seat].level),
    lastRatedAt: null,
  });
  const rated = rateDoublesMatch({
    slot1: [input("a"), input("b")],
    slot2: [input("c"), input("d")],
    outcome: "slot1",
    weight,
    now: new Date(),
  });
  const move = (result: (typeof rated.slot1)[number]) =>
    result.after.mu - result.before.mu;
  return {
    a: move(rated.slot1[0]),
    b: move(rated.slot1[1]),
    c: move(rated.slot2[0]),
    d: move(rated.slot2[1]),
  };
}

function moveOf(event: { muBefore: number; muAfter: number }) {
  return event.muAfter - event.muBefore;
}

const at = (level: number, extra: Omit<Start, "level"> = {}): Start => ({
  level,
  ...extra,
});

describe("the Lower-band rule (ADR-0117)", () => {
  it("counts a C+ pair's win over a C pair a quarter, stores what it took, and leaves the losers as today", async () => {
    const starts = { a: at(3.85), b: at(3.85), c: at(3.15), d: at(3.15) };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.a.weight);

      for (const seat of ["a", "b"] as const) {
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat] * 0.25, 8);
        expect(events[seat].lowerBandPart).toBeCloseTo(plain[seat] * -0.75, 8);
      }
      for (const seat of ["c", "d"] as const) {
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat], 8);
        expect(events[seat].lowerBandPart).toBeNull();
      }
    });
  });

  it("counts a C+ pair's loss to a C pair one and a half times", async () => {
    const starts = { a: at(3.15), b: at(3.15), c: at(3.85), d: at(3.85) };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.c.weight);

      for (const seat of ["c", "d"] as const) {
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat] * 1.5, 8);
        expect(events[seat].lowerBandPart).toBeCloseTo(plain[seat] * 0.5, 8);
        expect(events[seat].reliabilityPart).toBeNull();
        expect(events[seat].proveItPart).toBeNull();
      }
      for (const seat of ["a", "b"] as const) {
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat], 8);
        expect(events[seat].lowerBandPart).toBeNull();
      }
    });
  });

  it("moves the partner and both opponents exactly as without the rule", async () => {
    const starts = { a: at(3.85), b: at(3.85), c: at(4.55), d: at(3.15) };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.c.weight);

      expect(moveOf(events.c)).toBeCloseTo(plain.c * 1.5, 8);
      for (const seat of ["a", "b", "d"] as const) {
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat], 8);
        expect(events[seat].lowerBandPart).toBeNull();
      }
    });
  });

  it("costs a covered loss at Reliability 0 one and a half times, with the extra kept as Reliability's", async () => {
    const starts = {
      a: at(3.15),
      b: at(3.15),
      c: at(3.85, { reliability: 0 }),
      d: at(3.85),
    };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.c.weight);

      expect(moveOf(events.c)).toBeCloseTo(plain.c * 1.5, 8);
      expect(events.c.reliabilityPart).toBeCloseTo(plain.c * 0.5, 8);
      expect(events.c.lowerBandPart).toBeNull();
    });
  });

  it("leaves the extra to the Prove-it rule when both cover one loss", async () => {
    const starts = {
      a: at(3.45),
      b: at(3.45),
      c: at(3.55, { declaredBand: "C1" }),
      d: at(3.55),
    };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.c.weight);

      expect(moveOf(events.c)).toBeCloseTo(plain.c * 1.5, 8);
      expect(events.c.proveItPart).toBeCloseTo(plain.c * 0.5, 8);
      expect(events.c.lowerBandPart).toBeNull();
      expect(events.d.lowerBandPart).toBeCloseTo(plain.d * 0.5, 8);
    });
  });

  it("names the band the viewer showed on the played Game, only for a player it changed", async () => {
    const starts = { a: at(3.85), b: at(3.85), c: at(3.15), d: at(3.15) };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);

      const covered = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.a.id,
      });
      expect(covered.ratingImpact?.lowerBand).toEqual({
        part: events.a.lowerBandPart,
        outcome: "won",
        band: "C1",
      });

      const uncovered = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.c.id,
      });
      expect(uncovered.ratingImpact?.lowerBand).toBeNull();
    });
  });

  it("is taken back with the rest of the Match by a wrong-score report", async () => {
    const starts = { a: at(3.85), b: at(3.85), c: at(4.55), d: at(3.15) };
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      expect(events.a.lowerBandPart).toBeNull();
      expect(events.c.lowerBandPart).not.toBeNull();

      await reportWrongScore(api(db), {
        gameId: match.gameId,
        matchId: match.matchId,
        userId: match.a.id,
      });

      const restored = await db.query.ratings.findMany({
        where: and(
          inArray(
            ratings.userId,
            SEATS.map((seat) => match[seat].id),
          ),
          eq(ratings.sport, "padel"),
        ),
      });
      expect(restored).toHaveLength(4);
      for (const seat of SEATS) {
        const row = restored.find((rating) => rating.userId === match[seat].id);
        expect({
          mu: row?.mu,
          phi: row?.phi,
          sigma: row?.sigma,
          levelBand: row?.levelBand,
        }).toEqual(startState(starts[seat].level));
      }
      expect(
        await db.query.ratingEvents.findMany({
          where: eq(ratingEvents.matchId, match.matchId),
        }),
      ).toEqual([]);
    });
  });

  describe("replayed under the existing Level recalculation rule sets", () => {
    const RULE_SETS: PadelReplayRules[] = ["baseline", "declared-band"];

    /**
     * The four start where a Level override set them, which the replay walks
     * as it is, then a and b beat c and d.
     */
    async function overriddenPadel(
      database: TestDatabase,
      starts: Record<Seat, Start>,
    ) {
      const match = await setUpMatch(database, {
        rated: true,
        groupRated: false,
      });
      for (const seat of SEATS) {
        await applyLevelOverride(api(database), {
          sport: "padel",
          setterUserId: match.a.id,
          setByRole: "operator",
          targetUserId: match[seat].id,
          groupId: null,
          level: starts[seat].level,
          reason: "new_to_group",
        });
      }
      for (const seat of SEATS) {
        await database
          .update(ratings)
          .set({ reliability: starts[seat].reliability ?? 100 })
          .where(
            and(eq(ratings.userId, match[seat].id), eq(ratings.sport, "padel")),
          );
      }
      await completeMatch(api(database), {
        gameId: match.gameId,
        matchId: match.matchId,
        userId: match.a.id,
      });
      return match;
    }

    async function replayDifferences(database: TestDatabase) {
      const ledger = await readLedger(database);
      return {
        ledger,
        differences: RULE_SETS.map((rules) =>
          padelReplayDifferences(ledger, replayPadelLedger(ledger, rules)),
        ),
      };
    }

    it("reproduces a covered win and a covered loss exactly, their Lower-band parts included", async () => {
      await withDb(async (db) => {
        const won = await overriddenPadel(db, {
          a: at(3.85),
          b: at(3.85),
          c: at(3.15),
          d: at(3.15),
        });
        const wonEvents = await eventsOf(db, won);
        expect(wonEvents.a.lowerBandPart).not.toBeNull();

        const { ledger, differences } = await replayDifferences(db);
        expect(
          ledger.events.filter((event) => event.lowerBandPart != null),
        ).toHaveLength(2);
        for (const rules of RULE_SETS) {
          const replay = replayPadelLedger(ledger, rules);
          expect(replay.events.get(wonEvents.a.id)?.lowerBandPart).toBe(
            wonEvents.a.lowerBandPart,
          );
          expect(replay.events.get(wonEvents.c.id)?.lowerBandPart).toBeNull();
        }
        expect(differences).toEqual([[], []]);
      });

      await withDb(async (db) => {
        const lost = await overriddenPadel(db, {
          a: at(3.15),
          b: at(3.15),
          c: at(3.85),
          d: at(3.85),
        });
        const lostEvents = await eventsOf(db, lost);
        expect(lostEvents.c.lowerBandPart).not.toBeNull();

        const { ledger, differences } = await replayDifferences(db);
        for (const rules of RULE_SETS) {
          expect(
            replayPadelLedger(ledger, rules).events.get(lostEvents.c.id)
              ?.lowerBandPart,
          ).toBe(lostEvents.c.lowerBandPart);
        }
        expect(differences).toEqual([[], []]);
      });
    });

    it("reproduces a covered loss at Reliability 0, whose part is null, without the rule", async () => {
      await withDb(async (db) => {
        const match = await overriddenPadel(db, {
          a: at(3.15),
          b: at(3.15),
          c: at(3.85, { reliability: 0 }),
          d: at(3.85),
        });
        const events = await eventsOf(db, match);
        expect(events.c.lowerBandPart).toBeNull();
        expect(events.c.reliabilityLossFactor).toBe(1.5);
        expect(events.d.lowerBandPart).not.toBeNull();

        const { differences } = await replayDifferences(db);
        expect(differences).toEqual([[], []]);
      });
    });
  });
});
