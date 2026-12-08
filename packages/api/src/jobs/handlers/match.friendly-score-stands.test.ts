import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import type { Db } from "@repo/db";
import {
  MatchStatusEnum,
  games,
  matches,
  matchResultConfirmations,
  notifications,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { FRIENDLY_SCORE_STANDS_AFTER_MS } from "#src/games/match-result-confirmations";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { friendlyScoreStandsJobKey } from "#src/jobs/specs";
import { setUpMatch } from "#src/ratings/group-rated-match.test-support";
import { gameById } from "#src/routers/games/byId";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { saveScore } from "#src/routers/games/saveScore";

import { handle, jobName, payloadSchema } from "./match.friendly-score-stands";

const MINUTE = 60_000;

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

async function enteredAt(db: TestDatabase, matchId: string) {
  const rows = await db
    .select({ confirmedAt: matchResultConfirmations.confirmedAt })
    .from(matchResultConfirmations)
    .where(eq(matchResultConfirmations.matchId, matchId));
  return new Date(Math.min(...rows.map((row) => row.confirmedAt.getTime())));
}

/** A Verified Group's Friendly game that finished an hour ago, with a score only a's side has confirmed. */
async function enteredGroupGame(
  db: TestDatabase,
  sameGroupAs?: Awaited<ReturnType<typeof setUpMatch>>,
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
  const entered = await enteredAt(db, g.matchId);
  return {
    ...g,
    standsAt: new Date(entered.getTime() + FRIENDLY_SCORE_STANDS_AFTER_MS),
  };
}

async function matchOf(db: TestDatabase, matchId: string) {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, matchId),
  });
  if (!match) {
    throw new Error("Expected the Match");
  }
  return match;
}

async function askedToConfirm(db: TestDatabase, gameId: string) {
  const rows = await db.query.notifications.findMany({
    where: eq(notifications.gameId, gameId),
  });
  return rows
    .filter((row) => row.type === "match_score_to_confirm")
    .map((row) => row.recipientUserId)
    .sort();
}

