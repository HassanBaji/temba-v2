import { and, asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  gamePlayers,
  games,
  matches,
  matchResultConfirmations,
  matchSets,
  notifications,
  user,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { notificationCopy } from "@repo/domain/notification-copy";

import {
  insertUser,
  setUpMatch,
} from "#src/ratings/group-rated-match.test-support";
import { confirmMatchResult } from "#src/routers/games/confirmMatchResult";
import { markMatchNotPlayed } from "#src/routers/games/markMatchNotPlayed";
import { saveScore } from "#src/routers/games/saveScore";
import { listNotifications } from "#src/routers/notifications/list";
import { listScoreReminders } from "#src/routers/notifications/scoreReminders";

const HOUR_MS = 60 * 60 * 1000;

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

/** a and b against c and d, over for an hour with no score entered. */
async function unscoredMatch(db: TestDatabase) {
  const m = await setUpMatch(db, { rated: true, groupRated: false });
  await db
    .delete(matchResultConfirmations)
    .where(eq(matchResultConfirmations.matchId, m.matchId));
  await db
    .update(matchSets)
    .set({ slot1GamesWon: null, slot2GamesWon: null })
    .where(eq(matchSets.matchId, m.matchId));
  await db.delete(notifications);
  const sets = await db.query.matchSets.findMany({
    where: eq(matchSets.matchId, m.matchId),
    orderBy: asc(matchSets.setNumber),
  });
  return { ...m, sets, base: { gameId: m.gameId, matchId: m.matchId } };
}

type Unscored = Awaited<ReturnType<typeof unscoredMatch>>;

function enterScore(db: TestDatabase, m: Unscored, userId: string) {
  return saveScore(db, {
    ...m.base,
    userId,
    sets: [
      { setId: m.sets[0]!.id, slot1GamesWon: 6, slot2GamesWon: 3 },
      { setId: m.sets[1]!.id, slot1GamesWon: 6, slot2GamesWon: 4 },
    ],
  });
}

async function waitingMatchIds(db: TestDatabase, userId: string, now?: Date) {
  const reminders = await listScoreReminders(db, { userId, now });
  return reminders.map((reminder) => reminder.matchId);
}

async function sublineOf(db: TestDatabase, userId: string, type: string) {
  const { items } = await listNotifications(db, { userId, limit: 20 });
  const item = items.find((row) => row.type === type);
  return item ? notificationCopy(item, "en")?.subline : undefined;
}

describe("notifications.scoreReminders", () => {
  it("reminds all four players from the moment the Game ends, with no end date", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      const game = await db.query.games.findFirst({
        where: eq(games.id, m.gameId),
      });
      const endedAt = game!.windowEnd!.getTime();

      for (const player of [m.a, m.b, m.c, m.d]) {
        expect(await waitingMatchIds(db, player.id)).toEqual([m.matchId]);
      }
      expect(
        await waitingMatchIds(db, m.a.id, new Date(endedAt - 60_000)),
      ).toEqual([]);
      expect(
        await waitingMatchIds(db, m.a.id, new Date(endedAt + 900 * HOUR_MS)),
      ).toEqual([m.matchId]);

      const [reminder] = await listScoreReminders(db, { userId: m.c.id });
      expect(reminder).toMatchObject({
        gameId: m.gameId,
        sport: "padel",
        venueName: "Club",
        partners: ["d"],
      });
      expect([...reminder!.opponents].sort()).toEqual(["a", "b"]);
    });
  });

  it("does not remind an Organizer who did not play", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      const organizer = await insertUser(db, "organizer");
      await db
        .update(games)
        .set({ createdBy: organizer.id, groupId: null })
        .where(eq(games.id, m.gameId));
      expect(await waitingMatchIds(db, organizer.id)).toEqual([]);
    });
  });

  it("does not remind about a cancelled Game, or one missing a player", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await db
        .update(games)
        .set({ cancelledAt: new Date() })
        .where(eq(games.id, m.gameId));
      expect(await waitingMatchIds(db, m.a.id)).toEqual([]);

      await db
        .update(games)
        .set({ cancelledAt: null })
        .where(eq(games.id, m.gameId));
      await db
        .delete(gamePlayers)
        .where(
          and(eq(gamePlayers.gameId, m.gameId), eq(gamePlayers.userId, m.d.id)),
        );
      expect(await waitingMatchIds(db, m.a.id)).toEqual([]);
    });
  });

  it("goes for everyone once a score is in, and tells the enterer who can confirm it", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await enterScore(db, m, m.b.id);

      for (const player of [m.a, m.b, m.c, m.d]) {
        expect(await waitingMatchIds(db, player.id)).toEqual([]);
      }
      expect(await sublineOf(db, m.b.id, "score_added")).toMatch(
        /at Club\. Waiting for c or d to confirm\.$/,
      );
      expect(await sublineOf(db, m.a.id, "score_added")).toBeUndefined();
      const added = await db.query.notifications.findFirst({
        where: eq(notifications.type, "score_added"),
      });
      expect(added?.emailedAt).not.toBeNull();

      await confirmMatchResult(db, { ...m.base, userId: m.c.id });
      expect(await sublineOf(db, m.b.id, "score_added")).toMatch(/at Club\.$/);
    });
  });
});

