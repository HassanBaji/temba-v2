import { and, asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GroupSportEnum,
  groupMembers,
  groups,
  levelOverrides,
  notifications,
  ratings,
  user,
} from "@repo/db/schema";

import { listNotifications } from "#src/routers/notifications/list";
import { loadRatingsMe } from "#src/routers/ratings/me";
import { setMemberLevel } from "#src/routers/ratings/setLevel";
import { INITIAL_MU, muFromLevel } from "@repo/domain/level";
import { notificationCopy } from "@repo/domain/notification-copy";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { isolate } from "@repo/i18n/bidi";

async function insertUser(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(user)
    .values({ name, email: `${name}-${crypto.randomUUID()}@example.com` })
    .returning({ id: user.id });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertGroup(
  database: TestDatabase,
  args: { memberIds: string[]; sport?: GroupSportEnum | null },
) {
  const [creator] = args.memberIds;
  if (!creator) {
    throw new Error("A Group needs a creator");
  }
  const [row] = await database
    .insert(groups)
    .values({
      name: "Friday Night",
      createdBy: creator,
      sport: args.sport === undefined ? GroupSportEnum.PADEL : args.sport,
    })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  for (const userId of args.memberIds) {
    await database.insert(groupMembers).values({ groupId: row.id, userId });
  }
  return row;
}

async function setUp(database: TestDatabase) {
  const setter = await insertUser(database, "setter");
  const target = await insertUser(database, "target");
  const outsider = await insertUser(database, "outsider");
  const group = await insertGroup(database, {
    memberIds: [setter.id, target.id],
  });
  return { setter, target, outsider, group };
}

async function ratingFor(database: TestDatabase, userId: string) {
  return database.query.ratings.findFirst({
    where: and(
      eq(ratings.userId, userId),
      eq(ratings.sport, GroupSportEnum.PADEL),
    ),
  });
}

async function notificationsFor(database: TestDatabase, userId: string) {
  return database.query.notifications.findMany({
    where: eq(notifications.recipientUserId, userId),
  });
}

async function overridesFor(database: TestDatabase, userId: string) {
  return database.query.levelOverrides.findMany({
    where: eq(levelOverrides.userId, userId),
    orderBy: [asc(levelOverrides.createdAt), asc(levelOverrides.id)],
  });
}

describe("setMemberLevel", () => {
  it("writes a confirmed baseline and an audit row", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);
      const lastRatedAt = new Date("2026-09-01T10:00:00Z");
      await db.insert(ratings).values({
        userId: target.id,
        sport: GroupSportEnum.PADEL,
        mu: muFromLevel(2.4),
        phi: 320,
        sigma: 0.055,
        levelBand: "C3",
        lastRatedAt,
      });

      const result = await setMemberLevel(db, {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
        levelTenths: 46,
        reason: "back_from_injury",
      });

      const row = await ratingFor(db, target.id);
      expect(row?.mu).toBeCloseTo(muFromLevel(4.6), 9);
      expect(row?.levelBand).toBe("B3");
      expect(row?.phi).toBe(150);
      expect(row?.sigma).toBe(0.055);
      expect(row?.lastRatedAt).toEqual(lastRatedAt);

      const [audit] = await overridesFor(db, target.id);
      expect(audit).toMatchObject({
        id: result.overrideId,
        userId: target.id,
        sport: GroupSportEnum.PADEL,
        setByUserId: setter.id,
        setByRole: "level_setter",
        groupId: group.id,
        reason: "back_from_injury",
        note: null,
        hadRating: true,
        phiBefore: 320,
        sigmaBefore: 0.055,
        levelBandBefore: "C3",
        phiAfter: 150,
        sigmaAfter: 0.055,
        levelBandAfter: "B3",
      });
      expect(audit?.muBefore).toBeCloseTo(muFromLevel(2.4), 9);
      expect(audit?.muAfter).toBeCloseTo(muFromLevel(4.6), 9);
      expect(result.level).toEqual({
        level: "4.6",
        ovr: null,
        levelBand: "B3",
        provisional: false,
      });
    } finally {
      await close();
    }
  });

  it("never raises a φ that is already below the ceiling", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);
      await db.insert(ratings).values({
        userId: target.id,
        sport: GroupSportEnum.PADEL,
        mu: INITIAL_MU,
        phi: 90,
        sigma: 0.06,
        levelBand: "C2",
      });

      await setMemberLevel(db, {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
        levelTenths: 30,
        reason: "new_to_group",
      });

      expect((await ratingFor(db, target.id))?.phi).toBe(90);
    } finally {
      await close();
    }
  });

  it("creates the Rating row for a target without one", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);

      await setMemberLevel(db, {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
        levelTenths: 48,
        reason: "new_to_group",
      });

      const row = await ratingFor(db, target.id);
      expect(row).toMatchObject({ phi: 150, sigma: 0.06, levelBand: "B3" });
      expect(row?.lastRatedAt).toBeNull();
      const [audit] = await overridesFor(db, target.id);
      expect(audit).toMatchObject({
        hadRating: false,
        muBefore: 1500,
        phiBefore: 350,
        sigmaBefore: 0.06,
        levelBandBefore: "C2",
      });
    } finally {
      await close();
    }
  });

  it("sets again: a second audit row and a moved Rating", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);
      const args = {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
      };

      await setMemberLevel(db, {
        ...args,
        levelTenths: 48,
        reason: "new_to_group",
      });
      await setMemberLevel(db, {
        ...args,
        levelTenths: 45,
        reason: "correcting_a_mistake",
      });

      const row = await ratingFor(db, target.id);
      expect(row?.mu).toBeCloseTo(muFromLevel(4.5), 9);
      expect(row?.phi).toBe(150);
      const audits = await overridesFor(db, target.id);
      expect(audits).toHaveLength(2);
      expect(audits[1]).toMatchObject({
        hadRating: true,
        reason: "correcting_a_mistake",
        levelBandBefore: "B3",
      });
      expect(audits[1]?.muBefore).toBeCloseTo(muFromLevel(4.8), 9);
    } finally {
      await close();
    }
  });

  it("allows the same value, which confirms a Provisional Level", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);
      await db.insert(ratings).values({
        userId: target.id,
        sport: GroupSportEnum.PADEL,
        mu: muFromLevel(3),
        phi: 350,
        sigma: 0.06,
        levelBand: "C2",
      });

      await setMemberLevel(db, {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
        levelTenths: 30,
        reason: "new_to_group",
      });

      const row = await ratingFor(db, target.id);
      expect(row?.phi).toBe(150);
      expect(row?.mu).toBeCloseTo(1500, 9);
    } finally {
      await close();
    }
  });

  it("shows on the next ratings.me fetch as an ordinary confirmed Level", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { setter, target, group } = await setUp(db);

      await setMemberLevel(db, {
        groupId: group.id,
        setterUserId: setter.id,
        targetUserId: target.id,
        levelTenths: 46,
        reason: "new_to_group",
      });

      const me = await loadRatingsMe(db, { userId: target.id });
      expect(me.rating).toMatchObject({
        level: "4.6",
        levelBand: "B3",
        provisional: false,
      });
      expect(me.canSelfDeclare).toBe(false);
      expect(me.ratedMatchCount).toBe(0);
    } finally {
      await close();
    }
  });

  describe("refusals", () => {
    it("refuses a setter who is not a member", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { outsider, target, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: outsider.id,
            targetUserId: target.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      } finally {
        await close();
      }
    });

    it("refuses a target who is not a member", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, outsider, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: outsider.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
        expect(await ratingFor(db, outsider.id)).toBeUndefined();
      } finally {
        await close();
      }
    });

    it("refuses the setter setting their own Level", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: setter.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      } finally {
        await close();
      }
    });

    it("refuses a Group with no sport", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const setter = await insertUser(db, "setter");
        const target = await insertUser(db, "target");
        const group = await insertGroup(db, {
          memberIds: [setter.id, target.id],
          sport: null,
        });
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: target.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      } finally {
        await close();
      }
    });

    it("refuses a missing Group", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: crypto.randomUUID(),
            setterUserId: setter.id,
            targetUserId: target.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
      } finally {
        await close();
      }
    });

    it("refuses a save with no reason and writes nothing", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: target.id,
            levelTenths: 40,
          }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "Pick a reason. The player will see it.",
        });
        expect(await overridesFor(db, target.id)).toHaveLength(0);
        expect(await ratingFor(db, target.id)).toBeUndefined();
        expect(await notificationsFor(db, target.id)).toHaveLength(0);
      } finally {
        await close();
      }
    });

    it.each([-1, 71, 3.5])("refuses %s tenths", async (levelTenths) => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: target.id,
            levelTenths,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
        expect(await overridesFor(db, target.id)).toHaveLength(0);
      } finally {
        await close();
      }
    });
  });

  describe("level_set Notification", () => {
    it("notifies only the target, with the setter as actor, in the Group the set was made in", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        const bystander = await insertUser(db, "bystander");
        await db
          .insert(groupMembers)
          .values({ groupId: group.id, userId: bystander.id });

        const result = await setMemberLevel(db, {
          groupId: group.id,
          setterUserId: setter.id,
          targetUserId: target.id,
          levelTenths: 38,
          reason: "plays_above_results",
        });

        const rows = await notificationsFor(db, target.id);
        expect(rows).toHaveLength(1);
        expect(rows[0]).toMatchObject({
          recipientUserId: target.id,
          type: "level_set",
          audience: "player",
          actorUserId: setter.id,
          groupId: group.id,
          levelOverrideId: result.overrideId,
          gameId: null,
          readAt: null,
        });
        expect(await notificationsFor(db, setter.id)).toHaveLength(0);
        expect(await notificationsFor(db, bystander.id)).toHaveLength(0);
      } finally {
        await close();
      }
    });

    it("writes one Notification per set", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        for (const levelTenths of [30, 32]) {
          await setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: target.id,
            levelTenths,
            reason: "new_to_group",
          });
        }
        expect(await notificationsFor(db, target.id)).toHaveLength(2);
      } finally {
        await close();
      }
    });

    it("writes nothing when a setter tries to set their own Level", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, group } = await setUp(db);
        await expect(
          setMemberLevel(db, {
            groupId: group.id,
            setterUserId: setter.id,
            targetUserId: setter.id,
            levelTenths: 40,
            reason: "new_to_group",
          }),
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
        expect(await db.query.notifications.findMany()).toHaveLength(0);
      } finally {
        await close();
      }
    });

    it("lists the set Level and its band for the target, never who set it or why", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        await setMemberLevel(db, {
          groupId: group.id,
          setterUserId: setter.id,
          targetUserId: target.id,
          levelTenths: 38,
          reason: "plays_above_results",
          note: "  Two months out, start him lower.  ",
        });

        const { items } = await listNotifications(db, { userId: target.id });
        expect(items).toHaveLength(1);
        const item = items[0];
        if (!item) {
          throw new Error("Missing the level_set Notification");
        }
        expect(item).toMatchObject({
          type: "level_set",
          audience: "player",
          actor: null,
          group: { id: group.id, name: "Friday Night" },
          game: null,
        });
        expect(item.levelSet).toEqual({
          level: "3.8",
          levelBand: "C1",
          sport: "padel",
        });
        expect(notificationCopy(item, "en")).toEqual({
          title: [
            { text: "Your Level was adjusted to ", strong: false },
            { text: "C+ 3.8", strong: true },
            { text: " based on your performance", strong: false },
          ],
          subline: "Think it’s wrong? You can dispute it.",
        });
      } finally {
        await close();
      }
    });

    it("still records who set it and why on the override", async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        await setMemberLevel(db, {
          groupId: group.id,
          setterUserId: setter.id,
          targetUserId: target.id,
          levelTenths: 46,
          reason: "back_from_injury",
          note: "  Two months out, start him lower.  ",
        });
        const [override] = await overridesFor(db, target.id);
        expect(override).toMatchObject({
          setByUserId: setter.id,
          setByRole: "level_setter",
          reason: "back_from_injury",
          note: "Two months out, start him lower.",
        });

        await setMemberLevel(db, {
          groupId: group.id,
          setterUserId: setter.id,
          targetUserId: target.id,
          levelTenths: 48,
          reason: "correcting_a_mistake",
        });
        expect((await ratingFor(db, target.id))?.mu).toBeCloseTo(
          muFromLevel(4.8),
          9,
        );
      } finally {
        await close();
      }
    });
  });
});

