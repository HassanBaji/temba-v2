import { describe, expect, it } from "vitest";

import { messagesFor } from "@repo/i18n/messages";

import {
  HOUR,
  now,
  requestInEveryState,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { refusal, withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";

import { withdrawChallengeRequest } from "./withdraw";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.withdraw", () => {
  const jobs = recordJobs();

  it("closes a request nobody answered quietly and drops its expiry Job", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { requested } = await requestInEveryState(db, setup);
      jobs.clear();

      expect(
        await withdrawChallengeRequest(db, {
          requestId: requested.id,
          userId: requested.userId,
          now: later,
        }),
      ).toEqual({ id: requested.id });

      expect(await requestRow(database, requested.id)).toMatchObject({
        status: "withdrawn",
        withdrawnAt: later,
        updatedAt: later,
      });
      expect(jobs.removed).toEqual([
        challengeRequestExpireJobKey(requested.id),
      ]);
      expect(jobs.added).toEqual([]);
      expect(
        await requestNotices(
          database,
          requested.id,
          "challenge_request_withdrawn",
        ),
      ).toEqual([]);
    });
  });

  it("tells every Operator once one of them had picked the request up", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { booking, suggested } = await requestInEveryState(db, setup);

      for (const request of [booking, suggested]) {
        await withdrawChallengeRequest(db, {
          requestId: request.id,
          userId: request.userId,
          now: later,
        });

        expect((await requestRow(database, request.id)).status).toBe(
          "withdrawn",
        );
        const told = await requestNotices(
          database,
          request.id,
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
            challengeRequestId: request.id,
          });
        }
      }
    });
  });

  it("refuses whoever does not act for the Team, and a request no longer with Temba", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const withdraw = (requestId: string, userId: string) =>
        refusal(withdrawChallengeRequest(db, { requestId, userId, now }));
      const notActing = {
        code: "FORBIDDEN",
        message: en.challenge.errors.notActing,
      };

      expect(await withdraw(crypto.randomUUID(), setup.captain)).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      expect(await withdraw(state.requested.id, setup.goozIds[1]!)).toEqual(
        notActing,
      );
      expect(await withdraw(state.requested.id, setup.sevenCaptain)).toEqual(
        notActing,
      );
      expect(await withdraw(state.requested.id, setup.operator.id)).toEqual(
        notActing,
      );

      expect(await withdraw(state.posted.id, state.posted.userId)).toEqual({
        code: "BAD_REQUEST",
        message: en.challengeRequest.errors.movedOn,
      });
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await withdraw(closed.id, closed.userId)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.closed,
        });
      }

      expect((await requestRow(database, state.requested.id)).status).toBe(
        "requested",
      );
      expect((await requestRow(database, state.expired.id)).status).toBe(
        "requested",
      );
      expect(jobs.removed).toEqual([]);
    });
  });
});