describe("match.friendly-score-stands", () => {
  const jobs = recordJobs();

  it("is named for the Friendly game's score and takes a Match id", () => {
    expect(jobName).toBe("match.friendly-score-stands");
    expect(payloadSchema.safeParse({ matchId: "nope" }).success).toBe(false);
  });

  it("completes and rates a score the other side did not answer in two hours", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      await handle(asDb(db), { matchId: g.matchId }, undefined, g.standsAt);

      const match = await matchOf(db, g.matchId);
      expect(match.status).toBe(MatchStatusEnum.COMPLETED);
      expect(match.scoreStoodAt).not.toBeNull();
      expect(match.stoodUnconfirmedAt).toBeNull();
      expect(
        await db.query.ratingEvents.findMany({
          where: eq(ratingEvents.matchId, g.matchId),
        }),
      ).toHaveLength(4);

      const details = await gameById(asDb(db), {
        gameId: g.gameId,
        userId: g.c.id,
      });
      expect(details.matchResultConfirmation).toMatchObject({
        scoreStood: true,
        confirmedByOrganizer: false,
      });
      expect(details.confirmWindow).toBeNull();
    });
  });

  it("moves itself to the moment the score stands when it wakes early", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      jobs.clear();
      await handle(
        asDb(db),
        { matchId: g.matchId },
        undefined,
        new Date(g.standsAt.getTime() - 1000),
      );

      expect((await matchOf(db, g.matchId)).status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(jobs.added).toHaveLength(1);
      expect(jobs.added[0]).toMatchObject({
        key: friendlyScoreStandsJobKey(g.matchId),
        runAt: g.standsAt,
      });
    });
  });

  it("counts the two hours from the Game's finish time when the score was entered before it", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      const windowEnd = new Date(g.standsAt.getTime() + 30 * MINUTE);
      await db.update(games).set({ windowEnd }).where(eq(games.id, g.gameId));
      const standsAt = new Date(
        windowEnd.getTime() + FRIENDLY_SCORE_STANDS_AFTER_MS,
      );

      jobs.clear();
      await handle(asDb(db), { matchId: g.matchId }, undefined, g.standsAt);
      expect((await matchOf(db, g.matchId)).status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(jobs.added[0]).toMatchObject({ runAt: standsAt });

      await handle(asDb(db), { matchId: g.matchId }, undefined, standsAt);
      expect((await matchOf(db, g.matchId)).status).toBe(
        MatchStatusEnum.COMPLETED,
      );
    });
  });

  it("leaves a Match the other side confirmed, a cancelled Game and a Public Game alone", async () => {
    await withDb(async (db) => {
      const confirmed = await enteredGroupGame(db);
      await confirmMatchResult(asDb(db), {
        gameId: confirmed.gameId,
        matchId: confirmed.matchId,
        userId: confirmed.c.id,
      });
      await handle(
        asDb(db),
        { matchId: confirmed.matchId },
        undefined,
        confirmed.standsAt,
      );
      expect((await matchOf(db, confirmed.matchId)).scoreStoodAt).toBeNull();

      const cancelled = await enteredGroupGame(db, confirmed);
      await db
        .update(games)
        .set({ cancelledAt: new Date() })
        .where(eq(games.id, cancelled.gameId));
      await handle(
        asDb(db),
        { matchId: cancelled.matchId },
        undefined,
        cancelled.standsAt,
      );
      expect((await matchOf(db, cancelled.matchId)).status).toBe(
        MatchStatusEnum.PENDING,
      );

      const publicGame = await enteredGroupGame(db, confirmed);
      await db
        .update(games)
        .set({ groupId: null, isPublic: true })
        .where(eq(games.id, publicGame.gameId));
      await handle(
        asDb(db),
        { matchId: publicGame.matchId },
        undefined,
        publicGame.standsAt,
      );
      expect((await matchOf(db, publicGame.matchId)).status).toBe(
        MatchStatusEnum.PENDING,
      );
    });
  });

  it("is enqueued by a first entry, which also asks the other side, and shows the time left on Game details", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);

      expect(jobs.added).toContainEqual(
        expect.objectContaining({
          key: friendlyScoreStandsJobKey(g.matchId),
          runAt: g.standsAt,
        }),
      );
      expect(await askedToConfirm(db, g.gameId)).toEqual(
        [g.c.id, g.d.id].sort(),
      );

      const forOtherSide = await gameById(asDb(db), {
        gameId: g.gameId,
        userId: g.c.id,
      });
      expect(forOtherSide.confirmWindow).toMatchObject({
        closesAt: g.standsAt,
        viewerMayConfirm: true,
        counts: true,
      });
      const forEnterer = await gameById(asDb(db), {
        gameId: g.gameId,
        userId: g.a.id,
      });
      expect(forEnterer.confirmWindow).toMatchObject({
        viewerMayConfirm: false,
        counts: true,
      });
    });
  });

  it("stands when the Game is read after the two hours, whether or not the Job ran", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      const twoHoursAgo = new Date(
        Date.now() - FRIENDLY_SCORE_STANDS_AFTER_MS - MINUTE,
      );
      await db
        .update(matchResultConfirmations)
        .set({ confirmedAt: twoHoursAgo })
        .where(eq(matchResultConfirmations.matchId, g.matchId));
      await db
        .update(games)
        .set({ windowEnd: twoHoursAgo })
        .where(eq(games.id, g.gameId));

      const details = await gameById(asDb(db), {
        gameId: g.gameId,
        userId: g.c.id,
      });
      expect(details.matchResultConfirmation?.scoreStood).toBe(true);
      expect((await matchOf(db, g.matchId)).status).toBe(
        MatchStatusEnum.COMPLETED,
      );
    });
  });

  it("starts the two hours again when the other side changes the score", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      const set = await db.query.matchSets.findFirst({
        where: (table, { eq: equals }) => equals(table.matchId, g.matchId),
      });
      jobs.clear();
      await saveScore(asDb(db), {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.c.id,
        sets: [{ setId: set!.id, slot1GamesWon: 2, slot2GamesWon: 6 }],
      });

      const changedAt = await enteredAt(db, g.matchId);
      expect(changedAt.getTime()).toBeGreaterThanOrEqual(
        g.standsAt.getTime() - FRIENDLY_SCORE_STANDS_AFTER_MS,
      );
      expect(jobs.added).toContainEqual(
        expect.objectContaining({
          key: friendlyScoreStandsJobKey(g.matchId),
          runAt: new Date(changedAt.getTime() + FRIENDLY_SCORE_STANDS_AFTER_MS),
        }),
      );
      expect(await askedToConfirm(db, g.gameId)).toEqual(
        [g.a.id, g.b.id, g.c.id, g.d.id].sort(),
      );
    });
  });

  it("starts the two hours from the first confirmation on a Match reopened for a wrong score", async () => {
    await withDb(async (db) => {
      const g = await enteredGroupGame(db);
      await handle(asDb(db), { matchId: g.matchId }, undefined, g.standsAt);
      await reportWrongScore(asDb(db), {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.a.id,
      });
      const reopened = await matchOf(db, g.matchId);
      expect(reopened.status).toBe(MatchStatusEnum.PENDING);
      expect(reopened.scoreStoodAt).toBeNull();

      jobs.clear();
      await confirmMatchResult(asDb(db), {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.d.id,
      });
      const confirmedAt = await enteredAt(db, g.matchId);
      expect(jobs.added).toContainEqual(
        expect.objectContaining({
          key: friendlyScoreStandsJobKey(g.matchId),
          runAt: new Date(
            confirmedAt.getTime() + FRIENDLY_SCORE_STANDS_AFTER_MS,
          ),
        }),
      );
      expect((await matchOf(db, g.matchId)).status).toBe(
        MatchStatusEnum.PENDING,
      );
    });
  });
});
