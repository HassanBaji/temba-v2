import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import type { Db } from "@repo/db";
import {
  MatchStatusEnum,
  games,
  matches,
  matchResultConfirmations,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { standWaitingFriendlyScores } from "#src/games/friendly-score-stands";
import { FRIENDLY_SCORE_STANDS_AFTER_MS } from "#src/games/match-result-confirmations";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { friendlyScoreStandsJobKey } from "#src/jobs/specs";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";

const HOUR = 60 * 60 * 1000;

type Entered = Awaited<ReturnType<typeof setUpMatch>>;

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

/** Another scored Friendly game on the same Group, finished and entered that many hours ago. */
async function enteredHoursAgo(
  db: TestDatabase,
  hours: number,
  sameGroupAs?: Entered,
) {
  const g = await setUpMatch(
    db,
    { rated: true, groupRated: false },
    sameGroupAs && {
      players: [sameGroupAs.a, sameGroupAs.b, sameGroupAs.c, sameGroupAs.d],
      groupId: sameGroupAs.groupId,
      venueId: sameGroupAs.venueId,
    },
  );
  const at = new Date(Date.now() - hours * HOUR);
  await db
    .update(matchResultConfirmations)
    .set({ confirmedAt: at })
    .where(eq(matchResultConfirmations.matchId, g.matchId));
  await db.update(games).set({ windowEnd: at }).where(eq(games.id, g.gameId));
  return { ...g, enteredAt: at };
}

async function statusOf(db: TestDatabase, matchId: string) {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, matchId),
  });
  return match?.status;
}

describe("standWaitingFriendlyScores", () => {
  const jobs = recordJobs();

  it("writes nothing on a dry run and reports what would happen, oldest Game first", async () => {
    await withDb(async (db) => {
      const yesterday = await enteredHoursAgo(db, 30);
      const lastWeek = await enteredHoursAgo(db, 170, yesterday);
      const justNow = await enteredHoursAgo(db, 1, yesterday);
      jobs.clear();

      const report = await standWaitingFriendlyScores(asDb(db), new Date(), {
        apply: false,
      });

      expect(report.map((score) => [score.matchId, score.outcome])).toEqual([
        [lastWeek.matchId, "stood"],
        [yesterday.matchId, "stood"],
        [justNow.matchId, "scheduled"],
      ]);
      expect(jobs.added).toHaveLength(0);
      for (const g of [yesterday, lastWeek, justNow]) {
        expect(await statusOf(db, g.matchId)).toBe(MatchStatusEnum.PENDING);
      }
    });
  });

  it("lets every due score stand and count, and gives the rest their Job", async () => {
    await withDb(async (db) => {
      const due = await enteredHoursAgo(db, 30);
      const justNow = await enteredHoursAgo(db, 1, due);
      jobs.clear();

      const report = await standWaitingFriendlyScores(asDb(db), new Date(), {
        apply: true,
      });

      expect(report).toHaveLength(2);
      const stood = await db.query.matches.findFirst({
        where: eq(matches.id, due.matchId),
      });
      expect(stood?.status).toBe(MatchStatusEnum.COMPLETED);
      expect(stood?.scoreStoodAt).not.toBeNull();
      expect(
        await db.query.ratingEvents.findMany({
          where: eq(ratingEvents.matchId, due.matchId),
        }),
      ).toHaveLength(4);

      expect(await statusOf(db, justNow.matchId)).toBe(MatchStatusEnum.PENDING);
      expect(jobs.added).toContainEqual(
        expect.objectContaining({
          key: friendlyScoreStandsJobKey(justNow.matchId),
          runAt: new Date(
            justNow.enteredAt.getTime() + FRIENDLY_SCORE_STANDS_AFTER_MS,
          ),
        }),
      );

      const again = await standWaitingFriendlyScores(asDb(db), new Date(), {
        apply: true,
      });
      expect(again.map((score) => score.matchId)).toEqual([justNow.matchId]);
    });
  });

  it("leaves alone a confirmed Match, a cancelled Game, a Public Game and a Match with no confirmation", async () => {
    await withDb(async (db) => {
      const confirmed = await enteredHoursAgo(db, 30);
      await confirmMatchResult(asDb(db), {
        gameId: confirmed.gameId,
        matchId: confirmed.matchId,
        userId: confirmed.c.id,
      });
      const cancelled = await enteredHoursAgo(db, 30, confirmed);
      await db
        .update(games)
        .set({ cancelledAt: new Date() })
        .where(eq(games.id, cancelled.gameId));
      const publicGame = await enteredHoursAgo(db, 30, confirmed);
      await db
        .update(games)
        .set({ groupId: null, isPublic: true })
        .where(eq(games.id, publicGame.gameId));
      const unconfirmed = await enteredHoursAgo(db, 30, confirmed);
      await db
        .delete(matchResultConfirmations)
        .where(eq(matchResultConfirmations.matchId, unconfirmed.matchId));

      const report = await standWaitingFriendlyScores(asDb(db), new Date(), {
        apply: true,
      });

      expect(report).toEqual([]);
      for (const g of [cancelled, publicGame, unconfirmed]) {
        expect(await statusOf(db, g.matchId)).toBe(MatchStatusEnum.PENDING);
      }
    });
  });
});
