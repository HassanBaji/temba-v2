import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  MatchStatusEnum,
  games,
  matchResultConfirmations,
  matches,
  notifications,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import {
  confirmEnteredScores,
  enteredScoresToConfirm,
} from "#src/games/confirm-entered-scores";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

async function statusOf(db: TestDatabase, matchId: string) {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, matchId),
    columns: { status: true },
  });
  return match?.status;
}

/** A second scored Friendly game for the same four players, in the same Group. */
async function anotherMatch(
  db: TestDatabase,
  first: Awaited<ReturnType<typeof setUpMatch>>,
) {
  return setUpMatch(
    db,
    { rated: true, groupRated: false },
    {
      players: [first.a, first.b, first.c, first.d],
      groupId: first.groupId,
      venueId: first.venueId,
    },
  );
}

describe("confirmEnteredScores", () => {
  it("lists an entered score without completing it", async () => {
    await withDb(async (db) => {
      const m = await setUpMatch(db, { rated: true, groupRated: false });

      const report = await enteredScoresToConfirm(db);

      expect(report.entered.map((entry) => entry.matchId)).toEqual([m.matchId]);
      expect(report.entered[0]).toMatchObject({
        gameId: m.gameId,
        sport: "padel",
      });
      expect(report.unconfirmed).toEqual([]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.PENDING);
    });
  });

  it("completes and rates an entered score, tells its players, and finds nothing on a second run", async () => {
    await withDb(async (db) => {
      const m = await setUpMatch(db, { rated: true, groupRated: false });

      const result = await confirmEnteredScores(db);

      expect(result.confirmed).toEqual([m.matchId]);
      expect(result.failed).toEqual([]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      const rated = await db.query.ratingEvents.findMany({
        where: eq(ratingEvents.matchId, m.matchId),
        columns: { userId: true },
      });
      expect(rated.map((event) => event.userId).sort()).toEqual(
        [m.a.id, m.b.id, m.c.id, m.d.id].sort(),
      );
      const finished = await db.query.notifications.findMany({
        where: eq(notifications.type, "game_finished"),
        columns: { recipientUserId: true },
      });
      expect(finished.map((row) => row.recipientUserId)).toEqual(
        expect.arrayContaining([m.a.id, m.b.id, m.c.id, m.d.id]),
      );

      const again = await confirmEnteredScores(db);
      expect(again.entered).toEqual([]);
      expect(again.confirmed).toEqual([]);
    });
  });

  it("completes scores in the order they were entered", async () => {
    await withDb(async (db) => {
      const later = await setUpMatch(db, { rated: true, groupRated: false });
      const earlier = await anotherMatch(db, later);
      await db
        .update(matchResultConfirmations)
        .set({ confirmedAt: new Date("2026-01-02T10:00:00Z") })
        .where(eq(matchResultConfirmations.matchId, later.matchId));
      await db
        .update(matchResultConfirmations)
        .set({ confirmedAt: new Date("2026-01-01T10:00:00Z") })
        .where(eq(matchResultConfirmations.matchId, earlier.matchId));

      const result = await confirmEnteredScores(db);

      expect(result.confirmed).toEqual([earlier.matchId, later.matchId]);
    });
  });

  it("leaves a score nobody stands behind, and lists it", async () => {
    await withDb(async (db) => {
      const m = await setUpMatch(db, { rated: true, groupRated: false });
      await db
        .delete(matchResultConfirmations)
        .where(eq(matchResultConfirmations.matchId, m.matchId));

      const result = await confirmEnteredScores(db);

      expect(result.confirmed).toEqual([]);
      expect(result.unconfirmed.map((entry) => entry.matchId)).toEqual([
        m.matchId,
      ]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.PENDING);
    });
  });

  it("leaves a cancelled Game and a Match marked not finished", async () => {
    await withDb(async (db) => {
      const cancelled = await setUpMatch(db, {
        rated: true,
        groupRated: false,
      });
      const notFinished = await anotherMatch(db, cancelled);
      await db
        .update(games)
        .set({ cancelledAt: new Date() })
        .where(eq(games.id, cancelled.gameId));
      await db
        .update(matches)
        .set({ notFinishedAt: new Date() })
        .where(eq(matches.id, notFinished.matchId));

      const result = await confirmEnteredScores(db);

      expect(result.entered).toEqual([]);
      expect(result.unconfirmed).toEqual([]);
      expect(result.confirmed).toEqual([]);
      expect(await statusOf(db, cancelled.matchId)).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(await statusOf(db, notFinished.matchId)).toBe(
        MatchStatusEnum.PENDING,
      );
    });
  });
});
