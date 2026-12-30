import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { user } from "@repo/db/schema";
import { messagesFor } from "@repo/i18n/messages";

import {
  HOUR,
  ask,
  kickoff,
  now,
  requestInEveryState,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import {
  makeTeam,
  makeUsers,
  makeVenue,
  refusal,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";

import { agreeToChallengeRequest } from "./agree";
import { createChallengeRequest } from "./create";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.agree", () => {
  const jobs = recordJobs();

  it("moves a new request to booking, tells the Team and leaves its expiry Job alone", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      jobs.clear();

      expect(
        await agreeToChallengeRequest(db, {
          requestId: id,
          operatorUserId: setup.operator.id,
          now: later,
        }),
      ).toEqual({ id });

      expect(await requestRow(database, id)).toMatchObject({
        status: "booking",
        agreedAt: later,
        handledBy: setup.operator.id,
        updatedAt: later,
        venueId: setup.pitches.id,
        startsAt: kickoff,
        suggestedStartsAt: null,
      });
      const told = await requestNotices(
        database,
        id,
        "challenge_request_agreed",
      );
      expect(told).toHaveLength(1);
      expect(told[0]).toMatchObject({
        recipientUserId: setup.captain,
        audience: "player",
        teamId: setup.gooz.id,
        challengeRequestId: id,
      });
      expect(jobs.added.map((job) => job.name)).toEqual(["notification.email"]);
      expect(jobs.removed).toEqual([]);
    });
  });

  it("tells everyone who acts for the Team except the Operator who agreed", async () => {
    await withDb(async ({ database, db }) => {
      const [ali, omar] = await makeUsers(database, "Player", 2);
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      await database
        .update(user)
        .set({ isOperator: true })
        .where(eq(user.id, omar!));
      const { id } = await createChallengeRequest(db, {
        teamId: seef.id,
        venueId: central.id,
        startsAt: kickoff,
        userId: ali!,
        now,
      });

      await agreeToChallengeRequest(db, {
        requestId: id,
        operatorUserId: omar!,
        now,
      });

      const told = await requestNotices(
        database,
        id,
        "challenge_request_agreed",
      );
      expect(told.map((row) => row.recipientUserId)).toEqual([ali]);
    });
  });

  it("refuses a request that is not new", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const agree = (requestId: string) =>
        refusal(
          agreeToChallengeRequest(db, {
            requestId,
            operatorUserId: setup.otherOperator.id,
            now,
          }),
        );

      expect(await agree(crypto.randomUUID())).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      for (const moved of [state.suggested, state.booking, state.posted]) {
        expect(await agree(moved.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.movedOn,
        });
      }
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await agree(closed.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.closed,
        });
      }

      expect(await requestRow(database, state.booking.id)).toMatchObject({
        status: "booking",
        handledBy: setup.operator.id,
      });
      expect(jobs.added).toEqual([]);
    });
  });
});
