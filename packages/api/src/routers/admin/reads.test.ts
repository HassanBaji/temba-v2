import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { groups, groupMembers, userActiveDays } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { csvText } from "#src/admin/csv";
import { maskPhone } from "#src/admin/mask-phone";
import { type AdminGameStatus } from "#src/admin/sql";

import { listActivity } from "./activity";
import { insertAccount, insertGame, insertVenue } from "./admin.test-support";
import { listAdminGames } from "./games";
import { listAdminGroups } from "./groups";
import { listInactivePlayers } from "./inactivePlayers";
import { loadOverview } from "./overview";
import { listPlayers } from "./players";
import { loadRetention } from "./retention";
import { loadAdminVenue } from "./venue";

// A Wednesday, 15:00 in Bahrain.
const NOW = new Date("2026-03-11T12:00:00Z");
const all = { limit: 100, offset: 0 };
const at = (iso: string) => new Date(iso);

let db: TestDatabase;
let close: () => Promise<void>;
let venueId: string;
const ids: Record<string, string> = {};
const gameIds: Partial<Record<AdminGameStatus | "social", string>> = {};

beforeAll(async () => {
  ({ db, close } = await createPgliteDb());
  venueId = (await insertVenue(db)).id;
  const account = async (
    name: string,
    joined: string,
    values: Parameters<typeof insertAccount>[1] = {},
  ) => {
    ids[name] = (
      await insertAccount(db, { name, createdAt: at(joined), ...values })
    ).id;
    return ids[name];
  };
  await account("ali", "2026-01-01T09:00:00Z", { sports: ["padel"] });
  await account("badr", "2026-02-20T09:00:00Z", { sports: ["football"] });
  await account("cyrus", "2026-03-08T09:00:00Z", {
    sports: ["padel", "football"],
  });
  // 00:30 today in Bahrain, still the day before in UTC.
  await account("dana", "2026-03-10T21:30:00Z");
  await account("guest", "2026-03-11T09:00:00Z", {
    guestAt: NOW,
    addedAt: NOW,
    clerkId: null,
    email: null,
  });
  await account("unclaimed", "2026-03-11T09:00:00Z", {
    phoneNumber: "+97333000002",
    addedAt: NOW,
    clerkId: null,
    email: null,
  });
  await account("claimed", "2026-01-01T09:00:00Z", {
    addedAt: at("2026-01-01T09:00:00Z"),
    claimedAt: at("2026-03-10T10:00:00Z"),
  });

  const [crew, still] = await db
    .insert(groups)
    .values([
      {
        name: "Crew",
        createdBy: ids.ali!,
        sport: "padel",
        createdAt: at("2026-01-01T09:00:00Z"),
      },
      {
        name: "Quiet FC",
        createdBy: ids.badr!,
        sport: "football",
        createdAt: at("2026-01-01T09:00:00Z"),
      },
    ])
    .returning();
  ids.crew = crew!.id;
  ids.still = still!.id;
  await db.insert(groupMembers).values({ groupId: crew!.id, userId: ids.ali! });

  const four = [ids.ali!, ids.badr!, ids.cyrus!, ids.dana!];
  const base = {
    venueId,
    createdBy: ids.ali!,
    createdAt: at("2026-03-01T09:00:00Z"),
  };
  const window = (start: string) => ({
    windowStart: at(start),
    windowEnd: new Date(at(start).getTime() + 90 * 60 * 1000),
  });
  const game = async (
    name: AdminGameStatus | "social",
    values: Omit<Parameters<typeof insertGame>[1], "venueId" | "createdBy">,
  ) => {
    gameIds[name] = (await insertGame(db, { ...base, ...values })).game.id;
  };
  await game("final", {
    ...window("2026-03-10T17:00:00Z"),
    players: four,
    score: [[6, 3]],
    groupId: crew!.id,
  });
  await game("needs_score", {
    ...window("2026-03-09T17:00:00Z"),
    players: four,
  });
  await game("unconfirmed", {
    ...window("2026-03-09T19:00:00Z"),
    players: four,
    score: [[6, 3]],
    matchStatus: "pending",
  });
  await game("played_without_score", {
    ...window("2026-03-11T06:00:00Z"),
    players: [ids.badr!, ids.cyrus!],
    sport: "football",
    sideSize: 5,
    playersAllowed: 10,
    playedWithoutScoreAt: NOW,
  });
  await game("not_played", {
    ...window("2026-03-08T17:00:00Z"),
    players: four.slice(0, 3),
  });
  await game("upcoming", {
    ...window("2026-03-11T17:00:00Z"),
    players: four.slice(0, 3),
  });
  await game("live", { ...window("2026-03-11T11:30:00Z"), players: four });
  await game("cancelled", {
    ...window("2026-03-11T05:00:00Z"),
    cancelledAt: at("2026-03-11T04:00:00Z"),
  });
  await game("social", {
    ...window("2026-02-20T17:00:00Z"),
    sport: "football",
    sideSize: 5,
    playersAllowed: 10,
    players: [ids.badr!, ids.ali!],
    score: [[2, 2]],
    groupId: still!.id,
  });

  const seen = (userId: string, first: string, last = first) => ({
    userId,
    day: new Date(at(first).getTime() + 3 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10),
    firstSeenAt: at(first),
    lastSeenAt: at(last),
  });
  await db.insert(userActiveDays).values([
    seen(ids.ali!, "2026-03-11T08:00:00Z"),
    // Yesterday, but later than this time of day.
    seen(ids.claimed!, "2026-03-10T13:00:00Z"),
    seen(ids.claimed!, "2026-03-04T10:00:00Z"),
  ]);
});

