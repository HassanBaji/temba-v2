import { describe, expect, it } from "vitest";

import { type Db } from "@repo/db";

import {
  DAY,
  HOUR,
  ask,
  kickoff,
  now,
  otherKickoff,
  requestInEveryState,
  requestNotices,
  requestRow,
  requestSetup,
} from "#src/challenge-requests/challenge-requests.test-support";
import { withDb, type Fixture } from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";
import { agreeToChallengeRequest } from "#src/routers/challengeRequests/agree";
import { suggestRequestTerms } from "#src/routers/challengeRequests/suggest";

import { handle, jobName, payloadSchema } from "./challenge-request.expire";

const deadline = new Date(kickoff.getTime() - HOUR);

function asDb(fixture: Fixture): Db {
  return fixture.db as unknown as Db;
}

describe("challenge-request.expire", () => {
  const jobs = recordJobs();

  it("is named for Challenge requests and takes a request id", () => {
    expect(jobName).toBe("challenge-request.expire");
    expect(payloadSchema.safeParse({ requestId: "nope" }).success).toBe(false);
    expect(
      payloadSchema.safeParse({ requestId: crypto.randomUUID() }).success,
    ).toBe(true);
  });

  it("stamps a request nobody posted expired at its deadline and tells whoever acts for the Team once", async () => {
    await withDb(async (fixture) => {
      const setup = await requestSetup(fixture.database);
      const unanswered = await ask(fixture.db, setup);
      const booked = await ask(fixture.db, setup);
      await agreeToChallengeRequest(fixture.db, {
        requestId: booked.id,
        operatorUserId: setup.operator.id,
        now,
      });
      jobs.clear();

      for (const { id } of [unanswered, booked]) {
        await handle(asDb(fixture), { requestId: id }, undefined, deadline);

        expect(await requestRow(fixture.database, id)).toMatchObject({
          status: "expired",
          expiredAt: deadline,
          updatedAt: deadline,
        });
        const told = await requestNotices(
          fixture.database,
          id,
          "challenge_request_expired",
        );
        expect(told).toHaveLength(1);
        expect(told[0]).toMatchObject({
          recipientUserId: setup.captain,
          audience: "player",
          teamId: setup.gooz.id,
          challengeRequestId: id,
        });
      }
      expect(jobs.added.map((job) => job.name)).toEqual([
        "notification.email",
        "notification.email",
      ]);
      jobs.clear();

      await handle(
        asDb(fixture),
        { requestId: unanswered.id },
        undefined,
        new Date(deadline.getTime() + DAY),
      );
      expect(
        await requestNotices(
          fixture.database,
          unanswered.id,
          "challenge_request_expired",
        ),
      ).toHaveLength(1);
      expect(
        (await requestRow(fixture.database, unanswered.id)).expiredAt,
      ).toEqual(deadline);
      expect(jobs.added).toEqual([]);
    });
  });

  it("comes back at the new deadline when a suggestion moved it, and stamps nothing", async () => {
    await withDb(async (fixture) => {
      const setup = await requestSetup(fixture.database);
      const { id } = await ask(fixture.db, setup);
      await suggestRequestTerms(fixture.db, {
        requestId: id,
        startsAt: otherKickoff,
        operatorUserId: setup.operator.id,
        now,
      });
      jobs.clear();

      await handle(asDb(fixture), { requestId: id }, undefined, deadline);

      expect((await requestRow(fixture.database, id)).status).toBe("suggested");
      expect(
        await requestNotices(fixture.database, id, "challenge_request_expired"),
      ).toEqual([]);
      expect(jobs.added).toEqual([
        expect.objectContaining({
          name: "challenge-request.expire",
          key: challengeRequestExpireJobKey(id),
          payload: { requestId: id },
          mode: "replace",
          runAt: new Date(otherKickoff.getTime() - HOUR),
        }),
      ]);

      jobs.clear();
      await handle(
        asDb(fixture),
        { requestId: id },
        undefined,
        new Date(otherKickoff.getTime() - HOUR),
      );
      expect(await requestRow(fixture.database, id)).toMatchObject({
        status: "expired",
        suggestedStartsAt: otherKickoff,
      });
    });
  });

  it("leaves a posted, declined or withdrawn request and an unknown one alone", async () => {
    await withDb(async (fixture) => {
      const setup = await requestSetup(fixture.database);
      const state = await requestInEveryState(fixture.db, setup);
      jobs.clear();
      const longAfter = new Date(otherKickoff.getTime() + DAY);

      for (const settled of ["posted", "declined", "withdrawn"] as const) {
        await handle(
          asDb(fixture),
          { requestId: state[settled].id },
          undefined,
          longAfter,
        );
        expect(
          await requestRow(fixture.database, state[settled].id),
        ).toMatchObject({ status: settled, expiredAt: null });
        expect(
          await requestNotices(
            fixture.database,
            state[settled].id,
            "challenge_request_expired",
          ),
        ).toEqual([]);
      }
      await expect(
        handle(
          asDb(fixture),
          { requestId: crypto.randomUUID() },
          undefined,
          longAfter,
        ),
      ).resolves.toBeUndefined();
      expect(jobs.added).toEqual([]);
    });
  });
});
