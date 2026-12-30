import { describe, expect, it } from "vitest";

import { courts, venues } from "@repo/db/schema";

import {
  DAY,
  ask,
  now,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { makeVenue, withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";

import { agreeToChallengeRequest } from "./agree";
import { declineChallengeRequest } from "./decline";
import { listChallengeRequestsForOperator } from "./listForOperator";
import { postChallengeRequest } from "./post";
import { suggestRequestTerms } from "./suggest";
import { withdrawChallengeRequest } from "./withdraw";

const day = (days: number) => new Date(now.getTime() + days * DAY);

describe("challengeRequests.listForOperator", () => {
  recordJobs();

  it("lists every Team's requests in the queue's order: New, Waiting, Booking, Posted, then Closed, each for 14 days", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const operatorUserId = setup.operator.id;
      const seven = { teamId: setup.seven.id, userId: setup.sevenCaptain };
      expect(
        (await listChallengeRequestsForOperator(db, { now })).requests,
      ).toEqual([]);

      const postedTooLongAgo = await ask(db, setup, {
        ...seven,
        startsAt: day(-15),
        now: day(-20),
      });
      await postChallengeRequest(db, {
        requestId: postedTooLongAgo.id,
        operatorUserId,
        now: day(-19),
      });
      const withdrawnTooLongAgo = await ask(db, setup, {
        ...seven,
        startsAt: day(-10),
        now: day(-20),
      });
      await withdrawChallengeRequest(db, {
        requestId: withdrawnTooLongAgo.id,
        userId: seven.userId,
        now: day(-15),
      });
      const postedAndPlayed = await ask(db, setup, {
        ...seven,
        startsAt: day(-4),
        now: day(-6),
      });
      await postChallengeRequest(db, {
        requestId: postedAndPlayed.id,
        operatorUserId,
        now: day(-5),
      });
      const ranOut = await ask(db, setup, {
        ...seven,
        startsAt: day(-2),
        now: day(-4),
      });
      const declined = await ask(db, setup, {
        ...seven,
        startsAt: day(4),
        now: day(-3),
      });
      await declineChallengeRequest(db, {
        requestId: declined.id,
        operatorUserId,
        now: day(-1),
      });

      const newLater = await ask(db, setup, { startsAt: day(5) });
      const newSooner = await ask(db, setup, { ...seven, startsAt: day(2) });
      const waiting = await ask(db, setup, { startsAt: day(4) });
      await suggestRequestTerms(db, {
        requestId: waiting.id,
        startsAt: day(6),
        operatorUserId,
        now,
      });
      const booking = await ask(db, setup, { startsAt: day(3) });
      await agreeToChallengeRequest(db, {
        requestId: booking.id,
        operatorUserId,
        now,
      });
      const postedAhead = await ask(db, setup, { ...seven, startsAt: day(3) });
      const ahead = await postChallengeRequest(db, {
        requestId: postedAhead.id,
        courtId: setup.pitchesCourt.id,
        operatorUserId,
        now,
      });

      const { requests } = await listChallengeRequestsForOperator(db, { now });

      expect(requests.map((request) => [request.id, request.state])).toEqual([
        [newSooner.id, "requested"],
        [newLater.id, "requested"],
        [waiting.id, "suggested"],
        [booking.id, "booking"],
        [postedAhead.id, "posted"],
        [postedAndPlayed.id, "posted"],
        [declined.id, "declined"],
        [ranOut.id, "expired"],
      ]);
      expect(requests[0]).toMatchObject({
        team: { id: setup.seven.id, displayName: "Sunday Seven" },
        requestedBy: { id: setup.sevenCaptain, name: "Seven 1" },
        asked: {
          venue: {
            id: setup.pitches.id,
            name: "Matchday Pitches",
            city: "Manama",
          },
          startsAt: day(2),
        },
        suggestion: null,
        challenge: null,
      });
      expect(requests[2]).toMatchObject({
        suggestion: { startsAt: day(6), accepted: false },
        terms: { startsAt: day(6) },
      });
      expect(requests[4]?.challenge).toMatchObject({
        id: ahead.challengeId,
        state: "open",
        court: { id: setup.pitchesCourt.id, name: "Court 1" },
      });
      expect(requests[5]?.challenge).toMatchObject({
        state: "expired",
        opponent: null,
      });
    });
  });

  it("lists the live Venues of each sport with their Courts of that sport", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      await database.insert(venues).values({
        name: "Closed Ground",
        city: "Manama",
        country: "BH",
        sports: ["football"],
        archivedAt: now,
      });
      const [second, cage] = await database
        .insert(courts)
        .values([
          { venueId: setup.pitches.id, name: "Court 2", sport: "football" },
          { venueId: setup.pitches.id, name: "Padel cage", sport: "padel" },
        ])
        .returning({ id: courts.id });

      const listed = await listChallengeRequestsForOperator(db, { now });

      expect(listed.venues.football).toEqual([
        {
          id: setup.arena.id,
          name: "Arad Arena",
          city: "Muharraq",
          courts: [{ id: setup.arenaCourt.id, name: "Court 1" }],
        },
        {
          id: setup.pitches.id,
          name: "Matchday Pitches",
          city: "Manama",
          courts: [
            { id: setup.pitchesCourt.id, name: "Court 1" },
            { id: second!.id, name: "Court 2" },
          ],
        },
      ]);
      expect(listed.venues.padel).toMatchObject([
        {
          id: central.id,
          name: "Padel Central",
          courts: [{ name: "Court 1" }],
        },
      ]);
      expect(
        listed.venues.football.flatMap((venue) => venue.courts),
      ).not.toContainEqual(expect.objectContaining({ id: cage!.id }));
    });
  });
});
