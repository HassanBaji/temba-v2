import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import type { Db } from "@repo/db";
import {
  MatchStatusEnum,
  matches,
  matchResultConfirmations,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { recordJobs } from "#src/jobs/job-sink.test-support";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";
import { listMyMatchHistoryRows } from "#src/routers/games/listMyMatchHistory";
import { seatedPublicGame } from "#src/routers/games/public-game.test-support";
import { scoreSet } from "#src/routers/games/scoreSet";

import { handle, jobName, payloadSchema } from "./match.confirm-window";

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

function asDb(database: TestDatabase): Db {
  return database as unknown as Db;
}

/**
 * A Public Game whose creator entered 6-3 through the per-Set door, which
 * records them and completes nothing: a score as it waited before ADR-0123.
 */
async function waitingPublicGame(db: TestDatabase) {
  const g = await seatedPublicGame(db);
  await scoreSet(db, {
    gameId: g.gameId,
    matchId: g.matchId,
    setId: g.setId,
    userId: g.creator,
    slot1GamesWon: 6,
    slot2GamesWon: 3,
  });
  return g;
}

async function matchRow(db: TestDatabase, matchId: string) {
  return db.query.matches.findFirst({ where: eq(matches.id, matchId) });
}

async function ratingEventsOf(db: TestDatabase, matchId: string) {
  return db.query.ratingEvents.findMany({
    where: eq(ratingEvents.matchId, matchId),
  });
}

describe("match.confirm-window", () => {
  const jobs = recordJobs();

  it("is named for the confirm window and takes a Match id", () => {
    expect(jobName).toBe("match.confirm-window");
    expect(payloadSchema.safeParse({ matchId: "nope" }).success).toBe(false);
  });

  it("completes a score left waiting, counted for Temba Level, and enqueues itself no more", async () => {
    await withDb(async (db) => {
      const g = await waitingPublicGame(db);
      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      jobs.clear();
      await handle(asDb(db), { matchId: g.matchId });

      const match = await matchRow(db, g.matchId);
      expect(match?.status).toBe(MatchStatusEnum.COMPLETED);
      expect(match?.stoodUnconfirmedAt).toBeNull();
      const events = await ratingEventsOf(db, g.matchId);
      expect(events.map((event) => event.userId).sort()).toEqual(
        [g.creator, g.b, g.c, g.d].sort(),
      );
      expect(jobs.added.filter((job) => job.name === jobName)).toEqual([]);

      const afterItsWindow = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const history = await listMyMatchHistoryRows(db, g.c, afterItsWindow);
      expect(history.map((row) => row.matchId)).toContain(g.matchId);

      await handle(asDb(db), { matchId: g.matchId });
      expect(await matchRow(db, g.matchId)).toEqual(match);
      expect(await ratingEventsOf(db, g.matchId)).toHaveLength(4);
    });
  });

  it("leaves a cancelled Match cancelled", async () => {
    await withDb(async (db) => {
      const g = await waitingPublicGame(db);
      await db
        .update(matches)
        .set({ status: MatchStatusEnum.CANCELLED })
        .where(eq(matches.id, g.matchId));
      await handle(asDb(db), { matchId: g.matchId });

      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.CANCELLED,
      );
      expect(await ratingEventsOf(db, g.matchId)).toHaveLength(0);
    });
  });

  it("leaves a Match with no result, or with a score nobody stands behind, pending", async () => {
    await withDb(async (db) => {
      const unscored = await seatedPublicGame(db);
      await handle(asDb(db), { matchId: unscored.matchId });
      expect((await matchRow(db, unscored.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );

      const g = await waitingPublicGame(db);
      await db
        .delete(matchResultConfirmations)
        .where(eq(matchResultConfirmations.matchId, g.matchId));
      await handle(asDb(db), { matchId: g.matchId });
      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(await ratingEventsOf(db, g.matchId)).toHaveLength(0);
    });
  });

  it("leaves a Game that is not a Public Game alone", async () => {
    await withDb(async (db) => {
      const g = await setUpMatch(db, { rated: true, groupRated: false });
      expect(
        await db.query.matchResultConfirmations.findMany({
          where: eq(matchResultConfirmations.matchId, g.matchId),
        }),
      ).toHaveLength(1);
      await handle(asDb(db), { matchId: g.matchId });

      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(await ratingEventsOf(db, g.matchId)).toHaveLength(0);
    });
  });
});
