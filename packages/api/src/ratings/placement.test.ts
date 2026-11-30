import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { ratingEvents, ratings } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { muFromLevel } from "@repo/domain/level";
import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import { padelCeilingMu } from "@repo/domain/level-ceiling";

import { applyLevelOverride } from "#src/ratings/apply-level-override";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";
import {
  padelReplayDifferences,
  replayPadelLedger,
  type PadelReplayRules,
} from "#src/ratings/padel-replay";
import { readLedger } from "#src/ratings/padel-replay-history.test-support";
import { completeMatch } from "#src/routers/games/completeMatch";
import { setLevelAsOperator } from "#src/routers/ratings/setLevelAsOperator";

type ApiDb = Parameters<typeof completeMatch>[0];
type Fixture = Awaited<ReturnType<typeof setUpMatch>>;
type Player = Fixture["a"];
type Four = [Player, Player, Player, Player];

const RULE_SETS: PadelReplayRules[] = ["baseline", "declared-band"];
const B_CEILING_MU = padelCeilingMu("B2");
const DEFAULT_CEILING_MU = padelCeilingMu(null);

async function withDb(run: (database: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

function api(database: TestDatabase) {
  return database as unknown as ApiDb;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

async function newPlayers(database: TestDatabase) {
  const fixture = await setUpMatch(database, {
    rated: true,
    groupRated: false,
  });
  return fixture;
}

/** The first two players beat the last two 6–2 on a Game that counts for Temba Level. */
async function play(database: TestDatabase, base: Fixture, players: Four) {
  await tick();
  const match = await setUpMatch(
    database,
    { rated: true, groupRated: false },
    { players, groupId: base.groupId, venueId: base.venueId },
  );
  await completeMatch(api(database), {
    gameId: match.gameId,
    matchId: match.matchId,
    userId: base.a.id,
  });
  const rows = await database.query.ratingEvents.findMany({
    where: eq(ratingEvents.matchId, match.matchId),
  });
  return (player: Player) => {
    const event = rows.find((row) => row.userId === player.id);
    if (!event) {
      throw new Error("Expected a rating event");
    }
    return event;
  };
}

async function setAsOperator(
  database: TestDatabase,
  operator: Player,
  levels: [Player, number][],
) {
  await tick();
  for (const [player, level] of levels) {
    await applyLevelOverride(api(database), {
      sport: "padel",
      setterUserId: operator.id,
      setByRole: "operator",
      targetUserId: player.id,
      groupId: null,
      level,
      reason: "new_to_group",
    });
  }
}

async function padelRating(database: TestDatabase, player: Player) {
  const row = await database.query.ratings.findFirst({
    where: and(eq(ratings.userId, player.id), eq(ratings.sport, "padel")),
  });
  if (!row) {
    throw new Error("Expected a padel Rating");
  }
  return row;
}

async function expectReplayReproduces(database: TestDatabase) {
  const ledger = await readLedger(database);
  for (const rules of RULE_SETS) {
    expect(
      padelReplayDifferences(ledger, replayPadelLedger(ledger, rules)),
    ).toEqual([]);
  }
}

describe("a Placement", () => {
  it("lets wins over B pairs move a player placed at 5.3 up to 5.50 and no further", async () => {
    await withDb(async (db) => {
      const base = await newPlayers(db);
      const { a, b, c, d } = base;
      for (const player of [a, b, c, d]) {
        const result = await setLevelAsOperator(api(db), {
          operatorUserId: d.id,
          targetUserId: player.id,
          sport: "padel",
          levelTenths: 53,
          reason: "plays_above_results",
        });
        expect(result.ceilingBand).toBe("B2");
      }

      let held = false;
      for (let round = 0; round < 30 && !held; round++) {
        const eventOf = await play(db, base, [a, b, c, d]);
        const event = eventOf(a);
        expect(event.muAfter).toBeLessThanOrEqual(B_CEILING_MU);
        held = event.ceilingPart != null;
      }
      expect(held).toBe(true);
      const rating = await padelRating(db, a);
      expect(rating.mu).toBe(B_CEILING_MU);
      expect(rating.ceilingBand).toBe("B2");

      const again = (await play(db, base, [a, b, c, d]))(a);
      expect(again.muAfter).toBe(B_CEILING_MU);
      await expectReplayReproduces(db);
    });
  });

  it("keeps the ceiling of a placed player who falls to 4.60, who can climb back past 4.80", async () => {
    await withDb(async (db) => {
      const base = await newPlayers(db);
      const { a, b, c, d } = base;
      await setLevelAsOperator(api(db), {
        operatorUserId: d.id,
        targetUserId: a.id,
        sport: "padel",
        levelTenths: 53,
        reason: "plays_above_results",
      });
      await db
        .update(ratings)
        .set({ mu: muFromLevel(4.62), levelBand: "B3" })
        .where(and(eq(ratings.userId, a.id), eq(ratings.sport, "padel")));
      await setAsOperator(db, d, [
        [b, 4.6],
        [c, 4.7],
        [d, 4.7],
      ]);

      const loss = (await play(db, base, [c, d, a, b]))(a);
      expect(loss.muAfter).toBeLessThan(muFromLevel(4.62));
      const fallen = await padelRating(db, a);
      expect(displayLabelFromStoredBand(fallen.levelBand)).toBe("B-");
      expect(fallen.ceilingBand).toBe("B2");

      let crossed = false;
      for (let round = 0; round < 40 && !crossed; round++) {
        const event = (await play(db, base, [a, b, c, d]))(a);
        expect(event.ceilingPart).toBeNull();
        crossed = event.muAfter > DEFAULT_CEILING_MU;
      }
      expect(crossed).toBe(true);
      expect((await padelRating(db, a)).ceilingBand).toBe("B2");
    });
  });
});

describe("the band a Placement reads", () => {
  it("places 4.85 in B, as a Game Level range reads it, and leaves 4.84 at the default", async () => {
    await withDb(async (db) => {
      const { a, b, d } = await newPlayers(db);
      await setAsOperator(db, d, [
        [a, 4.85],
        [b, 4.84],
      ]);
      const overrides = await db.query.levelOverrides.findMany();
      const ceilingOf = (player: Player) =>
        overrides.find((row) => row.userId === player.id)?.ceilingBand;

      expect((await padelRating(db, a)).ceilingBand).toBe("B2");
      expect(ceilingOf(a)).toBe("B2");
      expect((await padelRating(db, b)).ceilingBand).toBeNull();
      expect(ceilingOf(b)).toBeNull();
    });
  });
});

describe("the replay and a Placement", () => {
  it("reproduces held Matches around a Placement and an Operator's undo, which the Rating's ceiling now would not", async () => {
    await withDb(async (db) => {
      const base = await newPlayers(db);
      const { a, b, c, d } = base;

      await setAsOperator(db, d, [
        [a, 5.49],
        [b, 5.49],
        [c, 5.49],
        [d, 5.49],
      ]);
      const placedWin = (await play(db, base, [a, b, c, d]))(a);
      expect(placedWin.muAfter).toBe(B_CEILING_MU);
      expect(placedWin.ceilingPart).not.toBeNull();

      await setAsOperator(db, d, [
        [a, 4.79],
        [b, 4.79],
        [c, 4.79],
        [d, 4.79],
      ]);
      const undoneWin = (await play(db, base, [a, b, c, d]))(a);
      expect(undoneWin.muAfter).toBe(DEFAULT_CEILING_MU);
      expect(undoneWin.ceilingPart).not.toBeNull();

      await setAsOperator(db, d, [[a, 4.5]]);
      const afterUndo = (await play(db, base, [a, b, c, d]))(a);
      expect(afterUndo.ceilingPart).toBeNull();

      const rating = await padelRating(db, a);
      expect(rating.ceilingBand).toBeNull();
      await expectReplayReproduces(db);
    });
  });

  it("reproduces a Match held at 4.80 before a Placement still in force", async () => {
    await withDb(async (db) => {
      const base = await newPlayers(db);
      const { a, b, c, d } = base;

      await setAsOperator(db, d, [
        [a, 4.79],
        [b, 4.79],
        [c, 4.79],
        [d, 4.79],
      ]);
      const heldWin = (await play(db, base, [a, b, c, d]))(a);
      expect(heldWin.muAfter).toBe(DEFAULT_CEILING_MU);
      expect(heldWin.ceilingPart).not.toBeNull();

      await setAsOperator(db, d, [
        [a, 5.49],
        [b, 5.49],
        [c, 5.49],
        [d, 5.49],
      ]);
      const placedWin = (await play(db, base, [a, b, c, d]))(a);
      expect(placedWin.muAfter).toBe(B_CEILING_MU);

      expect((await padelRating(db, a)).ceilingBand).toBe("B2");
      await expectReplayReproduces(db);
    });
  });
});
