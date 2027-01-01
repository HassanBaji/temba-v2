import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  activityEvents,
  adminAuditLog,
  games,
  groups,
  matches,
  matchGoals,
  matchScoreEntries,
  ratings,
  user,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { type AdminActor } from "#src/admin/reason";
import { type db as appDb } from "#src/db";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { adminRouter } from "#src/routers/admin";
import { listScoreReminders } from "#src/routers/notifications/scoreReminders";
import { createCallerFactory, createTRPCContext } from "#src/trpc";

import { insertAccount, insertGame, insertVenue } from "./admin.test-support";
import { correctMatchScore } from "./correctScore";
import { setGameClosedWithoutScore } from "./setClosedWithoutScore";
import { setAdminGroupVerified } from "./setGroupVerified";
import { setPlayerSuspended } from "./setSuspended";

const reason = "Asked for by the Organizer";
const HOUR = 60 * 60 * 1000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);

let db: TestDatabase;
let close: () => Promise<void>;
let actor: AdminActor;
let adminClerkId: string;
let venueId: string;

const asDb = () => db as unknown as typeof appDb;

beforeAll(async () => {
  ({ db, close } = await createPgliteDb());
  const admin = await insertAccount(db, { name: "Admin" });
  actor = { userId: admin.id, role: "system" };
  adminClerkId = admin.clerkId!;
  venueId = (await insertVenue(db)).id;
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  await db.execute(sql`truncate admin_audit_log`);
});

const audit = () => db.select().from(adminAuditLog);

const caller = () =>
  createCallerFactory(adminRouter)(() =>
    createTRPCContext({
      db: asDb(),
      userId: adminClerkId,
      getPublicMetadata: async () => ({ admin: "system" }),
      headers: new Headers(),
      webOrigin: "https://temba.example",
      locale: "en",
    }),
  );

async function fourPlayers() {
  const players = [];
  for (let index = 0; index < 4; index += 1) {
    players.push((await insertAccount(db)).id);
  }
  return players;
}

/** A rated Game completed through the door every score takes. */
async function ratedGame(
  players: string[],
  score: [number, number][],
  values: Partial<typeof games.$inferInsert> = {},
) {
  const made = await insertGame(db, {
    venueId,
    createdBy: players[0]!,
    players,
    score,
    matchStatus: "pending",
    windowStart: ago(3),
    windowEnd: ago(2),
    ...values,
  });
  await runMatchCompletionEffect(asDb(), made.game, made.match.id);
  return made;
}

const ratingsOf = async (players: string[], sport: "padel" | "football") => {
  const rows = await db.select().from(ratings).where(eq(ratings.sport, sport));
  return players.map((id) => rows.find((row) => row.userId === id)?.mu);
};

