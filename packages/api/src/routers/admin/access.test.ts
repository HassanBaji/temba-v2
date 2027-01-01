import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminAuditLog, user } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { adminRouter } from "#src/routers/admin";
import { createCallerFactory, createTRPCContext } from "#src/trpc";

import { insertAccount, insertGame, insertVenue } from "./admin.test-support";

const PHONE = "+97336124408";
const ID = "00000000-0000-4000-8000-000000000000";

const READS = {
  me: undefined,
  overview: {},
  activity: {},
  players: {},
  player: { id: ID },
  playerRatingHistory: { id: ID, sport: "padel" },
  games: {},
  game: { id: ID },
  groups: {},
  group: { id: ID },
  socials: {},
  teams: {},
  team: { id: ID },
  venues: {},
  venue: { id: ID },
  retention: {},
  inactivePlayers: {},
  auditLog: {},
  search: { kind: "player", q: "a" },
  exportCsv: { table: "players" },
};

const reason = "a written reason";
const ACTIONS = {
  revealPhone: { id: ID },
  setSuspended: { id: ID, suspended: true, reason },
  setGroupVerified: { id: ID, verified: true, reason },
  setClosedWithoutScore: { id: ID, closed: true, reason },
  setRating: {
    id: ID,
    sport: "football",
    ovr: 60,
    overrideReason: "correcting_a_mistake",
    reason,
  },
  correctScore: { gameId: ID, matchId: ID, sets: [[6, 3]], reason },
};

const ALL = { ...READS, ...ACTIONS };

let db: TestDatabase;
let close: () => Promise<void>;
let account: typeof user.$inferSelect;

beforeAll(async () => {
  ({ db, close } = await createPgliteDb());
  account = await insertAccount(db, { phoneNumber: PHONE, name: "Layla" });
});

afterAll(async () => {
  await close();
});

function callerWith(
  metadata: Record<string, unknown> | undefined,
  userId: string | null = account.clerkId,
) {
  const caller = createCallerFactory(adminRouter)(() =>
    createTRPCContext({
      db: db as unknown as Parameters<typeof createTRPCContext>[0]["db"],
      userId,
      getPublicMetadata: async () => metadata,
      headers: new Headers(),
      webOrigin: "https://temba.example",
      locale: "en",
    }),
  );
  return (name: string, input: unknown) =>
    (caller as unknown as Record<string, (input: unknown) => Promise<unknown>>)[
      name
    ]!(input);
}

describe("every admin procedure", () => {
  it("is listed here", () => {
    expect(Object.keys(ALL).sort()).toEqual(
      Object.keys(adminRouter._def.procedures).sort(),
    );
  });

  it.each(Object.entries(ALL))("%s refuses non-admins", async (name, input) => {
    await expect(
      callerWith({ admin: "system" }, null)(name, input),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    for (const metadata of [
      undefined,
      {},
      { operator: true },
      { levelSetter: true },
      { admin: true },
    ]) {
      await expect(callerWith(metadata)(name, input)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    }
  });

  it.each(Object.entries(ALL))(
    "%s refuses a Suspended admin",
    async (name, input) => {
      const suspended = await insertAccount(db, { suspendedAt: new Date() });
      await expect(
        callerWith({ admin: "system" }, suspended.clerkId)(name, input),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    },
  );
});

describe("Support", () => {
  it.each(Object.entries(ACTIONS))("cannot %s", async (name, input) => {
    await expect(
      callerWith({ admin: "support" })(name, input),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await db.select().from(adminAuditLog)).toEqual([]);
  });

  it.each(Object.entries(READS))("reads %s", async (name, input) => {
    const call = callerWith({ admin: "support" })(name, input);
    await (JSON.stringify(input)?.includes(ID) && name !== "playerRatingHistory"
      ? expect(call).rejects.toMatchObject({ code: "NOT_FOUND" })
      : expect(call).resolves.toBeDefined());
  });
});

describe("phone numbers", () => {
  it("are in no read and no export", async () => {
    const venue = await insertVenue(db);
    const { game } = await insertGame(db, {
      venueId: venue.id,
      createdBy: account.id,
      players: [account.id],
    });
    const call = callerWith({ admin: "system" });
    const answers = await Promise.all([
      ...Object.entries(READS)
        .filter(([, input]) => !JSON.stringify(input)?.includes(ID))
        .map(([name, input]) => call(name, input)),
      call("player", { id: account.id }),
      call("game", { id: game.id }),
      ...[
        "activity",
        "games",
        "groups",
        "socials",
        "teams",
        "venues",
        "inactive",
        "audit",
      ].map((table) => call("exportCsv", { table })),
    ]);
    const text = JSON.stringify(answers);
    expect(text).toContain("+973 •••• 4408");
    expect(text).not.toContain("36124408");
    expect(
      JSON.stringify(await call("exportCsv", { table: "players" })),
    ).not.toContain("4408");
  });

  it("match a search only in full", async () => {
    const call = callerWith({ admin: "support" });
    const found = async (q: string) =>
      ((await call("players", { q })) as { total: number }).total;
    expect(await found("36124408")).toBe(1);
    expect(await found("+973 3612 4408")).toBe(1);
    expect(await found("3612440")).toBe(0);
    expect(await found("124408")).toBe(0);
    expect(await found("4408")).toBe(0);
    expect(await found("layl")).toBe(1);
  });

  it("are revealed to a system admin, and each reveal is logged", async () => {
    const call = callerWith({ admin: "system" });
    await expect(call("revealPhone", { id: account.id })).resolves.toEqual({
      phoneNumber: PHONE,
    });
    const rows = await db
      .select()
      .from(adminAuditLog)
      .where(eq(adminAuditLog.targetId, account.id));
    expect(rows).toMatchObject([
      {
        action: "phone_revealed",
        actorUserId: account.id,
        actorRole: "system",
        before: null,
        after: null,
      },
    ]);
    expect(JSON.stringify(rows)).not.toContain("36124408");
  });
});
