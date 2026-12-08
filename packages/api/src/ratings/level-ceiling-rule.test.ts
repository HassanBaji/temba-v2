import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { groups, ratingEvents, ratings } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { muFromOvr } from "@repo/domain/football-ovr";
import { ratingImpactView } from "@repo/domain/game-rating-impact";
import { bandFromLevel, muFromLevel, type LevelBand } from "@repo/domain/level";
import { padelCeilingMu } from "@repo/domain/level-ceiling";
import { LEVEL_BAND_MAX_TENTHS } from "@repo/domain/level-range";
import {
  rateDoublesMatch,
  type DoublesPlayerInput,
} from "@repo/domain/rate-doubles-match";

import {
  displayedLevelPassesRange,
  displayedLevelTenthsForUser,
} from "#src/games/user-allowed-by-level-range";
import { applyLevelOverride } from "#src/ratings/apply-level-override";
import {
  addMember,
  footballGame,
  playAndSettle,
  setUpMatch,
} from "#src/ratings/group-rated-match.test-support";
import {
  padelReplayDifferences,
  replayPadelLedger,
  type PadelReplayRules,
} from "#src/ratings/padel-replay";
import { readLedger } from "#src/ratings/padel-replay-history.test-support";
import { gameById } from "#src/routers/games/byId";
import { completeMatch } from "#src/routers/games/completeMatch";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { ratingHistory } from "#src/routers/ratings/history";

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
  return database as unknown as ApiDb &
    Parameters<typeof gameById>[0] &
    Parameters<typeof ratingHistory>[0];
}

type PadelMatch = Awaited<ReturnType<typeof setUpMatch>>;
type Seat = "a" | "b" | "c" | "d";
const SEATS = ["a", "b", "c", "d"] as const;

type Start = { level: number; ceilingBand?: LevelBand };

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
      ceilingBand: starts[seat].ceilingBand ?? null,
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

/** The four moves the step makes with neither the Lower-band rule nor the ceiling. */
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

const at = (level: number, ceilingBand?: LevelBand): Start => ({
  level,
  ceilingBand,
});

const pairs = (own: Start, other: Start): Record<Seat, Start> => ({
  a: own,
  b: own,
  c: other,
  d: other,
});

