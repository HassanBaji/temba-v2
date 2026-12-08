import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  MatchStatusEnum,
  matches,
  matchResultConfirmations,
  notifications,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { messagesFor } from "@repo/i18n/messages";

import { recordJobs } from "#src/jobs/job-sink.test-support";
import { confirmWindowJobKey } from "#src/jobs/specs";
import { gameById } from "#src/routers/games/byId";
import { completeMatch } from "#src/routers/games/completeMatch";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { seatedPublicGame } from "#src/routers/games/public-game.test-support";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { saveScore } from "#src/routers/games/saveScore";
import { scoreSet } from "#src/routers/games/scoreSet";

const DAY = 24 * 60 * 60 * 1000;

type PublicGame = Awaited<ReturnType<typeof seatedPublicGame>>;

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

async function matchRow(db: TestDatabase, matchId: string) {
  return db.query.matches.findFirst({ where: eq(matches.id, matchId) });
}

async function confirmedUserIds(db: TestDatabase, matchId: string) {
  const rows = await db.query.matchResultConfirmations.findMany({
    where: eq(matchResultConfirmations.matchId, matchId),
  });
  return rows.map((row) => row.userId).sort();
}

async function backdateConfirmations(
  db: TestDatabase,
  matchId: string,
  at: Date,
) {
  await db
    .update(matchResultConfirmations)
    .set({ confirmedAt: at })
    .where(eq(matchResultConfirmations.matchId, matchId));
}

async function askedToConfirm(db: TestDatabase, gameId: string) {
  const rows = await db.query.notifications.findMany({
    where: and(
      eq(notifications.gameId, gameId),
      eq(notifications.type, "match_score_to_confirm"),
    ),
  });
  return rows.map((row) => row.recipientUserId).sort();
}

function saveWhole(
  db: TestDatabase,
  g: PublicGame,
  userId: string,
  score = { slot1GamesWon: 6, slot2GamesWon: 3 },
) {
  return saveScore(db, {
    gameId: g.gameId,
    matchId: g.matchId,
    userId,
    sets: [{ setId: g.setId, ...score }],
  });
}

function saveOneSet(
  db: TestDatabase,
  g: PublicGame,
  userId: string,
  score = { slot1GamesWon: 6, slot2GamesWon: 3 },
) {
  return scoreSet(db, {
    gameId: g.gameId,
    matchId: g.matchId,
    setId: g.setId,
    userId,
    ...score,
  });
}

