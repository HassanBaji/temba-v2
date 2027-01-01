import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { user, userActiveDays } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { noteAppOpened } from "#src/activity/note-app-opened";
import {
  adminProcedure,
  createCallerFactory,
  createTRPCContext,
  createTRPCRouter,
  protectedProcedure,
  systemAdminProcedure,
} from "#src/trpc";

const router = createTRPCRouter({
  signedIn: protectedProcedure.query(() => "in"),
  admin: createTRPCRouter({
    read: adminProcedure.query(({ ctx }) => ctx.admin),
    act: systemAdminProcedure.mutation(({ ctx }) => ctx.admin),
  }),
});

let db: TestDatabase;
let close: () => Promise<void>;
let playerId: string;
let clerkId: string;

beforeAll(async () => {
  ({ db, close } = await createPgliteDb());
});

afterAll(async () => {
  await close();
});

beforeEach(async () => {
  clerkId = `clerk_${crypto.randomUUID()}`;
  const [row] = await db
    .insert(user)
    .values({ name: "Player", email: `${clerkId}@example.com`, clerkId })
    .returning();
  playerId = row!.id;
});

function callerWith(
  metadata: Record<string, unknown> | undefined,
  options: { userId?: string | null; locale?: "en" | "ar" } = {},
) {
  return createCallerFactory(router)(() =>
    createTRPCContext({
      db: db as unknown as Parameters<typeof createTRPCContext>[0]["db"],
      userId: options.userId === undefined ? clerkId : options.userId,
      getPublicMetadata: async () => metadata,
      headers: new Headers(),
      webOrigin: "https://temba.example",
      locale: options.locale ?? "en",
    }),
  );
}

describe("admin roles", () => {
  it.each([
    undefined,
    {},
    { operator: true },
    { levelSetter: true },
    { admin: true },
    { admin: "System" },
    { admin: "owner" },
  ])("refuses %j at both doors", async (metadata) => {
    const caller = callerWith(metadata);
    await expect(caller.admin.read()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(caller.admin.act()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("refuses a signed-out caller", async () => {
    const caller = callerWith({ admin: "system" }, { userId: null });
    await expect(caller.admin.read()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("lets Support read and refuses it every action", async () => {
    const caller = callerWith({ admin: "support" });
    await expect(caller.admin.read()).resolves.toEqual({
      role: "support",
      userId: playerId,
    });
    await expect(caller.admin.act()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("lets a system admin do both", async () => {
    const caller = callerWith({ admin: "system" });
    await expect(caller.admin.read()).resolves.toMatchObject({
      role: "system",
    });
    await expect(caller.admin.act()).resolves.toMatchObject({
      userId: playerId,
    });
  });
});

describe("a Suspended player", () => {
  it("is refused in their language until they are restored", async () => {
    await db
      .update(user)
      .set({ suspendedAt: new Date() })
      .where(eq(user.id, playerId));
    await expect(callerWith({}).signedIn()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "Your account is suspended. Contact Temba to have it restored.",
    });
    await expect(callerWith({}, { locale: "ar" }).signedIn()).rejects.toThrow(
      "حسابك موقوف",
    );
    await expect(
      callerWith({ admin: "system" }).admin.read(),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    await db
      .update(user)
      .set({ suspendedAt: null })
      .where(eq(user.id, playerId));
    await expect(callerWith({}).signedIn()).resolves.toBe("in");
  });
});

describe("app opens", () => {
  const daysOf = (userId: string) =>
    db.select().from(userActiveDays).where(eq(userActiveDays.userId, userId));

  it("keeps one row a day however many calls arrive", async () => {
    const caller = callerWith({});
    await Promise.all([caller.signedIn(), caller.signedIn()]);
    await callerWith({}).signedIn();
    expect(await daysOf(playerId)).toHaveLength(1);
  });

  it("does not count the admin dashboard as opening Temba", async () => {
    await callerWith({ admin: "support" }).admin.read();
    expect(await daysOf(playerId)).toEqual([]);
  });

  it("starts a new day at midnight in Bahrain", async () => {
    await noteAppOpened(db, playerId, new Date("2026-03-01T20:59:00Z"));
    await noteAppOpened(db, playerId, new Date("2026-03-01T21:01:00Z"));
    expect((await daysOf(playerId)).map((row) => row.day).sort()).toEqual([
      "2026-03-01",
      "2026-03-02",
    ]);
  });

  it("moves last seen forward and keeps the first", async () => {
    const first = new Date("2026-03-05T08:00:00Z");
    const later = new Date("2026-03-05T09:00:00Z");
    await noteAppOpened(db, playerId, first);
    await noteAppOpened(db, playerId, later);
    expect(await daysOf(playerId)).toMatchObject([
      { firstSeenAt: first, lastSeenAt: later },
    ]);
  });
});