describe("the Level ceiling on a padel Rated Match (ADR-0118)", () => {
  it("ends a win from 4.76 at or under 4.80", async () => {
    await withDb(async (db) => {
      const match = await playedPadel(db, pairs(at(4.76), at(4.55)));
      const events = await eventsOf(db, match);
      for (const seat of ["a", "b"] as const) {
        expect(events[seat].muAfter).toBeGreaterThan(events[seat].muBefore);
        expect(events[seat].muAfter).toBeLessThanOrEqual(padelCeilingMu(null));
      }
    });
  });

  it("moves a win at 4.80 by 0, keeps what it held out, and says so on the played Game and in Rating history", async () => {
    const starts = pairs(at(4.8), at(4.6));
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.a.weight);
      for (const seat of ["a", "b"] as const) {
        expect(events[seat].muAfter).toBe(events[seat].muBefore);
        expect(events[seat].ceilingPart).toBeCloseTo(-plain[seat], 8);
      }
      for (const seat of ["c", "d"] as const) {
        expect(events[seat].ceilingPart).toBeNull();
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat], 8);
      }

      const held = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.a.id,
      });
      expect(held.ratingImpact?.heldAt).toBe("B3");
      expect(ratingImpactView(held.ratingImpact!, "en").heldAtLine).toBe(
        "Held at the top of B-.",
      );
      const notHeld = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.c.id,
      });
      expect(notHeld.ratingImpact?.heldAt).toBeNull();

      const history = await ratingHistory(api(db), {
        userId: match.a.id,
        sport: "padel",
        ladder: "level",
      });
      expect(
        history.entries.find((entry) => entry.kind === "level_match"),
      ).toMatchObject({ heldAt: "B3" });
    });
  });

  it("leaves a loss at 4.80 as it was", async () => {
    const starts = pairs(at(4.6), at(4.8));
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      const events = await eventsOf(db, match);
      const plain = plainMoves(starts, events.a.weight);
      for (const seat of ["c", "d"] as const) {
        expect(events[seat].ceilingPart).toBeNull();
        expect(moveOf(events[seat])).toBeCloseTo(plain[seat], 8);
      }
    });
  });

  it("lets a Rating above its ceiling fall on a loss and never rise on a win", async () => {
    await withDb(async (db) => {
      const match = await playedPadel(db, pairs(at(5.2), at(5.2)));
      const events = await eventsOf(db, match);
      expect(events.a.muAfter).toBe(events.a.muBefore);
      expect(events.a.ceilingPart).toBeLessThan(0);
      expect(events.c.muAfter).toBeLessThan(events.c.muBefore);
      expect(events.c.ceilingPart).toBeNull();
    });
  });

  it("names B- when a default-ceiling Rating kept at 5.50, the top of B, wins", async () => {
    await withDb(async (db) => {
      const match = await playedPadel(db, pairs(at(5.5), at(5.5)));
      const events = await eventsOf(db, match);
      expect(events.a.muAfter).toBe(padelCeilingMu("B2"));
      expect(events.a.ceilingPart).toBeLessThan(0);

      const held = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.a.id,
      });
      expect(held.ratingImpact?.heldAt).toBe("B3");
      expect(ratingImpactView(held.ratingImpact!, "en").heldAtLine).toBe(
        "Held at the top of B-.",
      );
    });
  });

  it("raises a Rating whose ceiling band is B to 5.50 and holds it there", async () => {
    await withDb(async (db) => {
      const match = await playedPadel(
        db,
        pairs(at(5.49, "B2"), at(5.49, "B2")),
      );
      const events = await eventsOf(db, match);
      expect(events.a.muAfter).toBe(padelCeilingMu("B2"));
      expect(events.a.ceilingPart).toBeLessThan(0);

      const held = await gameById(api(db), {
        gameId: match.gameId,
        userId: match.a.id,
      });
      expect(held.ratingImpact?.heldAt).toBe("B2");
      expect(ratingImpactView(held.ratingImpact!, "en").heldAtLine).toBe(
        "Held at the top of B.",
      );
    });
  });

  it("shows B- at 4.80 and passes a Game Level range of up to B-", async () => {
    await withDb(async (db) => {
      const match = await playedPadel(db, pairs(at(4.8), at(4.6)));
      const rating = await db.query.ratings.findFirst({
        where: and(eq(ratings.userId, match.a.id), eq(ratings.sport, "padel")),
      });
      expect(rating?.levelBand).toBe("B3");
      const tenths = await displayedLevelTenthsForUser(
        db as never,
        match.a.id,
        "padel",
      );
      expect(tenths).toBe(48);
      expect(
        displayedLevelPassesRange(tenths!, {
          levelMinTenths: null,
          levelMaxTenths: LEVEL_BAND_MAX_TENTHS.B3,
        }),
      ).toBe(true);
    });
  });

  it("is taken back with the rest of the Match by a wrong-score report", async () => {
    const starts = pairs(at(4.8), at(4.6));
    await withDb(async (db) => {
      const match = await playedPadel(db, starts);
      expect((await eventsOf(db, match)).a.ceilingPart).not.toBeNull();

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

  it("never holds a football Rating", async () => {
    await withDb(async (db) => {
      const f = await footballGame(db, { verified: true });
      await db
        .update(groups)
        .set({ venueId: f.venueId })
        .where(eq(groups.id, f.groupId));
      const winners = [await addMember(f, "a"), await addMember(f, "b")];
      const losers = [await addMember(f, "c"), await addMember(f, "d")];
      const mu = muFromOvr(95);
      expect(mu).toBeGreaterThan(padelCeilingMu(null));
      for (const userId of [...winners, ...losers]) {
        await db.insert(ratings).values({
          userId,
          sport: "football",
          mu,
          phi: 150,
          sigma: 0.06,
          levelBand: "C1",
        });
      }
      const matchId = await playAndSettle(f, winners, losers, {
        slot1: 3,
        slot2: 1,
      });
      const events = await db.query.ratingEvents.findMany({
        where: eq(ratingEvents.matchId, matchId),
      });
      const won = events.filter((event) => winners.includes(event.userId));
      expect(won).toHaveLength(2);
      for (const event of events) {
        expect(event.ceilingPart).toBeNull();
      }
      for (const event of won) {
        expect(event.muAfter).toBeGreaterThan(event.muBefore);
      }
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
        if (starts[seat].ceilingBand) {
          await database
            .update(ratings)
            .set({ ceilingBand: starts[seat].ceilingBand })
            .where(
              and(
                eq(ratings.userId, match[seat].id),
                eq(ratings.sport, "padel"),
              ),
            );
        }
      }
      await completeMatch(api(database), {
        gameId: match.gameId,
        matchId: match.matchId,
        userId: match.a.id,
      });
      return match;
    }

    it("reproduces a held win exactly, its ceiling part included", async () => {
      await withDb(async (db) => {
        const match = await overriddenPadel(db, pairs(at(4.8), at(4.6)));
        const events = await eventsOf(db, match);
        expect(events.a.ceilingPart).not.toBeNull();

        const ledger = await readLedger(db);
        expect(
          ledger.events.filter((event) => event.ceilingPart != null),
        ).toHaveLength(2);
        for (const rules of RULE_SETS) {
          const replay = replayPadelLedger(ledger, rules);
          expect(replay.events.get(events.a.id)?.ceilingPart).toBe(
            events.a.ceilingPart,
          );
          expect(replay.events.get(events.c.id)?.ceilingPart).toBeNull();
          expect(padelReplayDifferences(ledger, replay)).toEqual([]);
        }
      });
    });

    it("reproduces a win held at 5.50 by a stored B ceiling band", async () => {
      await withDb(async (db) => {
        const match = await overriddenPadel(
          db,
          pairs(at(5.49, "B2"), at(5.49, "B2")),
        );
        const events = await eventsOf(db, match);
        expect(events.a.muAfter).toBe(padelCeilingMu("B2"));
        expect(events.a.ceilingPart).not.toBeNull();

        const ledger = await readLedger(db);
        for (const rules of RULE_SETS) {
          const replay = replayPadelLedger(ledger, rules);
          expect(replay.events.get(events.a.id)?.ceilingPart).toBe(
            events.a.ceilingPart,
          );
          expect(padelReplayDifferences(ledger, replay)).toEqual([]);
        }
      });
    });

    it("reproduces a win from 4.76 that the ceiling did not hold, without the ceiling", async () => {
      await withDb(async (db) => {
        const match = await overriddenPadel(db, pairs(at(4.76), at(4.55)));
        const events = await eventsOf(db, match);
        expect(events.a.ceilingPart).toBeNull();

        const ledger = await readLedger(db);
        for (const rules of RULE_SETS) {
          expect(
            padelReplayDifferences(ledger, replayPadelLedger(ledger, rules)),
          ).toEqual([]);
        }
      });
    });
  });
});
