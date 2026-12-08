import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  MatchStatusEnum,
  matchResultConfirmations,
  matchScoreChanges,
  matchSets,
  matches,
  notifications,
  ratingEvents,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import {
  insertUser,
  setUpMatch,
} from "#src/ratings/group-rated-match.test-support";
import { gameById } from "#src/routers/games/byId";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { saveScore } from "#src/routers/games/saveScore";
import { scoreSet } from "#src/routers/games/scoreSet";

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

/**
 * a and b beat c and d 6–2 in the first Set, entered by a through the
 * per-Set door, so the Match still waits on a confirmation.
 */
async function scoredMatch(db: TestDatabase) {
  const m = await setUpMatch(db, { rated: true, groupRated: false });
  const sets = await db.query.matchSets.findMany({
    where: eq(matchSets.matchId, m.matchId),
    orderBy: asc(matchSets.setNumber),
  });
  return { ...m, sets, base: { gameId: m.gameId, matchId: m.matchId } };
}

async function confirmedUserIds(db: TestDatabase, matchId: string) {
  const rows = await db.query.matchResultConfirmations.findMany({
    where: eq(matchResultConfirmations.matchId, matchId),
  });
  return rows.map((row) => row.userId).sort();
}

async function statusOf(db: TestDatabase, matchId: string) {
  const match = await db.query.matches.findFirst({
    where: eq(matches.id, matchId),
  });
  return match?.status;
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

async function ratedUserIds(db: TestDatabase, matchId: string) {
  const events = await db.query.ratingEvents.findMany({
    where: eq(ratingEvents.matchId, matchId),
  });
  return events.map((event) => event.userId).sort();
}

async function notesOf(db: TestDatabase, matchId: string) {
  return db.query.matchScoreChanges.findMany({
    where: eq(matchScoreChanges.matchId, matchId),
  });
}

type ScoredMatch = Awaited<ReturnType<typeof scoredMatch>>;

function everyone(m: ScoredMatch) {
  return [m.a.id, m.b.id, m.c.id, m.d.id].sort();
}

/** The Match completed on its 6–2, then reopened by its Organizer as wrong. */
async function reopenedMatch(db: TestDatabase) {
  const m = await scoredMatch(db);
  await saveScore(db, {
    ...m.base,
    userId: m.a.id,
    sets: [{ setId: m.sets[0]!.id, slot1GamesWon: 6, slot2GamesWon: 2 }],
  });
  await reportWrongScore(db, { ...m.base, userId: m.a.id });
  return m;
}

describe("games.saveScore", () => {
  it("completes and rates the Match on its first whole score, with the saver's confirmation and no note", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      await db
        .update(matchSets)
        .set({ slot1GamesWon: null, slot2GamesWon: null })
        .where(eq(matchSets.matchId, m.matchId));
      await db.delete(matchResultConfirmations);

      const saved = await saveScore(db, {
        ...m.base,
        userId: m.d.id,
        sets: [
          { setId: m.sets[0]!.id, slot1GamesWon: 4, slot2GamesWon: 6 },
          { setId: m.sets[1]!.id, slot1GamesWon: 5, slot2GamesWon: 7 },
        ],
      });

      expect(saved).toEqual({ ok: true, changed: true });
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.d.id]);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
      expect(await notesOf(db, m.matchId)).toEqual([]);
      expect(await askedToConfirm(db, m.gameId)).toEqual([]);

      const view = await gameById(db, { gameId: m.gameId, userId: m.a.id });
      expect(view.matches[0]?.stoodUnconfirmed).toBe(false);
      expect(view.matchResultConfirmation).toMatchObject({
        confirmedUserIds: [m.d.id],
        confirmedByOrganizer: false,
      });
      expect(view.matchResultConfirmation?.sideConfirmedUserIds.sort()).toEqual(
        [m.c.id, m.d.id].sort(),
      );
      expect(view.matchResultConfirmation?.confirmedAt).toBeInstanceOf(Date);
    });
  });

  it("changes a score entered Set by Set as a whole: only the changer's confirmation stays, the note says what it replaced and why, and the Match completes", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      const [first, second] = m.sets;

      const saved = await saveScore(db, {
        ...m.base,
        userId: m.c.id,
        sets: [
          { setId: first!.id, slot1GamesWon: 2, slot2GamesWon: 6 },
          { setId: second!.id, slot1GamesWon: 3, slot2GamesWon: 6 },
        ],
        reason: "sets_swapped",
      });

      expect(saved).toEqual({ ok: true, changed: true });
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.c.id]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
      expect(await askedToConfirm(db, m.gameId)).toEqual([]);

      const notes = await notesOf(db, m.matchId);
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatchObject({
        changedByUserId: m.c.id,
        reason: "sets_swapped",
        previousSets: [
          { setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 2 },
          { setNumber: 2, slot1GamesWon: null, slot2GamesWon: null },
          { setNumber: 3, slot1GamesWon: null, slot2GamesWon: null },
        ],
      });
    });
  });

  it("takes the same score saved again as an agreement: the Match completes, with no note", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);

      const saved = await saveScore(db, {
        ...m.base,
        userId: m.c.id,
        sets: [{ setId: m.sets[0]!.id, slot1GamesWon: 6, slot2GamesWon: 2 }],
        reason: "other",
      });

      expect(saved).toEqual({ ok: true, changed: false });
      expect(await confirmedUserIds(db, m.matchId)).toEqual(
        [m.a.id, m.c.id].sort(),
      );
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
      expect(await notesOf(db, m.matchId)).toEqual([]);
      expect(await askedToConfirm(db, m.gameId)).toEqual([]);
    });
  });

  it("completes a Match reopened as wrong when its score is saved again unchanged", async () => {
    await withDb(async (db) => {
      const m = await reopenedMatch(db);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.PENDING);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([]);
      expect(await ratedUserIds(db, m.matchId)).toEqual([]);

      const saved = await saveScore(db, {
        ...m.base,
        userId: m.b.id,
        sets: [{ setId: m.sets[0]!.id, slot1GamesWon: 6, slot2GamesWon: 2 }],
      });

      expect(saved).toEqual({ ok: true, changed: false });
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.b.id]);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
      expect(await notesOf(db, m.matchId)).toEqual([]);
    });
  });

  it("completes a Match reopened as wrong on a changed score, and notes what it replaced", async () => {
    await withDb(async (db) => {
      const m = await reopenedMatch(db);

      const saved = await saveScore(db, {
        ...m.base,
        userId: m.c.id,
        sets: [{ setId: m.sets[0]!.id, slot1GamesWon: 6, slot2GamesWon: 4 }],
        reason: "set_score_wrong",
      });

      expect(saved).toEqual({ ok: true, changed: true });
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.COMPLETED);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.c.id]);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
      expect(await askedToConfirm(db, m.gameId)).toEqual([]);
      const notes = await notesOf(db, m.matchId);
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatchObject({
        changedByUserId: m.c.id,
        reason: "set_score_wrong",
        previousSets: [
          { setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 2 },
          {},
          {},
        ],
      });
    });
  });

  it("keeps one note per Match, for the score as it stands", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      const setId = m.sets[0]!.id;
      await saveScore(db, {
        ...m.base,
        userId: m.c.id,
        sets: [{ setId, slot1GamesWon: 6, slot2GamesWon: 4 }],
        reason: "set_score_wrong",
      });
      expect(await notesOf(db, m.matchId)).toHaveLength(1);

      await reportWrongScore(db, { ...m.base, userId: m.a.id });
      expect(await notesOf(db, m.matchId)).toEqual([]);

      await saveScore(db, {
        ...m.base,
        userId: m.b.id,
        sets: [{ setId, slot1GamesWon: 6, slot2GamesWon: 2 }],
      });

      const notes = await notesOf(db, m.matchId);
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatchObject({
        changedByUserId: m.b.id,
        reason: null,
        previousSets: [
          { setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 4 },
          {},
          {},
        ],
      });
    });
  });

  it("drops the note when a Set is saved through the per-Set door, which enters the score afresh", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      // Left by a score changed before whole scores completed a Match.
      await db.insert(matchScoreChanges).values({
        matchId: m.matchId,
        changedByUserId: m.a.id,
        reason: "set_score_wrong",
        previousSets: [{ setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 4 }],
      });
      const waiting = await gameById(db, { gameId: m.gameId, userId: m.c.id });
      expect(waiting.matchResultConfirmation?.scoreEntry).toMatchObject({
        enteredByUserId: m.a.id,
        change: { reason: "set_score_wrong" },
      });

      await scoreSet(db, {
        ...m.base,
        setId: m.sets[0]!.id,
        userId: m.d.id,
        slot1GamesWon: 7,
        slot2GamesWon: 5,
      });

      expect(await notesOf(db, m.matchId)).toEqual([]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.PENDING);
      const view = await gameById(db, { gameId: m.gameId, userId: m.a.id });
      expect(view.matchResultConfirmation?.scoreEntry).toMatchObject({
        enteredByUserId: m.d.id,
        change: null,
      });
    });
  });

  it("refuses a score over a completed Match, which a player disputes instead", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      const setId = m.sets[0]!.id;
      await saveScore(db, {
        ...m.base,
        userId: m.a.id,
        sets: [{ setId, slot1GamesWon: 6, slot2GamesWon: 2 }],
      });

      await expect(
        saveScore(db, {
          ...m.base,
          userId: m.c.id,
          sets: [{ setId, slot1GamesWon: 2, slot2GamesWon: 6 }],
        }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      const sets = await db.query.matchSets.findMany({
        where: eq(matchSets.matchId, m.matchId),
        orderBy: asc(matchSets.setNumber),
      });
      expect([sets[0]?.slot1GamesWon, sets[0]?.slot2GamesWon]).toEqual([6, 2]);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.a.id]);
      expect(await ratedUserIds(db, m.matchId)).toEqual(everyone(m));
    });
  });

  it("refuses a Set of another Match, games out of range, and a User who did not play", async () => {
    await withDb(async (db) => {
      const m = await scoredMatch(db);
      const outsider = await insertUser(db, "outsider");
      const setId = m.sets[0]!.id;

      await expect(
        saveScore(db, {
          ...m.base,
          userId: m.c.id,
          sets: [
            { setId: crypto.randomUUID(), slot1GamesWon: 6, slot2GamesWon: 1 },
          ],
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        saveScore(db, {
          ...m.base,
          userId: m.c.id,
          sets: [{ setId, slot1GamesWon: 8, slot2GamesWon: 1 }],
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(
        saveScore(db, {
          ...m.base,
          userId: outsider.id,
          sets: [{ setId, slot1GamesWon: 6, slot2GamesWon: 1 }],
        }),
      ).rejects.toBeInstanceOf(TRPCError);
      expect(await confirmedUserIds(db, m.matchId)).toEqual([m.a.id]);
      expect(await statusOf(db, m.matchId)).toBe(MatchStatusEnum.PENDING);
    });
  });
});
