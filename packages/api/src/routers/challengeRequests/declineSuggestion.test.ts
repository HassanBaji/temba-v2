import { describe, expect, it } from "vitest";

import { messagesFor } from "@repo/i18n/messages";

import {
  DAY,
  HOUR,
  ask,
  now,
  otherKickoff,
  requestInEveryState,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { refusal, withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";

import { declineRequestSuggestion } from "./declineSuggestion";
import { suggestRequestTerms } from "./suggest";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.declineSuggestion", () => {
  const jobs = recordJobs();

  it("withdraws the request, drops its expiry Job and tells every Operator", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { suggested } = await requestInEveryState(db, setup);
      jobs.clear();

      expect(
        await declineRequestSuggestion(db, {
          requestId: suggested.id,
          userId: suggested.userId,
          now: later,
        }),
      ).toEqual({ id: suggested.id });

      expect(await requestRow(database, suggested.id)).toMatchObject({
        status: "withdrawn",
        withdrawnAt: later,
        updatedAt: later,
        suggestedStartsAt: otherKickoff,
        suggestionAcceptedAt: null,
      });
      expect(jobs.removed).toEqual([
        challengeRequestExpireJobKey(suggested.id),
      ]);
      const told = await requestNotices(
        database,
        suggested.id,
        "challenge_request_withdrawn",
      );
      expect(told.map((row) => row.recipientUserId).sort()).toEqual(
        [setup.operator.id, setup.otherOperator.id].sort(),
      );
      for (const row of told) {
        expect(row).toMatchObject({
          audience: "admin",
          actorUserId: setup.captain,
          teamId: setup.gooz.id,
          challengeRequestId: suggested.id,
        });
      }
    });
  });

  it("turns down the suggestion the Team saw, never one put in its place since", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      const first = { startsAt: otherKickoff, venueId: setup.arena.id };
      const replacement = {
        startsAt: new Date(otherKickoff.getTime() + DAY),
        venueId: setup.arena.id,
      };
      for (const terms of [first, replacement]) {
        await suggestRequestTerms(db, {
          requestId: id,
          ...terms,
          operatorUserId: setup.operator.id,
          now,
        });
      }
      jobs.clear();
      const decline = (seen: { startsAt: Date; venueId: string }) =>
        declineRequestSuggestion(db, {
          requestId: id,
          userId: setup.captain,
          seen,
          now: later,
        });

      expect(await refusal(decline(first))).toEqual({
        code: "BAD_REQUEST",
        message: en.challengeRequest.errors.movedOn,
      });
      expect((await requestRow(database, id)).status).toBe("suggested");
      expect(jobs.removed).toEqual([]);

      expect(await decline(replacement)).toEqual({ id });
      expect((await requestRow(database, id)).status).toBe("withdrawn");
    });
  });

  it("refuses whoever does not act for the Team, and a request with no suggestion waiting", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const decline = (requestId: string, userId: string, at = now) =>
        refusal(declineRequestSuggestion(db, { requestId, userId, now: at }));
      const badRequest = (message: string) => ({
        code: "BAD_REQUEST",
        message,
      });

      expect(await decline(crypto.randomUUID(), setup.captain)).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      for (const userId of [setup.goozIds[1]!, setup.sevenCaptain]) {
        expect(await decline(state.suggested.id, userId)).toEqual({
          code: "FORBIDDEN",
          message: en.challenge.errors.notActing,
        });
      }

      for (const waiting of [state.requested, state.booking]) {
        expect(await decline(waiting.id, waiting.userId)).toEqual(
          badRequest(en.challengeRequest.errors.noSuggestion),
        );
      }
      expect(await decline(state.posted.id, state.posted.userId)).toEqual(
        badRequest(en.challengeRequest.errors.movedOn),
      );
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await decline(closed.id, closed.userId)).toEqual(
          badRequest(en.challengeRequest.errors.closed),
        );
      }
      const pastTheSuggestedDeadline = new Date(otherKickoff.getTime() - HOUR);
      expect(
        await decline(
          state.suggested.id,
          state.suggested.userId,
          pastTheSuggestedDeadline,
        ),
      ).toEqual(badRequest(en.challengeRequest.errors.closed));

      expect((await requestRow(database, state.suggested.id)).status).toBe(
        "suggested",
      );
      expect(jobs.removed).toEqual([]);
    });
  });
});