describe("setMemberLevel and the Level ceiling", () => {
  async function overridesFor(database: TestDatabase, userId: string) {
    return database.query.levelOverrides.findMany({
      where: eq(levelOverrides.userId, userId),
      orderBy: [asc(levelOverrides.createdAt)],
    });
  }

  for (const ceilingBand of [null, "B2"] as const) {
    it(`refuses 4.9 and accepts 4.8 on a ${ceilingBand ? "placed" : "default"} Rating, leaving its ceiling`, async () => {
      const { db, close } = await createPgliteDb();
      try {
        const { setter, target, group } = await setUp(db);
        await db.insert(ratings).values({
          userId: target.id,
          sport: GroupSportEnum.PADEL,
          mu: muFromLevel(4),
          phi: 150,
          sigma: 0.06,
          levelBand: "B3",
          ceilingBand,
        });
        const args = {
          groupId: group.id,
          setterUserId: setter.id,
          targetUserId: target.id,
          reason: "plays_above_results" as const,
        };

        await expect(
          setMemberLevel(db, { ...args, levelTenths: 49 }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message:
            "Set a level of 4.8 or below. Only Temba can place a player higher.",
        });
        await expect(
          setMemberLevel(db, { ...args, levelTenths: 49, locale: "ar" }),
        ).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: `حدّد مستوى ${isolate("4.8")} أو أقل. وحده Temba يستطيع وضع لاعب في مستوى أعلى.`,
        });
        expect(await overridesFor(db, target.id)).toHaveLength(0);

        await setMemberLevel(db, { ...args, levelTenths: 48 });
        const row = await ratingFor(db, target.id);
        expect(row?.mu).toBeCloseTo(muFromLevel(4.8), 9);
        expect(row?.ceilingBand).toBe(ceilingBand);
        const [override] = await overridesFor(db, target.id);
        expect(override?.ceilingBand).toBeNull();
      } finally {
        await close();
      }
    });
  }
});
