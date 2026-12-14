import { describe, expect, it } from "vitest";

import {
  addOpenChallenge,
  addPostedChallenge,
  makeTeam,
  makeUsers,
  makeVenue,
  playTeams,
  rate,
  withDb,
  type Fixture,
} from "#src/challenges/challenges.test-support";

import { challengeById } from "./byId";
import { listOpen } from "./listOpen";
import { postChallenge } from "./post";

const now = new Date("2026-11-08T10:00:00Z");

async function footballTeam(
  fixture: Fixture,
  name: string,
  size: number,
  mu: number | null,
) {
  const userIds = await makeUsers(fixture.database, name, size);
  const team = await makeTeam(fixture.database, {
    name,
    sport: "football",
    userIds,
  });
  if (mu != null) {
    await rate(fixture.database, userIds, "football", mu);
  }
  return { team, captain: userIds[0]! };
}

describe("challenges.listOpen eligibility", () => {
  it("greys the card for a Roster below the Format, a Team Level outside the range, or no rated member", async () => {
    await withDb(async (fixture) => {
      const gooz = await footballTeam(fixture, "Gooz FC", 12, 1400);
      const { id } = await postChallenge(fixture.db, {
        teamId: gooz.team.id,
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        userId: gooz.captain,
        now,
      });

      const short = await footballTeam(fixture, "Short FC", 5, 1400);
      const weak = await footballTeam(fixture, "Weak FC", 7, 1000);
      const unrated = await footballTeam(fixture, "Unrated FC", 6, null);
      const ready = await footballTeam(fixture, "Ready FC", 6, 1400);
      const [loner] = await makeUsers(fixture.database, "Loner", 1);

      const viewerOf = async (userId: string) => {
        const board = await listOpen(fixture.db, { userId, now });
        expect(board.challenges.map((card) => card.id)).toEqual([id]);
        const detail = await challengeById(fixture.db, {
          challengeId: id,
          userId,
          now,
        });
        return {
          card: board.challenges[0]!.viewer,
          eligible: detail.viewerEligibleTeams,
        };
      };

      expect(await viewerOf(short.captain)).toEqual({
        card: expect.objectContaining({
          eligibleTeams: [],
          ineligibleReason: "roster_short",
        }),
        eligible: [],
      });
      expect((await viewerOf(weak.captain)).card.ineligibleReason).toBe(
        "level_outside",
      );
      expect((await viewerOf(weak.captain)).eligible).toEqual([]);
      expect((await viewerOf(unrated.captain)).card.ineligibleReason).toBe(
        "no_level",
      );
      expect((await viewerOf(unrated.captain)).eligible).toEqual([]);
      expect(await viewerOf(ready.captain)).toEqual({
        card: expect.objectContaining({
          eligibleTeams: [{ id: ready.team.id, displayName: "Ready FC" }],
          ineligibleReason: null,
        }),
        eligible: [{ id: ready.team.id, displayName: "Ready FC" }],
      });
      expect((await viewerOf(loner!)).card.ineligibleReason).toBe("no_team");
      expect(await viewerOf(gooz.captain)).toEqual({
        card: expect.objectContaining({
          ineligibleReason: "own",
          actsForPoster: true,
        }),
        eligible: [],
      });
    });
  });

  it("reads the poster Team, its Team Level, record and first six members", async () => {
    await withDb(async (fixture) => {
      const gooz = await footballTeam(fixture, "Gooz FC", 12, 1400);
      const venue = await makeVenue(fixture.database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      await postChallenge(fixture.db, {
        teamId: gooz.team.id,
        sideSize: 6,
        venueIds: [venue.id],
        userId: gooz.captain,
        now,
      });
      const [card] = (await listOpen(fixture.db, { userId: gooz.captain, now }))
        .challenges;
      expect(card).toMatchObject({
        state: "open",
        sport: "football",
        sideSize: 6,
        proposalCount: 0,
        venues: [{ id: venue.id, name: "Matchday Pitches", city: "Manama" }],
        team: {
          id: gooz.team.id,
          displayName: "Gooz FC",
          rosterCount: 12,
          teamLevel: { tenths: 28, level: "2.8", band: "C" },
          record: { gamesPlayed: 0, wins: 0, draws: 0, losses: 0 },
        },
        postedBy: { id: gooz.captain, name: "Gooz FC 1" },
      });
      expect(card?.team.members).toHaveLength(6);
    });
  });

  it("drops a Challenge past its seven days from the board before the job runs", async () => {
    await withDb(async (fixture) => {
      const gooz = await footballTeam(fixture, "Gooz FC", 6, null);
      const { id } = await postChallenge(fixture.db, {
        teamId: gooz.team.id,
        sideSize: 6,
        userId: gooz.captain,
        now,
      });
      const later = new Date(now.getTime() + 8 * 24 * 60 * 60 * 1000);
      expect(
        (await listOpen(fixture.db, { userId: gooz.captain, now: later }))
          .challenges,
      ).toEqual([]);
      const detail = await challengeById(fixture.db, {
        challengeId: id,
        userId: gooz.captain,
        now: later,
      });
      expect(detail.state).toBe("expired");
    });
  });
});

describe("challenges.listOpen filters", () => {
  it("filters by sport, Level overlap, Venue city and day, keeping the open-ended ones", async () => {
    await withDb(async (fixture) => {
      const manama = await makeVenue(fixture.database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const muharraq = await makeVenue(fixture.database, {
        name: "Arad Arena",
        city: "Muharraq",
        sport: "football",
      });
      const [ali, omar] = await makeUsers(fixture.database, "Seef", 2);
      const seef = await makeTeam(fixture.database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const padel = await postChallenge(fixture.db, {
        teamId: seef.id,
        userId: ali!,
        now,
      });
      const friday = await footballTeam(fixture, "Friday FC", 6, null);
      const fridayChallenge = await postChallenge(fixture.db, {
        teamId: friday.team.id,
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        venueIds: [manama.id],
        days: ["fri"],
        userId: friday.captain,
        now: new Date(now.getTime() + 1000),
      });
      const saturday = await footballTeam(fixture, "Saturday FC", 6, null);
      const saturdayChallenge = await postChallenge(fixture.db, {
        teamId: saturday.team.id,
        sideSize: 5,
        levelMinTenths: 49,
        levelMaxTenths: 62,
        venueIds: [muharraq.id],
        days: ["sat"],
        userId: saturday.captain,
        now: new Date(now.getTime() + 2000),
      });

      const ids = async (filters: Parameters<typeof listOpen>[1]["filters"]) =>
        (
          await listOpen(fixture.db, { userId: ali!, filters, now })
        ).challenges.map((card) => card.id);

      const all = await listOpen(fixture.db, { userId: ali!, now });
      expect(all.challenges.map((card) => card.id)).toEqual([
        saturdayChallenge.id,
        fridayChallenge.id,
        padel.id,
      ]);
      expect(all.areas).toEqual(["Manama", "Muharraq"]);
      expect(await ids({ sport: "football" })).toEqual([
        saturdayChallenge.id,
        fridayChallenge.id,
      ]);
      expect(await ids({ levelMinTenths: 28, levelMaxTenths: 34 })).toEqual([
        fridayChallenge.id,
        padel.id,
      ]);
      expect(await ids({ area: "manama" })).toEqual([
        fridayChallenge.id,
        padel.id,
      ]);
      expect(await ids({ weekday: "fri" })).toEqual([
        fridayChallenge.id,
        padel.id,
      ]);
      expect(await ids({ sport: "football", weekday: "sat" })).toEqual([
        saturdayChallenge.id,
      ]);
    });
  });
});

describe("challenges.listOpen and byId on a Rematch", () => {
  it("names the nudged Team, tells its acting Users so with Accept for it, and keeps the Challenge open to everyone eligible", async () => {
    await withDb(async ({ database, db }) => {
      const [ali, omar, rafi, saad, rafiPartner, hana, lulu] = await makeUsers(
        database,
        "Player",
        7,
      );
      const rafiTwo = await makeTeam(database, {
        name: "Rafi Two",
        sport: "padel",
        userIds: [rafi!, rafiPartner!],
      });
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const riffa = await makeTeam(database, {
        name: "Riffa Rackets",
        sport: "padel",
        userIds: [rafi!, saad!],
      });
      const juffair = await makeTeam(database, {
        name: "Juffair Jets",
        sport: "padel",
        userIds: [hana!, lulu!],
      });
      const venue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      await playTeams(database, {
        teamIds: [seef.id, riffa.id],
        createdBy: ali!,
        venueId: venue.id,
        sport: "padel",
        playedAt: new Date("2026-11-01T18:00:00Z"),
      });
      const { id } = await postChallenge(db, {
        teamId: seef.id,
        venueIds: [venue.id],
        nudgeTeamId: riffa.id,
        userId: ali!,
        now,
      });
      const nudgedTeam = { id: riffa.id, displayName: "Riffa Rackets" };

      const forRafi = (await listOpen(db, { userId: rafi!, now })).challenges;
      expect(forRafi).toHaveLength(1);
      expect(forRafi[0]).toMatchObject({
        id,
        nudgedTeam,
        viewerTeamIsNudged: true,
      });
      expect(forRafi[0]!.viewer.eligibleTeams.map((team) => team.id)).toEqual([
        riffa.id,
        rafiTwo.id,
      ]);

      for (const userId of [hana!, ali!]) {
        const [card] = (await listOpen(db, { userId, now })).challenges;
        expect(card).toMatchObject({
          id,
          nudgedTeam,
          viewerTeamIsNudged: false,
        });
      }
      const [forHana] = (await listOpen(db, { userId: hana!, now })).challenges;
      expect(forHana!.viewer.eligibleTeams).toEqual([
        { id: juffair.id, displayName: "Juffair Jets" },
      ]);

      const detail = await challengeById(db, {
        challengeId: id,
        userId: saad!,
        now,
      });
      expect(detail).toMatchObject({
        state: "open",
        nudgedTeam,
        viewerTeamIsNudged: true,
        viewerEligibleTeams: [{ id: riffa.id, displayName: "Riffa Rackets" }],
      });
      expect(
        await challengeById(db, { challengeId: id, userId: hana!, now }),
      ).toMatchObject({ nudgedTeam, viewerTeamIsNudged: false });
    });
  });

  it("reads no nudge on an ordinary Challenge", async () => {
    await withDb(async ({ database, db }) => {
      const [ali, omar, hana] = await makeUsers(database, "Player", 3);
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const { id } = await postChallenge(db, {
        teamId: seef.id,
        userId: ali!,
        now,
      });
      const [card] = (await listOpen(db, { userId: hana!, now })).challenges;
      expect(card).toMatchObject({
        id,
        nudgedTeam: null,
        viewerTeamIsNudged: false,
      });
    });
  });
});

describe("challenges.listOpen with posted Challenges", () => {
  it("lists the posted ones first by soonest start, then the rest newest first, and filters a posted one by its Venue and the day it starts", async () => {
    await withDb(async (fixture) => {
      const { database, db } = fixture;
      const manama = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const muharraq = await makeVenue(database, {
        name: "Arad Arena",
        city: "Muharraq",
        sport: "football",
      });
      const riffa = await makeVenue(database, {
        name: "Padel Central",
        city: "Riffa",
        sport: "padel",
      });
      const after = (seconds: number) =>
        new Date(now.getTime() + seconds * 1000);

      const gooz = await footballTeam(fixture, "Gooz FC", 7, null);
      const legacyFootball = await addOpenChallenge(database, {
        teamId: gooz.team.id,
        postedBy: gooz.captain,
        sport: "football",
        sideSize: 5,
        postedAt: now,
      });
      const [ali, omar, hana, lulu, stranger] = await makeUsers(
        database,
        "Player",
        5,
      );
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const legacyPadel = await addOpenChallenge(database, {
        teamId: seef.id,
        postedBy: ali!,
        sport: "padel",
        postedAt: after(1),
      });
      const friday = await footballTeam(fixture, "Friday FC", 7, null);
      const fridayStart = new Date("2026-11-13T15:00:00Z");
      const onFriday = await addPostedChallenge(database, {
        teamId: friday.team.id,
        postedBy: friday.captain,
        sport: "football",
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        venueId: manama.id,
        startsAt: fridayStart,
        postedAt: after(2),
        pricePerPlayerFils: 2000,
      });
      const thursday = await footballTeam(fixture, "Thursday FC", 7, null);
      const thursdayStart = new Date("2026-11-12T15:00:00Z");
      const onThursday = await addPostedChallenge(database, {
        teamId: thursday.team.id,
        postedBy: thursday.captain,
        sport: "football",
        sideSize: 5,
        venueId: muharraq.id,
        startsAt: thursdayStart,
        postedAt: after(3),
      });
      const juffair = await makeTeam(database, {
        name: "Juffair Jets",
        sport: "padel",
        userIds: [hana!, lulu!],
      });
      // 01:30 on Saturday in Bahrain, still Friday in UTC.
      const pastMidnight = await addPostedChallenge(database, {
        teamId: juffair.id,
        postedBy: hana!,
        sport: "padel",
        venueId: riffa.id,
        startsAt: new Date("2026-11-13T22:30:00Z"),
        postedAt: after(4),
      });

      const ids = async (
        filters?: Parameters<typeof listOpen>[1]["filters"],
        at = now,
      ) =>
        (
          await listOpen(db, { userId: stranger!, filters, now: at })
        ).challenges.map((card) => card.id);

      const board = await listOpen(db, { userId: stranger!, now });
      expect(board.challenges.map((card) => card.id)).toEqual([
        onThursday.id,
        onFriday.id,
        pastMidnight.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
      expect(board.areas).toEqual(["Manama", "Muharraq", "Riffa"]);
      expect(board.challenges[1]).toMatchObject({
        state: "open",
        sideSize: 6,
        venues: [{ id: manama.id, name: "Matchday Pitches", city: "Manama" }],
        posted: {
          venue: { id: manama.id, name: "Matchday Pitches", city: "Manama" },
          court: null,
          startsAt: fridayStart,
          pricePerPlayerFils: 2000,
        },
        team: { id: friday.team.id, displayName: "Friday FC" },
      });
      expect(board.challenges[3]?.posted).toBeNull();

      expect(await ids({ sport: "football" })).toEqual([
        onThursday.id,
        onFriday.id,
        legacyFootball.id,
      ]);
      expect(await ids({ weekday: "thu" })).toEqual([
        onThursday.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
      expect(await ids({ weekday: "fri" })).toEqual([
        onFriday.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
      expect(await ids({ weekday: "sat" })).toEqual([
        pastMidnight.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
      expect(await ids({ sport: "football", weekday: "sat" })).toEqual([
        legacyFootball.id,
      ]);
      expect(await ids({ area: "muharraq" })).toEqual([
        onThursday.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
      expect(await ids({ area: "Riffa", sport: "padel" })).toEqual([
        pastMidnight.id,
        legacyPadel.id,
      ]);
      expect(await ids({ levelMinTenths: 49 })).toEqual([
        onThursday.id,
        pastMidnight.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);

      const lastHour = new Date(thursdayStart.getTime() - 60 * 60 * 1000);
      expect(await ids(undefined, new Date(lastHour.getTime() - 1000))).toEqual(
        [
          onThursday.id,
          onFriday.id,
          pastMidnight.id,
          legacyPadel.id,
          legacyFootball.id,
        ],
      );
      expect(await ids(undefined, lastHour)).toEqual([
        onFriday.id,
        pastMidnight.id,
        legacyPadel.id,
        legacyFootball.id,
      ]);
    });
  });

  it("tells the viewer which of their Teams may accept a posted Challenge", async () => {
    await withDb(async (fixture) => {
      const { database, db } = fixture;
      const venue = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const gooz = await footballTeam(fixture, "Gooz FC", 7, 1400);
      const posted = await addPostedChallenge(database, {
        teamId: gooz.team.id,
        postedBy: gooz.captain,
        sport: "football",
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        venueId: venue.id,
        startsAt: new Date("2026-11-12T15:00:00Z"),
        postedAt: now,
      });
      const ready = await footballTeam(fixture, "Ready FC", 6, 1400);
      const short = await footballTeam(fixture, "Short FC", 5, 1400);
      const weak = await footballTeam(fixture, "Weak FC", 7, 1000);

      const viewerOf = async (userId: string) => {
        const board = await listOpen(db, { userId, now });
        expect(board.challenges.map((card) => card.id)).toEqual([posted.id]);
        return board.challenges[0]!.viewer;
      };

      expect(await viewerOf(ready.captain)).toEqual({
        eligibleTeams: [{ id: ready.team.id, displayName: "Ready FC" }],
        ineligibleReason: null,
        actsForPoster: false,
      });
      expect((await viewerOf(short.captain)).ineligibleReason).toBe(
        "roster_short",
      );
      expect((await viewerOf(weak.captain)).ineligibleReason).toBe(
        "level_outside",
      );
      expect(await viewerOf(gooz.captain)).toEqual({
        eligibleTeams: [],
        ineligibleReason: "own",
        actsForPoster: true,
      });
    });
  });
});