describe("a written reason", () => {
  it("is needed by every action", async () => {
    const target = await insertAccount(db);
    for (const given of ["", "    ", "no"]) {
      await expect(
        caller().setSuspended({
          id: target.id,
          suspended: true,
          reason: given,
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(await audit()).toEqual([]);
  });
});

describe("suspending a player", () => {
  it("suspends and restores, one audit row each", async () => {
    const target = await insertAccount(db);
    const suspend = (suspended: boolean) =>
      setPlayerSuspended(db, { actor, id: target.id, suspended, reason });
    await suspend(true);
    await expect(suspend(true)).rejects.toMatchObject({ code: "CONFLICT" });
    await suspend(false);
    await expect(suspend(false)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(
      (await audit()).map(({ action, before, after, ...row }) => ({
        action,
        before,
        after,
        reason: row.reason,
        actor: row.actorUserId,
        target: row.targetId,
      })),
    ).toEqual([
      {
        action: "player_suspended",
        before: { suspended: false },
        after: { suspended: true },
        reason,
        actor: actor.userId,
        target: target.id,
      },
      {
        action: "player_restored",
        before: { suspended: true },
        after: { suspended: false },
        reason,
        actor: actor.userId,
        target: target.id,
      },
    ]);
  });

  it("leaves a row nobody can change or delete", async () => {
    const target = await insertAccount(db);
    await setPlayerSuspended(db, {
      actor,
      id: target.id,
      suspended: true,
      reason,
    });
    const before = await audit();
    await expect(
      db.transaction((tx) =>
        tx.update(adminAuditLog).set({ reason: "Something else" }),
      ),
    ).rejects.toThrow(/append-only/);
    await expect(
      db.transaction((tx) => tx.delete(adminAuditLog)),
    ).rejects.toThrow(/append-only/);
    expect(await audit()).toEqual(before);
  });

  it("refuses oneself and a player with no account", async () => {
    const unclaimed = await insertAccount(db, {
      clerkId: null,
      email: null,
      phoneNumber: "+97333000001",
      addedAt: new Date(),
    });
    for (const id of [actor.userId, unclaimed.id]) {
      await expect(
        setPlayerSuspended(db, { actor, id, suspended: true, reason }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    expect(await audit()).toEqual([]);
  });
});

describe("verifying a Group", () => {
  it("verifies, unverifies, and leaves a Venue's Group alone", async () => {
    const [own, linked] = await db
      .insert(groups)
      .values([
        { name: "Crew", createdBy: actor.userId },
        { name: "Club", createdBy: actor.userId, venueId },
      ])
      .returning();
    await setAdminGroupVerified(db, {
      actor,
      id: own!.id,
      verified: true,
      reason,
    });
    const row = await db.query.groups.findFirst({
      where: eq(groups.id, own!.id),
    });
    expect(row).toMatchObject({ verifiedBy: actor.userId });
    expect(row?.verifiedAt).not.toBeNull();
    await setAdminGroupVerified(db, {
      actor,
      id: own!.id,
      verified: false,
      reason,
    });
    await expect(
      setAdminGroupVerified(db, {
        actor,
        id: linked!.id,
        verified: false,
        reason,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await audit()).map((entry) => entry.action)).toEqual([
      "group_verified",
      "group_unverified",
    ]);
  });
});

describe("closing a Game as Played without a score", () => {
  const closeGame = (id: string, closed = true) =>
    setGameClosedWithoutScore(db, { actor, id, closed, reason });

  it("clears the Score reminders, and undoing brings them back", async () => {
    const players = await fourPlayers();
    const { game } = await insertGame(db, {
      venueId,
      createdBy: players[0]!,
      players,
      windowStart: ago(4),
      windowEnd: ago(3),
    });
    const reminders = async () =>
      (await listScoreReminders(db, { userId: players[1]! })).length;
    expect(await reminders()).toBe(1);
    await closeGame(game.id);
    expect(await reminders()).toBe(0);
    await closeGame(game.id, false);
    expect(await reminders()).toBe(1);
    expect((await audit()).map((entry) => entry.action)).toEqual([
      "game_closed_without_score",
      "game_close_undone",
    ]);
  });

  it("gives way to a score entered later", async () => {
    const players = await fourPlayers();
    const { game, match } = await insertGame(db, {
      venueId,
      createdBy: players[0]!,
      players,
      windowStart: ago(4),
      windowEnd: ago(3),
    });
    await closeGame(game.id);
    await db
      .update(matches)
      .set({ status: "completed" })
      .where(eq(matches.id, match.id));
    const shown = await caller().game({ id: game.id });
    expect(shown.status).toBe("final");
  });

  it("refuses a Game that is upcoming, finished, cancelled or has a score waiting", async () => {
    const players = await fourPlayers();
    const base = { venueId, createdBy: players[0]!, players };
    const ended = { windowStart: ago(4), windowEnd: ago(3) };
    const made = [
      await insertGame(db, {
        ...base,
        windowStart: ago(-4),
        windowEnd: ago(-5),
      }),
      await insertGame(db, { ...base, ...ended, score: [[6, 3]] }),
      await insertGame(db, { ...base, ...ended, cancelledAt: ago(5) }),
      await insertGame(db, {
        ...base,
        ...ended,
        score: [[6, 3]],
        matchStatus: "pending",
      }),
    ];
    for (const { game } of made) {
      await expect(closeGame(game.id)).rejects.toMatchObject({
        code: "CONFLICT",
      });
    }
    expect(await audit()).toEqual([]);
  });
});

describe("correcting a score", () => {
  it("leaves padel Levels as if it had been entered right the first time", async () => {
    const wrong = await fourPlayers();
    const right = await fourPlayers();
    const { game, match } = await ratedGame(wrong, [
      [6, 3],
      [6, 4],
    ]);
    await ratedGame(right, [
      [3, 6],
      [4, 6],
    ]);
    expect(await ratingsOf(wrong, "padel")).not.toEqual(
      await ratingsOf(right, "padel"),
    );

    await correctMatchScore(asDb(), {
      actor,
      gameId: game.id,
      matchId: match.id,
      sets: [
        [3, 6],
        [4, 6],
      ],
      reason,
    });

    const corrected = await ratingsOf(wrong, "padel");
    const expected = await ratingsOf(right, "padel");
    corrected.forEach((mu, index) => {
      expect(mu).toBeCloseTo(expected[index]!, 6);
    });
    expect(await audit()).toMatchObject([
      {
        action: "score_corrected",
        targetId: game.id,
        before: {
          score: [
            [6, 3],
            [6, 4],
          ],
        },
        after: {
          score: [
            [3, 6],
            [4, 6],
          ],
        },
        reason,
      },
    ]);
    const entries = await db
      .select()
      .from(matchScoreEntries)
      .where(eq(matchScoreEntries.matchId, match.id));
    expect(entries).toMatchObject([
      { source: "admin", enteredByUserId: actor.userId },
    ]);
  });

  it("is refused, and changes nothing, when a later Rated Match stands on it", async () => {
    const players = await fourPlayers();
    const { game, match } = await ratedGame(players, [[6, 3]]);
    await ratedGame(players, [[6, 2]]);
    const before = await ratingsOf(players, "padel");
    await expect(
      correctMatchScore(asDb(), {
        actor,
        gameId: game.id,
        matchId: match.id,
        sets: [[3, 6]],
        reason,
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await ratingsOf(players, "padel")).toEqual(before);
    expect((await caller().game({ id: game.id })).matches[0]).toMatchObject({
      status: "completed",
      sets: [[6, 3]],
    });
    expect(await audit()).toEqual([]);
  });

  it("keeps football scorers only for a side they still fit", async () => {
    const players = await fourPlayers();
    const { game, match } = await insertGame(db, {
      venueId,
      createdBy: players[0]!,
      players,
      sport: "football",
      sideSize: 5,
      playersAllowed: 10,
      score: [[3, 2]],
      matchStatus: "pending",
      windowStart: ago(3),
      windowEnd: ago(2),
    });
    await db.insert(matchGoals).values([
      { matchId: match.id, userId: players[0]!, goals: 3 },
      { matchId: match.id, userId: players[2]!, goals: 2 },
    ]);
    await runMatchCompletionEffect(asDb(), game, match.id);
    await correctMatchScore(asDb(), {
      actor,
      gameId: game.id,
      matchId: match.id,
      sets: [[1, 2]],
      reason,
    });
    expect(
      await db.query.matchGoals.findMany({
        where: eq(matchGoals.matchId, match.id),
      }),
    ).toMatchObject([{ userId: players[2], goals: 2 }]);
    expect((await caller().game({ id: game.id })).matches[0]).toMatchObject({
      status: "completed",
      sets: [[1, 2]],
    });
  });

  it("refuses a Match with no score, the same score and a score out of range", async () => {
    const players = await fourPlayers();
    const empty = await insertGame(db, {
      venueId,
      createdBy: players[0]!,
      players,
      windowStart: ago(3),
      windowEnd: ago(2),
    });
    const scored = await ratedGame(players, [[6, 3]]);
    const attempt = (made: typeof scored, sets: [number, number][]) =>
      correctMatchScore(asDb(), {
        actor,
        gameId: made.game.id,
        matchId: made.match.id,
        sets,
        reason,
      });
    await expect(attempt(empty, [[6, 3]])).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(attempt(scored, [[6, 3]])).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(attempt(scored, [[9, 3]])).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(await audit()).toEqual([]);
  });
});

describe("setting a public rating", () => {
  it("sets one sport, tells the player and keeps the reason in the log", async () => {
    const target = await insertAccount(db);
    await caller().setRating({
      sport: "padel",
      id: target.id,
      levelTenths: 35,
      overrideReason: "correcting_a_mistake",
      reason,
    });
    await caller().setRating({
      sport: "football",
      id: target.id,
      ovr: 72,
      overrideReason: "correcting_a_mistake",
      reason,
    });
    const shown = await caller().player({ id: target.id });
    expect(shown.ratings.football?.text).toBe("72");
    expect(shown.ratings.padel?.text).toMatch(/^3\.5 /);
    const rows = await audit();
    expect(rows).toHaveLength(2);
    expect(rows.every((row) => row.actorRole === "system")).toBe(true);
    expect(rows.every((row) => row.reason === reason)).toBe(true);
    const overrides = await db.query.levelOverrides.findMany({
      where: (override, { eq: is }) => is(override.userId, target.id),
    });
    expect(JSON.stringify(overrides)).not.toContain(reason);
    const feed = await db
      .select()
      .from(activityEvents)
      .where(eq(activityEvents.userId, target.id))
      .orderBy(desc(activityEvents.createdAt));
    expect(
      feed.filter((event) => event.type === "rating_changed"),
    ).toHaveLength(2);
  });
});

describe("the audit log", () => {
  it("names who and what", async () => {
    const target = await insertAccount(db, { name: "Noor" });
    await setPlayerSuspended(db, {
      actor,
      id: target.id,
      suspended: true,
      reason,
    });
    const { total, rows } = await caller().auditLog({});
    expect(total).toBe(1);
    expect(rows[0]).toMatchObject({
      actorName: "Admin",
      targetName: "Noor",
      reason,
    });
    await db
      .update(user)
      .set({ suspendedAt: null })
      .where(eq(user.id, target.id));
  });
});
