import { describe, expect, it } from "vitest";

import { CHALLENGE_REQUEST_DECLINE_REASON_MAX } from "@repo/domain/challenge-request";
import { messagesFor } from "@repo/i18n/messages";

import {
  HOUR,
  ask,
  now,
  requestInEveryState,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { refusal, withDb } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";

import { declineChallengeRequest } from "./decline";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.decline", () => {
  const jobs = recordJobs();

  it("closes a new request with the reason, drops its expiry Job and tells the Team", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      jobs.clear();

      expect(
        await declineChallengeRequest(db, {
          requestId: id,
          reason: "  The field is closed that week.  ",
          operatorUserId: setup.operator.id,
          now: later,
        }),
      ).toEqual({ id });

      expect(await requestRow(database, id)).toMatchObject({
        status: "declined",
        declinedAt: later,
        declineReason: "The field is closed that week.",
        handledBy: setup.operator.id,
        updatedAt: later,
      });
      expect(jobs.removed).toEqual([challengeRequestExpireJobKey(id)]);
      expect(jobs.added.map((job) => job.name)).toEqual(["notification.email"]);
      const told = await requestNotices(
        database,
        id,
        "challenge_request_declined",
      );
      expect(told).toHaveLength(1);
      expect(told[0]).toMatchObject({
        recipientUserId: setup.captain,
        audience: "player",
        teamId: setup.gooz.id,
        challengeRequestId: id,
      });
    });
  });

  it("declines a request that is booking or waiting on the Team, with no reason when none is given", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { booking, suggested, requested } = await requestInEveryState(
        db,
        setup,
      );

      await declineChallengeRequest(db, {
        requestId: booking.id,
        operatorUserId: setup.operator.id,
        now,
      });
      await declineChallengeRequest(db, {
        requestId: suggested.id,
        reason: "   ",
        operatorUserId: setup.operator.id,
        now,
      });
      await declineChallengeRequest(db, {
        requestId: requested.id,
        reason: "x".repeat(CHALLENGE_REQUEST_DECLINE_REASON_MAX),
        operatorUserId: setup.operator.id,
        now,
      });

      expect(await requestRow(database, booking.id)).toMatchObject({
        status: "declined",
        declineReason: null,
      });
      expect(await requestRow(database, suggested.id)).toMatchObject({
        status: "declined",
        declineReason: null,
      });
      expect((await requestRow(database, requested.id)).declineReason).toBe(
        "x".repeat(CHALLENGE_REQUEST_DECLINE_REASON_MAX),
      );
    });
  });

  it("refuses a reason over 280 characters, and a request posted, closed or past its deadline", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const decline = (requestId: string, reason?: string) =>
        refusal(
          declineChallengeRequest(db, {
            requestId,
            reason,
            operatorUserId: setup.operator.id,
            now,
          }),
        );

      expect(
        await decline(
          state.requested.id,
          "x".repeat(CHALLENGE_REQUEST_DECLINE_REASON_MAX + 1),
        ),
      ).toEqual({
        code: "BAD_REQUEST",
        message: en.challengeRequest.errors.reasonTooLong(280),
      });
      expect(await decline(crypto.randomUUID())).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      expect(await decline(state.posted.id)).toEqual({
        code: "BAD_REQUEST",
        message: en.challengeRequest.errors.movedOn,
      });
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await decline(closed.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.closed,
        });
      }

      expect((await requestRow(database, state.requested.id)).status).toBe(
        "requested",
      );
      expect((await requestRow(database, state.posted.id)).status).toBe(
        "posted",
      );
      expect(jobs.removed).toEqual([]);
      expect(jobs.added).toEqual([]);
    });
  });
});
