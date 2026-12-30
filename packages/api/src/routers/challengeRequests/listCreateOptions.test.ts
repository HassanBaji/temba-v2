import { describe, expect, it } from "vitest";

import {
  DAY,
  MINUTE,
  kickoff,
  now,
} from "#src/challenge-requests/challenge-requests.test-support";
import {
  addOpenChallenge,
  addPostedChallenge,
  makeTeam,
  makeUsers,
  makeVenue,
  playTeams,
  rate,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";

import { createChallengeRequest } from "./create";
import { listRequestCreateOptions } from "./listCreateOptions";
import { withdrawChallengeRequest } from "./withdraw";

describe("challengeRequests.listCreateOptions", () => {
  recordJobs();

  it("lists the viewer's Teams that may ask, with what each holds against the cap, Venues per sport and the rule numbers", async () => {
    await withDb(async ({ database, db }) => {
      const roster = await makeUsers(database, "Gooz", 7);
      const captain = roster[0]!;
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds: roster,
      });
      await makeTeam(database, {
        name: "Four FC",
        sport: "football",
        userIds: [captain, ...(await makeUsers(database, "Four", 3))],
      });
      const [partner, other] = await makeUsers(database, "Seef", 2);
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [captain, partner!],
      });
      await makeTeam(database, {
        name: "Waiting",
        sport: "padel",
        userIds: [captain],
      });
      const busy = await makeTeam(database, {
        name: "Busy Pair",
        sport: "padel",
        userIds: [other!, captain],
      });
      await addOpenChallenge(database, {
        teamId: busy.id,
        postedBy: captain,
        sport: "padel",
        postedAt: now,
      });
      await makeTeam(database, {
        name: "Not mine FC",
        sport: "football",
        userIds: [partner!, ...(await makeUsers(database, "Else", 5))],
      });
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const pitches = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });

      const goozAsks = (overrides: { startsAt?: Date; now?: Date } = {}) =>
        createChallengeRequest(db, {
          teamId: gooz.id,
          sideSize: 7,
          venueId: pitches.id,
          startsAt: kickoff,
          userId: captain,
          now,
          ...overrides,
        });
      await goozAsks();
      const withdrawn = await goozAsks();
      await withdrawChallengeRequest(db, {
        requestId: withdrawn.id,
        userId: captain,
        now,
      });
      await goozAsks({
        startsAt: new Date(now.getTime() + 30 * MINUTE),
        now: new Date(now.getTime() - 3 * DAY),
      });
      await addPostedChallenge(database, {
        teamId: gooz.id,
        postedBy: captain,
        sport: "football",
        venueId: pitches.id,
        startsAt: kickoff,
        postedAt: now,
        sideSize: 7,
      });
      for (let asked = 0; asked < 3; asked += 1) {
        await createChallengeRequest(db, {
          teamId: seef.id,
          venueId: central.id,
          startsAt: kickoff,
          userId: partner!,
          now,
        });
      }

      const options = await listRequestCreateOptions(db, {
        userId: captain,
        now,
      });

      expect(
        options.teams.map((team) => [
          team.id,
          team.displayName,
          team.sport,
          team.rosterCount,
          team.formatsPlayable,
          team.liveCount,
          team.canRequest,
        ]),
      ).toEqual([
        [gooz.id, "Gooz FC", "football", 7, [5, 6, 7], 2, true],
        [seef.id, "Seef Smashers", "padel", 2, [], 3, false],
        [busy.id, "Busy Pair", "padel", 2, [], 0, true],
      ]);
      expect(
        options.teams[1]?.members.map((member) => [
          member.userId,
          member.isViewer,
        ]),
      ).toEqual([
        [captain, true],
        [partner, false],
      ]);
      expect(options.venues).toEqual({
        padel: [{ id: central.id, name: "Padel Central", city: "Manama" }],
        football: [
          { id: pitches.id, name: "Matchday Pitches", city: "Manama" },
        ],
      });
      expect(options).toMatchObject({
        defaultDurationMinutes: { padel: 90, football: 60 },
        liveCap: 3,
        minLeadHours: 24,
        maxDaysAhead: 30,
      });
    });
  });

  it("lists the Teams each has played, for a Rematch, and nothing for a viewer with no Team", async () => {
    await withDb(async ({ database, db }) => {
      const roster = await makeUsers(database, "Gooz", 7);
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds: roster,
      });
      const aradIds = await makeUsers(database, "Arad", 6);
      const arad = await makeTeam(database, {
        name: "Arad Athletic",
        sport: "football",
        userIds: aradIds,
      });
      await rate(database, aradIds, "football", 1400);
      const arena = await makeVenue(database, {
        name: "Arad Arena",
        city: "Muharraq",
        sport: "football",
      });
      const playedAt = new Date(now.getTime() - 5 * DAY);
      await playTeams(database, {
        teamIds: [gooz.id, arad.id],
        createdBy: roster[0]!,
        venueId: arena.id,
        sport: "football",
        sideSize: 6,
        playedAt,
      });

      const [team] = (
        await listRequestCreateOptions(db, { userId: roster[0]!, now })
      ).teams;
      expect(team?.playedTeams).toEqual([
        {
          id: arad.id,
          displayName: "Arad Athletic",
          teamLevel: expect.objectContaining({ tenths: 28 }),
          lastGame: { playedAt, sideSize: 6, venueId: arena.id },
        },
      ]);
      expect(team?.record).toEqual({
        gamesPlayed: 1,
        wins: 1,
        draws: 0,
        losses: 0,
      });

      const member = await listRequestCreateOptions(db, {
        userId: roster[1]!,
        now,
      });
      expect(member.teams).toEqual([]);
      expect(member.venues.football).toHaveLength(1);
    });
  });
});
