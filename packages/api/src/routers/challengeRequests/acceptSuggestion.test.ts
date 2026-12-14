import { describe, expect, it } from "vitest";

import { challengeRequestTerms } from "@repo/domain/challenge-request";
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

import { acceptRequestSuggestion } from "./acceptSuggestion";
import { suggestRequestTerms } from "./suggest";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.acceptSuggestion", () => {
  const jobs = recordJobs();

  it("makes the suggestion the terms that stand, moves the expiry Job and tells every Operator", async () => {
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
      jobs.clear();

      expect(
        await acceptRequestSuggestion(db, {
          requestId: id,
          userId: setup.captain,
          now: later,
        }),
      ).toEqual({ id });

      const row = await requestRow(database, id);
      expect(row).toMatchObject({
        status: "booking",
        suggestionAcceptedAt: later,
        updatedAt: later,
        handledBy: setup.operator.id,
      });
      expect(challengeRequestTerms(row)).toEqual({
        venueId: setup.arena.id,
        startsAt: otherKickoff,
        suggested: true,
      });
      expect(jobs.added).toEqual([
        expect.objectContaining({
          name: "challenge-request.expire",
          key: challengeRequestExpireJobKey(id),
          mode: "replace",
          runAt: new Date(otherKickoff.getTime() - HOUR),
        }),
        expect.objectContaining({ name: "notification.email" }),
        expect.objectContaining({ name: "notification.email" }),
      ]);
      const told = await requestNotices(
        database,
        id,
        "challenge_request_suggestion_accepted",
      );
      expect(told.map((row) => row.recipientUserId).sort()).toEqual(
        [setup.operator.id, setup.otherOperator.id].sort(),
      );
      for (const notice of told) {
        expect(notice).toMatchObject({
          audience: "admin",
          actorUserId: setup.captain,
          teamId: setup.gooz.id,
          challengeRequestId: id,
        });
      }
    });
  });

  it("takes the suggestion the Team saw, never one put in its place since", async () => {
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
      const accept = (seen: { startsAt: Date; venueId: string }) =>
        acceptRequestSuggestion(db, {
          requestId: id,
          userId: setup.captain,
          seen,
          now: later,
        });

      for (const stale of [
        first,
        { ...replacement, venueId: setup.pitches.id },
      ]) {
        expect(await refusal(accept(stale))).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.movedOn,
        });
      }
      expect(await requestRow(database, id)).toMatchObject({
        status: "suggested",
        suggestionAcceptedAt: null,
      });
      expect(jobs.added).toEqual([]);

      expect(await accept(replacement)).toEqual({ id });
      expect(challengeRequestTerms(await requestRow(database, id))).toEqual({
        ...replacement,
        suggested: true,
      });
    });
  });

  it("refuses whoever does not act for the Team, and a request with no suggestion waiting", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const accept = (requestId: string, userId: string, at = now) =>
        refusal(acceptRequestSuggestion(db, { requestId, userId, now: at }));
      const badRequest = (message: string) => ({
        code: "BAD_REQUEST",
        message,
      });

      expect(await accept(crypto.randomUUID(), setup.captain)).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      for (const userId of [setup.goozIds[1]!, setup.sevenCaptain]) {
        expect(await accept(state.suggested.id, userId)).toEqual({
          code: "FORBIDDEN",
          message: en.challenge.errors.notActing,
        });
      }

      for (const waiting of [state.requested, state.booking]) {
        expect(await accept(waiting.id, waiting.userId)).toEqual(
          badRequest(en.challengeRequest.errors.noSuggestion),
        );
      }
      expect(await accept(state.posted.id, state.posted.userId)).toEqual(
        badRequest(en.challengeRequest.errors.movedOn),
      );
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await accept(closed.id, closed.userId)).toEqual(
          badRequest(en.challengeRequest.errors.closed),
        );
      }
      const pastTheSuggestedDeadline = new Date(otherKickoff.getTime() - HOUR);
      expect(
        await accept(
          state.suggested.id,
          state.suggested.userId,
          pastTheSuggestedDeadline,
        ),
      ).toEqual(badRequest(en.challengeRequest.errors.closed));

      expect(await requestRow(database, state.suggested.id)).toMatchObject({
        status: "suggested",
        suggestionAcceptedAt: null,
      });
      expect(jobs.added).toEqual([]);
    });
  });
});
