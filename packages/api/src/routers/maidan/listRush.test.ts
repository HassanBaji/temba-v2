import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { gamePlayers, groups, ratings, venues } from "@repo/db/schema";
import { INITIAL_SIGMA, muFromLevel } from "@repo/domain/level";

import {
  addPostedChallenge,
  courtOf,
  makeUsers,
  makeVenue,
  padelMatchup,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { acceptChallenge } from "#src/routers/challenges/accept";
import { createGame } from "#src/routers/games/create";
import { listPublicHubRows } from "#src/routers/games/listPublicPickup";
import { registerSeat } from "#src/routers/games/registerSeat";

import { listRush } from "./listRush";
import { addRushGame } from "./maidan.test-support";

const now = new Date("2026-11-08T10:00:00Z");
const HOUR = 60 * 60 * 1000;

describe("maidan.listRush", () => {
  recordJobs();

  it("lists the Public Games with no Group of the sport that are not hidden, cancelled or over, soonest first", async () => {
    await withDb(async ({ database, db }) => {
      const [operator, viewer] = await makeUsers(database, "Player", 2);
      const padelVenue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const pitch = await makeVenue(database, {
        name: "Pitch Park",
        city: "Hidd",
        sport: "football",
      });
      const [group] = await database
        .insert(groups)
        .values({ name: "Seef Padel Club", createdBy: operator! })
        .returning({ id: groups.id });
      const padel = (
        hours: number,
        overrides: Partial<Parameters<typeof addRushGame>[1]> = {},
      ) =>
        addRushGame(database, {
          createdBy: operator!,
          venueId: padelVenue.id,
          sport: "padel",
          startsAt: new Date(now.getTime() + hours * HOUR),
          ...overrides,
        });

      const tomorrow = await padel(24);
      const tonight = await padel(8);
      const underway = await padel(-0.5);
      await padel(-3);
      await padel(2, { isHidden: true });
      await padel(3, { cancelledAt: now });
      await padel(4, { isPublic: false });
      await padel(5, { groupId: group!.id });
      const football = await addRushGame(database, {
        createdBy: operator!,
        venueId: pitch.id,
        sport: "football",
        startsAt: new Date(now.getTime() + 6 * HOUR),
      });
      await database
        .insert(gamePlayers)
        .values({ gameId: tonight.id, userId: viewer! });

      const rows = await listRush(db, {
        userId: viewer!,
        sport: "padel",
        now,
      });
      expect(rows.map((row) => row.id)).toEqual([
        underway.id,
        tonight.id,
        tomorrow.id,
      ]);
      expect(rows[1]).toMatchObject({
        isPublic: true,
        groupId: null,
        groupName: null,
        sport: "padel",
        startTime: tonight.startsAt,
        venue: { id: padelVenue.id, name: "Padel Central", city: "Manama" },
        registeredUserCount: 1,
        playersAllowed: 4,
        registrationStatus: "open",
        isRegistered: true,
        canRegister: false,
        challenge: false,
      });
      expect(rows[2]).toMatchObject({
        startTime: tomorrow.startsAt,
        registeredUserCount: 0,
        registrationStatus: "open",
        isRegistered: false,
        canRegister: true,
      });

      const footballRows = await listRush(db, {
        userId: viewer!,
        sport: "football",
        now,
      });
      expect(footballRows.map((row) => row.id)).toEqual([football.id]);
      expect(footballRows[0]).toMatchObject({
        sport: "football",
        playersAllowed: 10,
      });

      expect(
        await listRush(db, {
          userId: viewer!,
          sport: "padel",
          now: new Date(now.getTime() + 30 * 24 * HOUR),
        }),
      ).toEqual([]);
    });
  });

  it("lists the Public Game an Operator creates with no Group, and keeps it once the viewer has a seat", async () => {
    await withDb(async ({ database, db }) => {
      const [operator, player] = await makeUsers(database, "Player", 2);
      await database.insert(ratings).values({
        userId: player!,
        sport: "padel",
        mu: muFromLevel(4.0),
        phi: 50,
        sigma: INITIAL_SIGMA,
        levelBand: "C2",
      });
      const venue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      await database
        .update(venues)
        .set({ partnerAt: new Date("2026-11-01T10:00:00Z") })
        .where(eq(venues.id, venue.id));
      const windowStart = new Date(Date.now() + 24 * HOUR);
      const created = await createGame(
        db,
        {
          createdBy: operator!,
          isPublic: true,
          format: "friendly_game",
          registrationMode: "individual",
          venueId: venue.id,
          courtId: (await courtOf(database, venue.id)).id,
          levelMinTenths: 30,
          levelMaxTenths: 45,
          windowStart,
          windowEnd: new Date(windowStart.getTime() + 1.5 * HOUR),
        },
        { operator: true },
      );

      const before = await listRush(db, { userId: player!, sport: "padel" });
      expect(before.map((row) => row.id)).toEqual([created.id]);
      expect(before[0]).toMatchObject({
        groupId: null,
        startTime: windowStart,
        levelMinTenths: 30,
        levelMaxTenths: 45,
        isRegistered: false,
        canRegister: true,
      });
      expect(
        await listRush(db, { userId: player!, sport: "football" }),
      ).toEqual([]);

      await registerSeat(db, {
        gameId: created.id,
        userId: player!,
        sideIndex: 1,
        position: "left",
      });

      const after = await listRush(db, { userId: player!, sport: "padel" });
      expect(after.map((row) => row.id)).toEqual([created.id]);
      expect(after[0]).toMatchObject({
        registeredUserCount: 1,
        isRegistered: true,
        isSeated: true,
        canRegister: false,
      });
      expect(
        (await listPublicHubRows(db, player!)).map((row) => row.id),
      ).not.toContain(created.id);
    });
  });

  it("leaves out a Challenge Game, which is nobody's to join", async () => {
    await withDb(async ({ database, db }) => {
      const match = await padelMatchup(database, now);
      const posted = await addPostedChallenge(database, {
        teamId: match.seef.id,
        postedBy: match.poster.ali,
        sport: "padel",
        venueId: match.venue.id,
        startsAt: new Date(now.getTime() + 48 * HOUR),
        postedAt: now,
      });
      await acceptChallenge(db, {
        challengeId: posted.id,
        teamId: match.riffa.id,
        userId: match.proposer.rafi,
        now,
      });

      expect(
        await listRush(db, {
          userId: match.proposer.rafi,
          sport: "padel",
          now,
        }),
      ).toEqual([]);
    });
  });
});