describe("games.markMatchNotPlayed", () => {
  it("clears the reminder for every player, tells the other three, and keeps a line for the one who marked it", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await markMatchNotPlayed(db, { ...m.base, userId: m.a.id });

      for (const player of [m.a, m.b, m.c, m.d]) {
        expect(await waitingMatchIds(db, player.id)).toEqual([]);
      }
      const rows = await db.query.notifications.findMany({
        where: eq(notifications.type, "match_not_played"),
      });
      expect(rows.map((row) => row.recipientUserId).sort()).toEqual(
        [m.a.id, m.b.id, m.c.id, m.d.id].sort(),
      );
      const emailed = rows.filter((row) => row.emailedAt == null);
      expect(emailed.map((row) => row.recipientUserId)).not.toContain(m.a.id);
      expect(await sublineOf(db, m.a.id, "match_not_played")).toMatch(
        /at Club\. The other three were told\.$/,
      );
      expect(await sublineOf(db, m.d.id, "match_not_played")).toMatch(
        /you can still add the score\.$/,
      );
    });
  });

  it("does not count a guest among the players who were told", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await db
        .update(user)
        .set({
          clerkId: null,
          email: null,
          addedAt: new Date(),
          guestAt: new Date(),
        })
        .where(eq(user.id, m.d.id));
      await markMatchNotPlayed(db, { ...m.base, userId: m.a.id });
      expect(await sublineOf(db, m.a.id, "match_not_played")).toMatch(
        /The other 2 were told\.$/,
      );
    });
  });

  it("tells nobody twice when a second player marks it", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await markMatchNotPlayed(db, { ...m.base, userId: m.a.id });
      await markMatchNotPlayed(db, { ...m.base, userId: m.c.id });
      expect(await db.query.notifications.findMany()).toHaveLength(4);
    });
  });

  it("gives way to a score entered later", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      await markMatchNotPlayed(db, { ...m.base, userId: m.a.id });
      await enterScore(db, m, m.c.id);
      const match = await db.query.matches.findFirst({
        where: eq(matches.id, m.matchId),
      });
      expect(match?.notFinishedAt).toBeNull();
      await confirmMatchResult(db, { ...m.base, userId: m.a.id });
      const settled = await db.query.matches.findFirst({
        where: eq(matches.id, m.matchId),
      });
      expect(settled?.status).toBe("completed");
    });
  });

  it("refuses a Game that is not over, a Match with a score, and someone who did not play", async () => {
    await withDb(async (db) => {
      const m = await unscoredMatch(db);
      const stranger = await insertUser(db, "stranger");
      await expect(
        markMatchNotPlayed(db, { ...m.base, userId: stranger.id }),
      ).rejects.toThrow("Only its players or an organizer can do that");
      await expect(
        markMatchNotPlayed(db, {
          ...m.base,
          userId: m.a.id,
          now: new Date(Date.now() - 24 * HOUR_MS),
        }),
      ).rejects.toThrow("The game has not finished yet");

      await enterScore(db, m, m.c.id);
      await expect(
        markMatchNotPlayed(db, { ...m.base, userId: m.a.id }),
      ).rejects.toThrow("This game already has a score");
    });
  });
});