afterAll(async () => {
  await close();
});

describe("Game status", () => {
  it.each([
    "final",
    "needs_score",
    "unconfirmed",
    "played_without_score",
    "not_played",
    "upcoming",
    "live",
    "cancelled",
  ] as const)("%s holds the Games the spec puts there", async (status) => {
    const { rows, total } = await listAdminGames(db, {
      ...all,
      status,
      sort: "start",
      dir: "desc",
      now: NOW,
    });
    const expected =
      status === "final" ? [gameIds.final, gameIds.social] : [gameIds[status]];
    expect(rows.map((row) => row.id)).toEqual(expected);
    expect(total).toBe(expected.length);
  });
});

describe("the Overview", () => {
  it("compares today with yesterday up to the same time", async () => {
    const { metrics } = await loadOverview(db, { now: NOW });
    // Today: ali opened Temba; badr and cyrus played the closed Game.
    // Yesterday: the final Game started at 20:00, later than 15:00.
    expect(metrics.activePlayers.today).toEqual({ now: 3, previous: 0 });
    expect(metrics.signups.today).toEqual({ now: 1, previous: 1 });
    expect(metrics.gamesPlayed.today).toEqual({ now: 1, previous: 0 });
    expect(metrics.gamesCancelled.today).toEqual({ now: 1, previous: 0 });
  });

  it("counts 7 and 30 rolling days against the ones before", async () => {
    const { metrics } = await loadOverview(db, { now: NOW });
    expect(metrics.activePlayers.week).toEqual({ now: 5, previous: 1 });
    expect(metrics.signups.week).toEqual({ now: 3, previous: 0 });
    expect(metrics.signups.month).toEqual({ now: 4, previous: 0 });
    expect(metrics.gamesPlayed.week).toEqual({ now: 2, previous: 0 });
    expect(metrics.gamesPlayed.month).toEqual({ now: 3, previous: 0 });
    expect(metrics.activeGroups.week).toEqual({ now: 1, previous: 0 });
    expect(metrics.activeGroups.month).toEqual({ now: 2, previous: 0 });
  });

  it("counts Football alone under the Football filter", async () => {
    const { metrics } = await loadOverview(db, { now: NOW, sport: "football" });
    expect(metrics.gamesPlayed.month.now).toBe(2);
    expect(metrics.signups.month.now).toBe(2);
    expect(metrics.activePlayers.today.now).toBe(2);
  });

  it("puts each day of the trend on the Bahrain calendar", async () => {
    const { trend } = await loadOverview(db, { now: NOW });
    expect(trend).toHaveLength(30);
    expect(trend.at(-1)).toEqual({
      day: "2026-03-11",
      activePlayers: 3,
      signups: 1,
      gamesCreated: 0,
      gamesPlayed: 1,
    });
    expect(trend.at(-2)).toMatchObject({
      day: "2026-03-10",
      activePlayers: 5,
      signups: 1,
      gamesPlayed: 1,
    });
  });

  it("lists what needs attention", async () => {
    const { attention } = await loadOverview(db, { now: NOW });
    expect(attention.unscored).toMatchObject({
      total: 1,
      rows: [{ id: gameIds.needs_score }],
    });
    expect(attention.startingSoon).toMatchObject({
      total: 1,
      rows: [{ id: gameIds.upcoming, registered: 3, playersAllowed: 4 }],
    });
    expect(attention.quietGroups).toMatchObject({
      total: 1,
      rows: [{ name: "Quiet FC" }],
    });
  });
});

