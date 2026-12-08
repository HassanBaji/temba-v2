import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { courts, user, venueManagers, venues } from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";

import { createCaller } from "#src/root";
import { createTRPCContext } from "#src/trpc";
import { venueById } from "#src/routers/venues/byId";
import { createVenue } from "#src/routers/venues/create";
import { listVenues } from "#src/routers/venues/list";
import { setVenueSports } from "#src/routers/venues/setSports";

async function insertVenue(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(venues)
    .values({ name, city: "Manama", country: "BH" })
    .returning({ id: venues.id, sports: venues.sports });
  if (!row) {
    throw new Error("Failed to insert venue");
  }
  return row;
}

async function storedSports(database: TestDatabase, venueId: string) {
  const [row] = await database
    .select({ sports: venues.sports })
    .from(venues)
    .where(eq(venues.id, venueId));
  return row?.sports;
}

function callerFor(
  database: TestDatabase,
  clerkId: string,
  metadata: Record<string, unknown> | undefined,
) {
  return createCaller(() =>
    createTRPCContext({
      db: database as unknown as Parameters<typeof createTRPCContext>[0]["db"],
      userId: clerkId,
      getPublicMetadata: async () => metadata,
      headers: new Headers(),
      webOrigin: "https://temba.example",
      locale: "en",
    }),
  );
}

describe("Venue sports", () => {
  it("starts a Venue padel only unless create says otherwise", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const plain = await insertVenue(db, "Club A");
      expect(plain.sports).toEqual(["padel"]);

      const pitch = await createVenue(db, {
        name: "Pitch B",
        city: "Riffa",
        country: "BH",
        sports: ["football"],
      });
      expect(pitch.sports).toEqual(["football"]);

      const both = await createVenue(db, {
        name: "Club C",
        city: "Riffa",
        country: "BH",
        sports: ["football", "padel", "football"],
      });
      expect(both.sports).toEqual(["padel", "football"]);
    } finally {
      await close();
    }
  });

  it("sets the sports and shows them to an Operator", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const venue = await insertVenue(db, "Club A");

      await expect(
        setVenueSports(db, { venueId: venue.id, sports: ["football"] }),
      ).resolves.toEqual({ id: venue.id, sports: ["football"] });
      expect(await storedSports(db, venue.id)).toEqual(["football"]);
      expect((await venueById(db, { venueId: venue.id })).sports).toEqual([
        "football",
      ]);
      expect(
        (await listVenues(db)).find((row) => row.id === venue.id)?.sports,
      ).toEqual(["football"]);

      await setVenueSports(db, {
        venueId: venue.id,
        sports: ["football", "padel"],
      });
      expect(await storedSports(db, venue.id)).toEqual(["padel", "football"]);
    } finally {
      await close();
    }
  });

  it("refuses to drop a sport the Venue still has Courts for", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const venue = await insertVenue(db, "Club A");
      await db.insert(courts).values({ venueId: venue.id, name: "Court 1" });

      await expect(
        setVenueSports(db, { venueId: venue.id, sports: ["football"] }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message:
          "This Venue still has padel Courts. Change or delete them first.",
      });
      expect(await storedSports(db, venue.id)).toEqual(["padel"]);

      await setVenueSports(db, {
        venueId: venue.id,
        sports: ["padel", "football"],
      });
      await db
        .insert(courts)
        .values({ venueId: venue.id, name: "Pitch 1", sport: "football" });
      await expect(
        setVenueSports(db, { venueId: venue.id, sports: ["padel"] }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message:
          "This Venue still has football pitches. Change or delete them first.",
      });
    } finally {
      await close();
    }
  });

  it("is NOT_FOUND for a Venue that does not exist", async () => {
    const { db, close } = await createPgliteDb();
    try {
      await expect(
        setVenueSports(db, {
          venueId: crypto.randomUUID(),
          sports: ["padel"],
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    } finally {
      await close();
    }
  });

  it("is an Operator's door: a Venue manager and a plain User are refused", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const venue = await insertVenue(db, "Club A");
      const [manager] = await db
        .insert(user)
        .values({
          name: "Manager",
          email: "manager@example.com",
          clerkId: "clerk_manager",
        })
        .returning({ id: user.id });
      await db.insert(user).values({
        name: "Operator",
        email: "operator@example.com",
        clerkId: "clerk_operator",
      });
      if (!manager) {
        throw new Error("Failed to insert user");
      }
      await db
        .insert(venueManagers)
        .values({ venueId: venue.id, userId: manager.id });

      for (const [clerkId, metadata] of [
        ["clerk_manager", {}],
        ["clerk_operator", { operator: false }],
      ] as const) {
        await expect(
          callerFor(db, clerkId, metadata).venues.setSports({
            venueId: venue.id,
            sports: ["football"],
          }),
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
      expect(await storedSports(db, venue.id)).toEqual(["padel"]);

      const operator = callerFor(db, "clerk_operator", { operator: true });
      await expect(
        operator.venues.setSports({ venueId: venue.id, sports: [] }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(
        operator.venues.setSports({
          venueId: venue.id,
          sports: ["football", "padel"],
        }),
      ).resolves.toEqual({ id: venue.id, sports: ["padel", "football"] });
    } finally {
      await close();
    }
  });
});
