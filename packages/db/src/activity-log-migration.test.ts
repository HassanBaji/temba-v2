import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createPgliteDb, type TestDatabase } from "./testing";
import {
  activityEvents,
  gamePlayers,
  games,
  groupMembers,
  groups,
  levelCheckResults,
  levelOverrides,
  matches,
  matchScoreEntries,
  matchSets,
  ratingEvents,
  teams,
  trackingStarts,
  user,
  venues,
} from "./schema";

const backfill = readFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    "../drizzle/0154_activity_log_triggers.sql",
  ),
  "utf8",
)
  .split("--> statement-breakpoint")
  .filter((statement) => /^(--.*\n)*\s*INSERT INTO/.test(statement.trim()));

let db: TestDatabase;
let close: () => Promise<void>;

beforeEach(async () => {
  ({ db, close } = await createPgliteDb());
});

afterEach(async () => {
  await close();
});

async function insertPlayer(name: string) {
  const [row] = await db
    .insert(user)
    .values({
      name,
      email: `${name}@example.com`,
      clerkId: `clerk_${name}`,
      createdAt: new Date("2026-01-01T09:00:00Z"),
    })
    .returning();
  return row!;
}

const RATING = {
  outcomeScore: 1,
  weight: 1,
  muBefore: 1500,
  phiBefore: 100,
  sigmaBefore: 0.06,
  muAfter: 1520,
  phiAfter: 95,
  sigmaAfter: 0.06,
};

async function seedOneOfEach() {
  const owner = await insertPlayer("owner");
  const friend = await insertPlayer("friend");
  await db.insert(user).values({
    name: "Guest",
    guestAt: new Date(),
    addedAt: new Date(),
  });
  const [venue] = await db
    .insert(venues)
    .values({ name: "Club", city: "Manama", country: "BH" })
    .returning();
  const [group] = await db
    .insert(groups)
    .values({ name: "Crew", createdBy: owner.id, sport: "padel" })
    .returning();
  await db.insert(groupMembers).values({
    groupId: group!.id,
    userId: friend.id,
  });
  await db.insert(teams).values({
    name: "Smashers",
    sport: "padel",
    createdBy: owner.id,
  });
  const [game] = await db
    .insert(games)
    .values({
      venueId: venue!.id,
      createdBy: owner.id,
      groupId: group!.id,
      format: "friendly_tournament",
    })
    .returning();
  await db.insert(gamePlayers).values({ gameId: game!.id, userId: friend.id });
  await db
    .update(games)
    .set({ drawPostedAt: new Date("2026-01-02T09:00:00Z") })
    .where(eq(games.id, game!.id));
  await db
    .update(games)
    .set({ cancelledAt: new Date("2026-01-03T09:00:00Z") })
    .where(eq(games.id, game!.id));
  const [match] = await db
    .insert(matches)
    .values({
      gameId: game!.id,
      status: "completed",
      completedAt: new Date("2026-01-02T12:00:00Z"),
    })
    .returning();
  await db.insert(matchSets).values([
    { matchId: match!.id, setNumber: 2, slot1GamesWon: 7, slot2GamesWon: 5 },
    { matchId: match!.id, setNumber: 1, slot1GamesWon: 6, slot2GamesWon: 3 },
  ]);
  await db.insert(ratingEvents).values({
    ...RATING,
    userId: friend.id,
    sport: "padel",
    matchId: match!.id,
  });
  await db.insert(levelCheckResults).values({
    userId: friend.id,
    sport: "padel",
    matchId: match!.id,
    verdictLevelHundredths: 400,
    agreed: false,
    ballotsCounted: 2,
    weight: 1,
    muBefore: 1520,
    phiBefore: 95,
    muAfter: 1530,
    phiAfter: 95,
    levelBandBefore: "C2",
  });
  await db.insert(levelOverrides).values({
    userId: friend.id,
    sport: "padel",
    setByUserId: owner.id,
    setByRole: "operator",
    hadRating: true,
    muBefore: 1520,
    phiBefore: 95,
    sigmaBefore: 0.06,
    levelBandBefore: "C2",
    muAfter: 1600,
    phiAfter: 95,
    sigmaAfter: 0.06,
    levelBandAfter: "C1",
  });
  return { owner, friend, group: group!, game: game!, match: match! };
}