describe("Public Game score confirmation (ADR-0123)", () => {
  const jobs = recordJobs();

  function windowJob(matchId: string) {
    return jobs.added.find((job) => job.key === confirmWindowJobKey(matchId));
  }

  async function expectCountedForTembaLevel(db: TestDatabase, g: PublicGame) {
    const match = await matchRow(db, g.matchId);
    expect(match?.status).toBe(MatchStatusEnum.COMPLETED);
    expect(match?.stoodUnconfirmedAt).toBeNull();
    const events = await db.query.ratingEvents.findMany({
      where: eq(ratingEvents.matchId, g.matchId),
    });
    expect(events.map((event) => event.userId).sort()).toEqual(
      [g.creator, g.b, g.c, g.d].sort(),
    );
    expect(events.every((event) => event.weight === 1)).toBe(true);
  }

  async function expectNoClock(db: TestDatabase, g: PublicGame) {
    expect(windowJob(g.matchId)).toBeUndefined();
    expect(await askedToConfirm(db, g.gameId)).toEqual([]);
    const details = await gameById(db, { gameId: g.gameId, userId: g.c });
    expect(details.confirmWindow).toBeNull();
  }

  it("counts for Temba Level as soon as one player saves the score", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveWhole(db, g, g.c);

      await expectCountedForTembaLevel(db, g);
      expect(await confirmedUserIds(db, g.matchId)).toEqual([g.c]);
      await expectNoClock(db, g);
      const details = await gameById(db, { gameId: g.gameId, userId: g.d });
      expect(details.matches[0]?.stoodUnconfirmed).toBe(false);
      expect(details.matchResultConfirmation?.confirmedByOrganizer).toBe(false);
    });
  });

  it("counts on its creator's entry too", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveWhole(db, g, g.creator);

      await expectCountedForTembaLevel(db, g);
      expect(await confirmedUserIds(db, g.matchId)).toEqual([g.creator]);
      await expectNoClock(db, g);
    });
  });

  it("leaves a score entered one Set at a time pending, with no clock and no Organizer's door for its creator", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await expect(
        completeMatch(db, {
          gameId: g.gameId,
          matchId: g.matchId,
          userId: g.creator,
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: messagesFor("en").game.errors.completeOrganizerOnly,
      } satisfies Partial<TRPCError>);
      await expect(
        confirmMatchResult(db, {
          gameId: g.gameId,
          matchId: g.matchId,
          userId: g.creator,
          slot: 2,
        }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(await confirmedUserIds(db, g.matchId)).toEqual([g.creator]);
      await expectNoClock(db, g);
    });
  });

  it("completes a score entered one Set at a time on one confirmation and rates at weight 1", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await confirmMatchResult(db, {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.c,
      });

      await expectCountedForTembaLevel(db, g);
      const details = await gameById(db, {
        gameId: g.gameId,
        userId: g.c,
      });
      expect(details.matches[0]?.stoodUnconfirmed).toBe(false);
      expect(details.confirmWindow).toBeNull();
      expect(details.matchResultConfirmation?.confirmedByOrganizer).toBe(false);
    });
  });

  it("completes on a confirmation from the side that entered the score", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await confirmMatchResult(db, {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.b,
      });

      await expectCountedForTembaLevel(db, g);
      expect(await confirmedUserIds(db, g.matchId)).toEqual(
        [g.creator, g.b].sort(),
      );
    });
  });

  it("keeps only the confirmation of whoever changed a Set, and starts no clock", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await saveOneSet(db, g, g.c, { slot1GamesWon: 3, slot2GamesWon: 6 });

      expect(await confirmedUserIds(db, g.matchId)).toEqual([g.c]);
      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      await expectNoClock(db, g);

      await confirmMatchResult(db, {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.d,
      });
      await expectCountedForTembaLevel(db, g);
    });
  });

  it("counts a confirmation however long after the score was entered", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await backdateConfirmations(
        db,
        g.matchId,
        new Date(Date.now() - DAY - 60_000),
      );
      await confirmMatchResult(db, {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.c,
      });

      await expectCountedForTembaLevel(db, g);
      const details = await gameById(db, {
        gameId: g.gameId,
        userId: g.c,
      });
      expect(details.matches[0]?.stoodUnconfirmed).toBe(false);
      expect(details.matchResultConfirmation?.confirmedByOrganizer).toBe(false);
    });
  });

  it("counts the same score saved by the other side however long after it was entered", async () => {
    await withDb(async (db) => {
      const g = await seatedPublicGame(db);
      await saveOneSet(db, g, g.creator);
      await backdateConfirmations(
        db,
        g.matchId,
        new Date(Date.now() - DAY - 60_000),
      );
      await saveWhole(db, g, g.c);

      await expectCountedForTembaLevel(db, g);
      expect(await confirmedUserIds(db, g.matchId)).toEqual(
        [g.creator, g.c].sort(),
      );
    });
  });

  describe("a Match reopened by a wrong-score report", () => {
    /** Saved 6-3 by `c`, then reopened by the creator: the Sets stay and the confirmations go. */
    async function reopened(db: TestDatabase) {
      const g = await seatedPublicGame(db);
      await saveWhole(db, g, g.c);
      await reportWrongScore(db, {
        gameId: g.gameId,
        matchId: g.matchId,
        userId: g.creator,
      });
      expect((await matchRow(db, g.matchId))?.status).toBe(
        MatchStatusEnum.PENDING,
      );
      expect(await confirmedUserIds(db, g.matchId)).toEqual([]);
      expect(
        await db.query.ratingEvents.findMany({
          where: eq(ratingEvents.matchId, g.matchId),
        }),
      ).toHaveLength(0);
      await db.delete(notifications);
      jobs.clear();
      return g;
    }

    it("counts again on one confirm tap", async () => {
      await withDb(async (db) => {
        const g = await reopened(db);
        await confirmMatchResult(db, {
          gameId: g.gameId,
          matchId: g.matchId,
          userId: g.c,
        });

        await expectCountedForTembaLevel(db, g);
        expect(await confirmedUserIds(db, g.matchId)).toEqual([g.c]);
        await expectNoClock(db, g);
      });
    });

    it("counts again when the same score is saved whole, and not when its Set is saved unchanged", async () => {
      await withDb(async (db) => {
        const g = await reopened(db);
        await saveOneSet(db, g, g.creator);
        expect((await matchRow(db, g.matchId))?.status).toBe(
          MatchStatusEnum.PENDING,
        );
        expect(await confirmedUserIds(db, g.matchId)).toEqual([]);

        await saveWhole(db, g, g.creator);
        await expectCountedForTembaLevel(db, g);
        expect(await confirmedUserIds(db, g.matchId)).toEqual([g.creator]);
        await expectNoClock(db, g);
      });
    });

    it("counts again when a changed score is saved", async () => {
      await withDb(async (db) => {
        const g = await reopened(db);
        await saveWhole(db, g, g.b, { slot1GamesWon: 6, slot2GamesWon: 4 });

        await expectCountedForTembaLevel(db, g);
        expect(await confirmedUserIds(db, g.matchId)).toEqual([g.b]);
        await expectNoClock(db, g);
      });
    });
  });
});
