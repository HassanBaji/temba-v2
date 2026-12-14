import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  challengeProposals,
  challengeRequests,
  challenges,
} from "@repo/db/schema";

import {
  DAY,
  HOUR,
  MINUTE,
  ask,
  kickoff,
  now,
  otherKickoff,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { playTeams, withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";

import { agreeToChallengeRequest } from "./agree";
import { declineChallengeRequest } from "./decline";
import { listMyChallengeRequests, MY_REQUESTS_LIMIT } from "./listMine";
import { postChallengeRequest } from "./post";
import { suggestRequestTerms } from "./suggest";
import { withdrawChallengeRequest } from "./withdraw";

const day = (days: number) => new Date(now.getTime() + days * DAY);

describe("challengeRequests.listMine", () => {
  recordJobs();

  it("lists the requests of the viewer's Teams: live first with the one to answer leading, then closed, newest first", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const operatorUserId = setup.operator.id;
      await playTeams(database, {
        teamIds: [setup.gooz.id, setup.seven.id],
        createdBy: setup.captain,
        venueId: setup.pitches.id,
        sport: "football",
        playedAt: day(-60),
        sideSize: 6,
      });

      const tooOld = await ask(db, setup, {
        startsAt: day(-38),
        now: day(-40),
      });
      await withdrawChallengeRequest(db, {
        requestId: tooOld.id,
        userId: setup.captain,
        now: day(-39),
      });
      const ranOut = await ask(db, setup, { startsAt: day(-3), now: day(-5) });
      const declined = await ask(db, setup, { startsAt: day(6), now: day(-3) });
      const withdrawn = await ask(db, setup, {
        startsAt: day(7),
        now: day(-3),
      });
      await declineChallengeRequest(db, {
        requestId: declined.id,
        reason: "The field is closed that week.",
        operatorUserId,
        now: day(-2),
      });
      await withdrawChallengeRequest(db, {
        requestId: withdrawn.id,
        userId: setup.captain,
        now: day(-1),
      });

      const earlyBooking = await ask(db, setup, { startsAt: day(2) });
      await agreeToChallengeRequest(db, {
        requestId: earlyBooking.id,
        operatorUserId,
        now,
      });
      const answerMe = await ask(db, setup, { startsAt: day(5) });
      await suggestRequestTerms(db, {
        requestId: answerMe.id,
        startsAt: day(6),
        venueId: setup.arena.id,
        operatorUserId,
        now,
      });
      const onBoard = await ask(db, setup, {
        startsAt: day(3),
        nudgeTeamId: setup.seven.id,
      });
      const posted = await postChallengeRequest(db, {
        requestId: onBoard.id,
        courtId: setup.pitchesCourt.id,
        pricePerPlayerFils: 1500,
        operatorUserId,
        now,
      });
      const theirs = await ask(db, setup, {
        teamId: setup.seven.id,
        userId: setup.sevenCaptain,
      });

      const { requests } = await listMyChallengeRequests(db, {
        userId: setup.captain,
        now,
      });

      expect(requests.map((request) => [request.id, request.state])).toEqual([
        [answerMe.id, "suggested"],
        [earlyBooking.id, "booking"],
        [onBoard.id, "posted"],
        [withdrawn.id, "withdrawn"],
        [declined.id, "declined"],
        [ranOut.id, "expired"],
      ]);
      const pitches = {
        id: setup.pitches.id,
        name: "Matchday Pitches",
        city: "Manama",
      };
      const arena = {
        id: setup.arena.id,
        name: "Arad Arena",
        city: "Muharraq",
      };
      expect(requests[0]).toEqual({
        id: answerMe.id,
        sport: "football",
        state: "suggested",
        team: { id: setup.gooz.id, displayName: "Gooz FC" },
        requestedBy: { id: setup.captain, name: "Gooz 1" },
        sideSize: 6,
        levelMinTenths: null,
        levelMaxTenths: null,
        durationMinutes: 60,
        note: null,
        asked: { venue: pitches, startsAt: day(5) },
        suggestion: { venue: arena, startsAt: day(6), accepted: false },
        terms: { venue: arena, startsAt: day(6) },
        declineReason: null,
        rematchTeam: null,
        challenge: null,
        createdAt: now,
        updatedAt: now,
      });
      expect(requests[1]).toMatchObject({
        suggestion: null,
        terms: { venue: pitches, startsAt: day(2) },
      });
      expect(requests[2]).toMatchObject({
        rematchTeam: { id: setup.seven.id, displayName: "Sunday Seven" },
        challenge: {
          id: posted.challengeId,
          state: "open",
          gameId: null,
          pricePerPlayerFils: 1500,
          court: { id: setup.pitchesCourt.id, name: "Court 1" },
          opponent: null,
        },
      });
      expect(requests[4]?.declineReason).toBe("The field is closed that week.");

      const forSeven = await listMyChallengeRequests(db, {
        userId: setup.sevenCaptain,
        now,
      });
      expect(forSeven.requests.map((request) => request.id)).toEqual([
        theirs.id,
      ]);
      const forAMember = await listMyChallengeRequests(db, {
        userId: setup.goozIds[1]!,
        now,
      });
      expect(forAMember.requests).toEqual([]);
    });
  });

  it("reads the clocks: a request past its deadline is expired, a Challenge nobody took in time too, and an accepted one names the Team", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const operatorUserId = setup.operator.id;
      const waiting = await ask(db, setup, { startsAt: day(2) });
      const lapsing = await ask(db, setup, { startsAt: day(3) });
      await postChallengeRequest(db, {
        requestId: lapsing.id,
        operatorUserId,
        now,
      });
      const taken = await ask(db, setup, { startsAt: day(4) });
      const posted = await postChallengeRequest(db, {
        requestId: taken.id,
        operatorUserId,
        now,
      });
      const [accepted] = await database
        .insert(challengeProposals)
        .values({
          challengeId: posted.challengeId,
          teamId: setup.seven.id,
          proposedBy: setup.sevenCaptain,
          venueId: setup.pitches.id,
          startsAt: day(4),
          expiresAt: new Date(day(4).getTime() - HOUR),
          status: "confirmed",
        })
        .returning({ id: challengeProposals.id });
      const { gameId } = await playTeams(database, {
        teamIds: [setup.gooz.id, setup.seven.id],
        createdBy: setup.captain,
        venueId: setup.pitches.id,
        sport: "football",
        playedAt: day(4),
        sideSize: 6,
      });
      await database
        .update(challenges)
        .set({
          status: "confirmed",
          confirmedProposalId: accepted!.id,
          gameId,
          confirmedAt: now,
        })
        .where(eq(challenges.id, posted.challengeId));

      const whileOpen = await listMyChallengeRequests(db, {
        userId: setup.captain,
        now,
      });
      expect(
        whileOpen.requests.map((request) => [
          request.id,
          request.state,
          request.challenge?.state ?? null,
        ]),
      ).toEqual([
        [waiting.id, "requested", null],
        [lapsing.id, "posted", "open"],
        [taken.id, "posted", "confirmed"],
      ]);
      expect(whileOpen.requests[2]?.challenge).toMatchObject({
        gameId,
        opponent: { id: setup.seven.id, displayName: "Sunday Seven" },
      });

      const afterBothClocks = await listMyChallengeRequests(db, {
        userId: setup.captain,
        now: new Date(day(3).getTime() - HOUR),
      });
      expect(afterBothClocks.requests).toHaveLength(3);
      expect(
        afterBothClocks.requests.map((request) => [
          request.id,
          request.state,
          request.challenge?.state ?? null,
        ]),
      ).toEqual(
        expect.arrayContaining([
          [waiting.id, "expired", null],
          [lapsing.id, "posted", "expired"],
          [taken.id, "posted", "confirmed"],
        ]),
      );
      const stored = await database.query.challengeRequests.findFirst({
        where: eq(challengeRequests.id, waiting.id),
      });
      expect(stored?.status).toBe("requested");
    });
  });

  it("reads a suggestion nobody answered in time the same before and after its job stamps it", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      await suggestRequestTerms(db, {
        requestId: id,
        startsAt: otherKickoff,
        venueId: setup.arena.id,
        operatorUserId: setup.operator.id,
        now,
      });
      const ranOut = new Date(otherKickoff.getTime() - HOUR);
      const read = async () =>
        (
          await listMyChallengeRequests(db, {
            userId: setup.captain,
            now: new Date(ranOut.getTime() + MINUTE),
          })
        ).requests;
      const closed = {
        id,
        state: "expired",
        terms: { venue: { id: setup.pitches.id }, startsAt: kickoff },
        suggestion: { venue: { id: setup.arena.id }, accepted: false },
      };

      expect(await read()).toMatchObject([closed]);

      await database
        .update(challengeRequests)
        .set({ status: "expired", expiredAt: ranOut, updatedAt: ranOut })
        .where(eq(challengeRequests.id, id));
      expect(await read()).toMatchObject([closed]);
    });
  });

  it("keeps to thirty, the live ones first", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      await database.insert(challengeRequests).values(
        Array.from({ length: MY_REQUESTS_LIMIT + 5 }, (_, index) => ({
          teamId: setup.gooz.id,
          sport: "football" as const,
          status: "withdrawn" as const,
          requestedBy: setup.captain,
          sideSize: 6,
          venueId: setup.pitches.id,
          startsAt: kickoff,
          durationMinutes: 60,
          withdrawnAt: new Date(now.getTime() - index * MINUTE),
          createdAt: day(-2),
          updatedAt: new Date(now.getTime() - index * MINUTE),
        })),
      );
      const live = await ask(db, setup);

      const { requests } = await listMyChallengeRequests(db, {
        userId: setup.captain,
        now,
      });

      expect(requests).toHaveLength(MY_REQUESTS_LIMIT);
      expect(requests[0]?.id).toBe(live.id);
      expect(requests[1]?.updatedAt).toEqual(now);
      expect(requests.at(-1)?.updatedAt).toEqual(
        new Date(now.getTime() - (MY_REQUESTS_LIMIT - 2) * MINUTE),
      );
    });
  });
});