async function events() {
  const rows = await db
    .select({
      type: activityEvents.type,
      sport: activityEvents.sport,
      userId: activityEvents.userId,
      gameId: activityEvents.gameId,
      matchId: activityEvents.matchId,
      groupId: activityEvents.groupId,
      teamId: activityEvents.teamId,
      data: activityEvents.data,
      createdAt: activityEvents.createdAt,
    })
    .from(activityEvents);
  return rows
    .map((row) => JSON.stringify(row))
    .sort()
    .map((row) => JSON.parse(row) as { type: string; data: unknown });
}

describe("activity log", () => {
  it("backfills what the triggers would have written", async () => {
    await seedOneOfEach();
    const live = await events();
    expect(live.map((event) => event.type).sort()).toEqual([
      "game_cancelled",
      "game_created",
      "game_joined",
      "group_created",
      "group_joined",
      "rating_changed",
      "rating_changed",
      "rating_changed",
      "signup",
      "signup",
      "team_created",
      "tournament_updated",
    ]);

    await db.delete(activityEvents);
    await db.delete(trackingStarts);
    for (const statement of backfill) {
      await db.execute(sql.raw(statement));
    }

    const backfilled = await events();
    expect(backfilled.filter((event) => event.type !== "score_added")).toEqual(
      live,
    );
    expect(
      backfilled.filter((event) => event.type === "score_added"),
    ).toMatchObject([
      {
        data: {
          after: [
            [6, 3],
            [7, 5],
          ],
        },
        createdAt: "2026-01-02T12:00:00.000Z",
      },
    ]);
    expect(await db.select().from(matchScoreEntries)).toMatchObject([
      { source: "before_tracking", enteredByUserId: null },
    ]);
  });

  it("records leaving, dissolving and a rating taken back", async () => {
    const { friend, match } = await seedOneOfEach();
    await db.delete(activityEvents);

    await db.delete(gamePlayers).where(eq(gamePlayers.userId, friend.id));
    await db.delete(groupMembers).where(eq(groupMembers.userId, friend.id));
    await db.delete(teams);
    await db.delete(ratingEvents).where(eq(ratingEvents.matchId, match.id));

    const rows = await events();
    expect(rows.map((event) => event.type).sort()).toEqual([
      "game_left",
      "group_left",
      "rating_changed",
      "team_dissolved",
    ]);
    expect(rows.find((event) => event.type === "rating_changed")?.data).toEqual(
      { source: "taken_back", muBefore: 1520, muAfter: 1500 },
    );
  });

  it("tells a first score from a changed one", async () => {
    const { match, owner } = await seedOneOfEach();
    await db.delete(activityEvents);
    const enter = (sets: [number, number][], at: string) =>
      db.insert(matchScoreEntries).values({
        matchId: match.id,
        sets,
        enteredByUserId: owner.id,
        source: "player",
        createdAt: new Date(at),
      });
    await enter([[6, 3]], "2026-01-02T12:00:00Z");
    await enter([[6, 4]], "2026-01-02T12:05:00Z");
    await enter(
      [
        [6, 4],
        [7, 5],
      ],
      "2026-01-02T12:06:00Z",
    );

    expect(
      (await events()).map(({ type, data }) => ({ type, data })),
    ).toEqual([
      { type: "score_added", data: { after: [[6, 3]] } },
      {
        type: "score_added",
        data: {
          after: [
            [6, 4],
            [7, 5],
          ],
        },
      },
      {
        type: "score_edited",
        data: { before: [[6, 3]], after: [[6, 4]] },
      },
    ]);
  });

  it("lets a player be deleted with their history", async () => {
    const { friend } = await seedOneOfEach();
    await db.delete(user).where(eq(user.id, friend.id));
    expect(
      await db
        .select()
        .from(activityEvents)
        .where(eq(activityEvents.userId, friend.id)),
    ).toEqual([]);
  });
});
