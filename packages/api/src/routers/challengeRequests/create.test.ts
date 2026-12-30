import { describe, expect, it } from "vitest";

import { challengeFormatMessage } from "@repo/domain/challenge-form";
import { messagesFor } from "@repo/i18n/messages";

import {
  DAY,
  HOUR,
  MINUTE,
  ask,
  kickoff,
  now,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import {
  addOpenChallenge,
  addPostedChallenge,
  makeTeam,
  makeUsers,
  makeVenue,
  playTeams,
  refusal,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";

import { createChallengeRequest } from "./create";
import { withdrawChallengeRequest } from "./withdraw";

const en = messagesFor("en");

describe("challengeRequests.create", () => {
  const jobs = recordJobs();

  it("writes the request, its expiry Job an hour before the start, and tells every Operator", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);

      const { id } = await ask(db, setup, {
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        note: "  Friendly, on time  ",
      });

      expect(await requestRow(database, id)).toMatchObject({
        teamId: setup.gooz.id,
        sport: "football",
        status: "requested",
        requestedBy: setup.captain,
        sideSize: 6,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        venueId: setup.pitches.id,
        startsAt: kickoff,
        durationMinutes: 60,
        note: "Friendly, on time",
        nudgeTeamId: null,
        suggestedVenueId: null,
        handledBy: null,
        challengeId: null,
        createdAt: now,
        updatedAt: now,
      });
      expect(jobs.added).toEqual([
        expect.objectContaining({
          name: "challenge-request.expire",
          key: challengeRequestExpireJobKey(id),
          payload: { requestId: id },
          mode: "replace",
          runAt: new Date(kickoff.getTime() - HOUR),
        }),
        expect.objectContaining({ name: "notification.email" }),
        expect.objectContaining({ name: "notification.email" }),
      ]);
      const told = await requestNotices(
        database,
        id,
        "challenge_request_received",
      );
      expect(told.map((row) => row.recipientUserId).sort()).toEqual(
        [setup.operator.id, setup.otherOperator.id].sort(),
      );
      for (const row of told) {
        expect(row).toMatchObject({
          audience: "admin",
          actorUserId: setup.captain,
          teamId: setup.gooz.id,
          challengeRequestId: id,
        });
      }
    });
  });

  it("takes a padel pair with no Format, a 90-minute Game, and a Rematch with a Team it has played", async () => {
    await withDb(async ({ database, db }) => {
      const [ali, omar, rafi, saad] = await makeUsers(database, "Player", 4);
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
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      await playTeams(database, {
        teamIds: [seef.id, riffa.id],
        createdBy: ali!,
        venueId: central.id,
        sport: "padel",
        playedAt: new Date(now.getTime() - 7 * DAY),
      });

      const { id } = await createChallengeRequest(db, {
        teamId: seef.id,
        venueId: central.id,
        startsAt: kickoff,
        nudgeTeamId: riffa.id,
        userId: omar!,
        now,
      });

      expect(await requestRow(database, id)).toMatchObject({
        sport: "padel",
        requestedBy: omar,
        sideSize: null,
        durationMinutes: 90,
        note: null,
        nudgeTeamId: riffa.id,
      });
    });
  });

  it("refuses whoever does not act for the Team, and a form that breaks a rule", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const [ali, omar, solo] = await makeUsers(database, "Player", 3);
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const waiting = await makeTeam(database, {
        name: "Waiting",
        sport: "padel",
        userIds: [solo!],
      });
      const fiveIds = await makeUsers(database, "Five", 5);
      const five = await makeTeam(database, {
        name: "Friday Five",
        sport: "football",
        userIds: fiveIds,
      });
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const badRequest = (message: string) => ({
        code: "BAD_REQUEST",
        message,
      });

      expect(
        await refusal(ask(db, setup, { userId: setup.goozIds[1]! })),
      ).toEqual({ code: "FORBIDDEN", message: en.challenge.errors.notActing });
      expect(
        await refusal(ask(db, setup, { teamId: crypto.randomUUID() })),
      ).toMatchObject({ code: "NOT_FOUND" });

      expect(await refusal(ask(db, setup, { note: "x".repeat(141) }))).toEqual(
        badRequest(en.challenge.errors.noteTooLong(140)),
      );
      expect(
        await refusal(
          ask(db, setup, { levelMinTenths: 48, levelMaxTenths: 28 }),
        ),
      ).toEqual(badRequest(en.level.rangeInverted));

      expect(await refusal(ask(db, setup, { sideSize: null }))).toEqual(
        badRequest(en.challenge.errors.formatRequired),
      );
      expect(
        await refusal(
          ask(db, setup, { teamId: five.id, userId: fiveIds[0]!, sideSize: 6 }),
        ),
      ).toEqual(
        badRequest(
          challengeFormatMessage(
            "format_roster",
            { sideSize: 6, rosterCount: 5 },
            "en",
          ),
        ),
      );
      expect(
        await refusal(
          createChallengeRequest(db, {
            teamId: seef.id,
            sideSize: 5,
            venueId: central.id,
            startsAt: kickoff,
            userId: ali!,
            now,
          }),
        ),
      ).toEqual(badRequest(en.challenge.errors.formatOnPadel));
      expect(
        await refusal(
          createChallengeRequest(db, {
            teamId: waiting.id,
            venueId: central.id,
            startsAt: kickoff,
            userId: solo!,
            now,
          }),
        ),
      ).toEqual(badRequest(en.challenge.errors.padelRoster));

      expect(await refusal(ask(db, setup, { venueId: central.id }))).toEqual(
        badRequest(en.challenge.errors.venueSport.football),
      );
      expect(
        await refusal(ask(db, setup, { venueId: crypto.randomUUID() })),
      ).toEqual(badRequest(en.challenge.errors.venueSport.football));

      expect(
        await refusal(
          ask(db, setup, {
            startsAt: new Date(now.getTime() + DAY - MINUTE),
          }),
        ),
      ).toEqual(badRequest(en.challengeRequest.errors.startTooSoon));
      expect(
        await refusal(
          ask(db, setup, {
            startsAt: new Date(now.getTime() + 30 * DAY + MINUTE),
          }),
        ),
      ).toEqual(badRequest(en.challengeRequest.errors.startTooFar(30)));

      expect(
        await refusal(ask(db, setup, { nudgeTeamId: setup.gooz.id })),
      ).toEqual(badRequest(en.challenge.errors.nudgeOwn));
      expect(await refusal(ask(db, setup, { nudgeTeamId: seef.id }))).toEqual(
        badRequest(en.challenge.errors.nudgeSport),
      );
      expect(
        await refusal(ask(db, setup, { nudgeTeamId: setup.seven.id })),
      ).toEqual(badRequest(en.challenge.errors.nudgeNotPlayed));

      expect(await database.query.challengeRequests.findMany()).toEqual([]);
      expect(jobs.added).toEqual([]);
    });
  });

  it("takes a start exactly a day ahead and one exactly thirty days ahead", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);

      const soonest = await ask(db, setup, {
        startsAt: new Date(now.getTime() + DAY),
      });
      const furthest = await ask(db, setup, {
        startsAt: new Date(now.getTime() + 30 * DAY),
      });

      expect((await requestRow(database, soonest.id)).status).toBe("requested");
      expect((await requestRow(database, furthest.id)).status).toBe(
        "requested",
      );
    });
  });

  it("holds a Team to three live requests and open posted Challenges together", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const capReached = {
        code: "CONFLICT",
        message: en.challengeRequest.errors.capReached(3),
      };

      const first = await ask(db, setup);
      await ask(db, setup);
      await ask(db, setup);
      expect(await refusal(ask(db, setup))).toEqual(capReached);

      await withdrawChallengeRequest(db, {
        requestId: first.id,
        userId: setup.captain,
        now,
      });
      await addPostedChallenge(database, {
        teamId: setup.gooz.id,
        postedBy: setup.captain,
        sport: "football",
        venueId: setup.pitches.id,
        startsAt: kickoff,
        postedAt: now,
        sideSize: 6,
      });
      expect(await refusal(ask(db, setup))).toEqual(capReached);
    });
  });

  it("does not count what is closed, past its deadline, or posted the old way", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      await addOpenChallenge(database, {
        teamId: setup.gooz.id,
        postedBy: setup.captain,
        sport: "football",
        postedAt: now,
        sideSize: 6,
      });
      await addPostedChallenge(database, {
        teamId: setup.gooz.id,
        postedBy: setup.captain,
        sport: "football",
        venueId: setup.pitches.id,
        startsAt: new Date(now.getTime() + HOUR),
        postedAt: new Date(now.getTime() - 3 * DAY),
        sideSize: 6,
      });
      await ask(db, setup, {
        startsAt: new Date(now.getTime() + 30 * MINUTE),
        now: new Date(now.getTime() - 3 * DAY),
      });

      await ask(db, setup);
      await ask(db, setup);
      const third = await ask(db, setup);

      expect((await requestRow(database, third.id)).status).toBe("requested");
      expect((await refusal(ask(db, setup))).code).toBe("CONFLICT");
    });
  });
});
