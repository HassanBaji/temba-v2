import { describe, expect, it } from "vitest";

import {
  HOUR,
  ask,
  now,
  otherKickoff,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { acceptChallenge } from "#src/routers/challenges/accept";
import { challengeById } from "#src/routers/challenges/byId";
import { listOpen } from "#src/routers/challenges/listOpen";
import { gameById } from "#src/routers/games/byId";
import { maidanHub } from "#src/routers/maidan/hub";

import { acceptRequestSuggestion } from "./acceptSuggestion";
import { listChallengeRequestsForOperator } from "./listForOperator";
import { listMyChallengeRequests } from "./listMine";
import { postChallengeRequest } from "./post";
import { suggestRequestTerms } from "./suggest";

describe("a Challenge request, from the ask to the Game", () => {
  recordJobs();

  it("passes through every door: asked, another time suggested and taken, posted, and accepted by another Team", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const at = (hours: number) => new Date(now.getTime() + hours * HOUR);
      const hub = (userId: string, when: Date, isOperator = false) =>
        maidanHub(db, { userId, sport: "football", isOperator, now: when });
      const mine = async (when: Date) =>
        (
          await listMyChallengeRequests(db, {
            userId: setup.captain,
            now: when,
          })
        ).requests;
      const board = async (when: Date) =>
        (
          await listOpen(db, {
            userId: setup.sevenCaptain,
            filters: { sport: "football" },
            now: when,
          })
        ).challenges;

      const { id } = await ask(db, setup);
      expect((await hub(setup.captain, now)).requests).toEqual({
        live: 1,
        needsAnswer: 0,
        suggestion: null,
      });
      expect((await hub(setup.operator.id, now, true)).operator).toEqual({
        waiting: 1,
      });
      expect(
        (await listChallengeRequestsForOperator(db, { now })).requests.map(
          (request) => [request.id, request.state],
        ),
      ).toEqual([[id, "requested"]]);

      const suggestion = { startsAt: otherKickoff, venueId: setup.arena.id };
      await suggestRequestTerms(db, {
        requestId: id,
        ...suggestion,
        operatorUserId: setup.operator.id,
        now: at(1),
      });
      expect((await hub(setup.captain, at(1))).requests).toEqual({
        live: 1,
        needsAnswer: 1,
        suggestion: {
          requestId: id,
          startsAt: otherKickoff,
          venueName: "Arad Arena",
          teamName: "Gooz FC",
        },
      });

      await acceptRequestSuggestion(db, {
        requestId: id,
        userId: setup.captain,
        seen: suggestion,
        now: at(2),
      });
      expect((await mine(at(2)))[0]).toMatchObject({
        id,
        state: "booking",
        suggestion: { accepted: true },
        terms: { venue: { id: setup.arena.id }, startsAt: otherKickoff },
        challenge: null,
      });
      expect(await board(at(2))).toEqual([]);

      const { challengeId } = await postChallengeRequest(db, {
        requestId: id,
        seen: suggestion,
        courtId: setup.arenaCourt.id,
        pricePerPlayerFils: 1500,
        operatorUserId: setup.otherOperator.id,
        now: at(3),
      });
      expect((await hub(setup.operator.id, at(3), true)).operator).toEqual({
        waiting: 0,
      });
      expect((await mine(at(3)))[0]).toMatchObject({
        id,
        state: "posted",
        challenge: { id: challengeId, state: "open", gameId: null },
      });
      const [posted, ...others] = await board(at(3));
      expect(others).toEqual([]);
      expect(posted).toMatchObject({
        id: challengeId,
        posted: {
          venue: { id: setup.arena.id },
          court: { id: setup.arenaCourt.id },
          startsAt: otherKickoff,
          pricePerPlayerFils: 1500,
        },
        viewer: {
          eligibleTeams: [{ id: setup.seven.id }],
          ineligibleReason: null,
        },
      });
      expect((await hub(setup.sevenCaptain, at(3))).play.versusOpen).toBe(1);
      const askerHub = await hub(setup.captain, at(3));
      expect(askerHub.play.versusOpen).toBe(0);
      expect(askerHub.requests).toMatchObject({ live: 1, needsAnswer: 0 });

      const { gameId } = await acceptChallenge(db, {
        challengeId,
        teamId: setup.seven.id,
        userId: setup.sevenCaptain,
        now: at(4),
      });
      expect(await board(at(4))).toEqual([]);
      expect((await mine(at(4)))[0]).toMatchObject({
        id,
        state: "posted",
        challenge: {
          id: challengeId,
          state: "confirmed",
          gameId,
          opponent: { id: setup.seven.id, displayName: "Sunday Seven" },
        },
      });
      expect((await hub(setup.captain, at(4))).requests).toMatchObject({
        live: 0,
        needsAnswer: 0,
      });
      expect(
        (
          await challengeById(db, {
            challengeId,
            userId: setup.captain,
            now: at(4),
          })
        ).game,
      ).toMatchObject({
        id: gameId,
        startsAt: otherKickoff,
        venue: { name: "Arad Arena" },
        proposedBy: { teamId: setup.seven.id, isViewer: false },
        posted: { requestedBy: { isViewer: true } },
      });
      expect(
        (await gameById(db, { gameId, userId: setup.sevenCaptain })).challenge,
      ).toMatchObject({
        id: challengeId,
        posted: true,
        postedByTeamId: setup.gooz.id,
        proposedBy: { teamId: setup.seven.id },
      });
    });
  });
});