describe("players", () => {
  const list = (args: Partial<Parameters<typeof listPlayers>[1]> = {}) =>
    listPlayers(db, { ...all, sort: "name", dir: "asc", now: NOW, ...args });

  it("leaves Guest players out unless they are asked for", async () => {
    expect((await list()).rows.map((row) => row.name)).toEqual([
      "ali",
      "badr",
      "claimed",
      "cyrus",
      "dana",
      "unclaimed",
    ]);
    expect((await list({ status: "guest" })).rows).toMatchObject([
      { name: "guest", status: "guest" },
    ]);
  });

  it("counts the Games of the sport in view", async () => {
    const played = async (sport?: "football" | "padel") =>
      (await list({ sport, q: "ali" })).rows[0]?.gamesPlayed;
    expect(await played()).toBe(2);
    expect(await played("padel")).toBe(1);
  });

  it("sorts with the empty values last both ways", async () => {
    const order = async (dir: "asc" | "desc") =>
      (await list({ sort: "lastActive", dir })).rows.map((row) => row.name);
    expect((await order("asc")).at(-1)).toBe("unclaimed");
    expect((await order("desc")).at(-1)).toBe("unclaimed");
  });
});

describe("the activity feed", () => {
  it("neither skips nor repeats when new events arrive between pages", async () => {
    const before = (await listActivity(db, { limit: 1000 })).items.map(
      (item) => item.id,
    );
    const seen: string[] = [];
    let cursor: { at: string; id: string } | undefined;
    do {
      const page = await listActivity(db, { limit: 7, cursor });
      seen.push(...page.items.map((item) => item.id));
      cursor = page.nextCursor ?? undefined;
      await insertAccount(db, { name: "late", createdAt: new Date() });
    } while (cursor);
    expect(seen).toEqual(before);
  });

  it("filters by type, player, Group and day together", async () => {
    const { items } = await listActivity(db, {
      limit: 50,
      types: ["group_joined", "group_created"],
      userId: ids.ali,
      groupId: ids.crew,
      from: "2026-01-01",
      to: "2026-01-01",
    });
    expect(items.map((item) => item.type)).toEqual(["group_created"]);
  });
});

describe("Groups, Venues and Retention", () => {
  it("averages Games a week and finds the quiet ones", async () => {
    const list = (status?: "quiet") =>
      listAdminGroups(db, {
        ...all,
        status,
        sort: "name",
        dir: "asc",
        now: NOW,
      });
    expect((await list()).rows).toMatchObject([
      { name: "Crew", members: 1, gamesPerWeek: 0.1 },
      { name: "Quiet FC", members: 0 },
    ]);
    expect((await list("quiet")).rows.map((row) => row.name)).toEqual([
      "Quiet FC",
    ]);
  });

  it("reads a Venue's hours on the Bahrain clock", async () => {
    const venue = await loadAdminVenue(db, { id: venueId, now: NOW });
    expect(venue.hosted).toBe(3);
    expect(venue.hours).toContainEqual({ day: 2, hour: 20, count: 1 });
  });

  it("puts each signup in the week that starts on its Sunday", async () => {
    const { cohorts, funnel } = await loadRetention(db, { now: NOW });
    expect(cohorts).toHaveLength(12);
    expect(cohorts.at(-1)).toMatchObject({
      week: "2026-03-08",
      signups: 3,
      firstGame: 2,
      // dana's Game started before she signed up.
      activeByWeek: [2],
    });
    expect(cohorts.find((row) => row.week === "2026-02-15")).toMatchObject({
      signups: 1,
      firstGame: 1,
      thirdGame: 1,
      activeByWeek: [1, 0, 0, 1],
    });
    expect(funnel).toMatchObject({ signups: 5, firstGame: 4, thirdGame: 1 });
  });

  it("lists players who played and then stopped", async () => {
    const later = new Date("2026-04-20T12:00:00Z");
    const { rows } = await listInactivePlayers(db, {
      ...all,
      sort: "games",
      dir: "desc",
      now: later,
    });
    expect(rows.map((row) => row.name).sort()).toEqual([
      "ali",
      "badr",
      "cyrus",
      "dana",
    ]);
  });
});

describe("what leaves the dashboard", () => {
  it("masks a phone number to its country and last four digits", () => {
    expect(maskPhone("+97336124408")).toBe("+973 •••• 4408");
    expect(maskPhone("+15551234567")).toBe("+1 •••• 4567");
    expect(maskPhone("12345")).toBe("••••");
    expect(maskPhone(null)).toBeNull();
  });

  it("writes cells no spreadsheet runs", () => {
    expect(
      csvText(["Name"], [["=1+1"], ['a "b", c'], ["@x"], [null], [-3]]),
    ).toBe('Name\r\n\'=1+1\r\n"a ""b"", c"\r\n\'@x\r\n\r\n-3');
  });
});
