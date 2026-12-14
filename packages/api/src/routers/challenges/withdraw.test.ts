import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { challengeRequests, notifications } from "@repo/db/schema";

import {
  addPendingProposal,
  addPostedChallenge,
  challengeRow,
  makeTeam,
  makeUsers,
  makeVenue,
  padelMatchup,
  withDb,
  type Fixture,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeExpireJobKey } from "#src/jobs/specs";
import { insertOperator } from "#src/ratings/group-rated-match.test-support";

import { postChallenge } from "./post";
import { withdrawChallenge } from "./withdraw";

const now = new Date("2026-11-08T10:00:00Z");
const startsAt = new Date("2026-11-12T16:00:00Z");

function withdrawnNotices(database: Fixture["database"]) {
  return database.query.notifications.findMany({
    where: eq(notifications.type, "challenge_request_withdrawn"),
  });
}

describe("challenges.withdraw", () => {
  const jobs = recordJobs();

  it("lets the Captain withdraw, passes pending Proposals over, and refuses twice and to others", async () => {
    await withDb(async ({ database, db }) => {
      const roster = await makeUsers(database, "Gooz", 6);
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds: roster,
      });
      const { id } = await postChallenge(db, {
        teamId: gooz.id,
        sideSize: 5,
        userId: roster[0]!,
        now,
      });
      const other = await makeUsers(database, "Riffa", 5);
      const riffa = await makeTeam(database, {
        name: "Riffa FC",
        sport: "football",
        userIds: other,
      });
      const venue = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const proposal = await addPendingProposal(database, {
        challengeId: id,
        teamId: riffa.id,
        proposedBy: other[0]!,
        venueId: venue.id,
        expiresAt: new Date(now.getTime() + 48 * 60 * 60 * 1000),
      });

      await expect(
        withdrawChallenge(db, { challengeId: id, userId: roster[1]!, now }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await withdrawChallenge(db, { challengeId: id, userId: roster[0]!, now });
      expect(await challengeRow(database, id)).toMatchObject({
        status: "withdrawn",
        withdrawnAt: now,
      });
      const passed = await database.query.challengeProposals.findFirst({
        where: (table, { eq }) => eq(table.id, proposal.id),
      });
      expect(passed?.status).toBe("passed_over");

      await expect(
        withdrawChallenge(db, { challengeId: id, userId: roster[0]!, now }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "This challenge is no longer open",
      });
    });
  });

  it("tells every Operator when a posted Challenge is withdrawn, so the field can be released", async () => {
    await withDb(async ({ database, db }) => {
      const match = await padelMatchup(database, now);
      const [first, second] = await Promise.all([
        insertOperator(database, "operator-one"),
        insertOperator(database, "operator-two"),
      ]);
      const posted = await addPostedChallenge(database, {
        teamId: match.seef.id,
        postedBy: match.poster.ali,
        sport: "padel",
        venueId: match.venue.id,
        startsAt,
        postedAt: now,
      });
      const [request] = await database
        .insert(challengeRequests)
        .values({
          teamId: match.seef.id,
          sport: "padel",
          status: "posted",
          requestedBy: match.poster.ali,
          venueId: match.venue.id,
          startsAt,
          durationMinutes: 90,
          handledBy: first.id,
          postedAt: now,
          challengeId: posted.id,
        })
        .returning({ id: challengeRequests.id });
      jobs.clear();

      await withdrawChallenge(db, {
        challengeId: posted.id,
        userId: match.poster.omar,
        now,
      });

      expect(await challengeRow(database, posted.id)).toMatchObject({
        status: "withdrawn",
        withdrawnAt: now,
      });
      expect(jobs.removed).toEqual([challengeExpireJobKey(posted.id)]);
      const notices = await withdrawnNotices(database);
      expect(notices.map((row) => row.recipientUserId).sort()).toEqual(
        [first.id, second.id].sort(),
      );
      for (const notice of notices) {
        expect(notice).toMatchObject({
          audience: "admin",
          actorUserId: match.poster.omar,
          teamId: match.seef.id,
          challengeRequestId: request!.id,
        });
      }
      expect(
        await database.query.challengeRequests.findFirst({
          where: eq(challengeRequests.id, request!.id),
        }),
      ).toMatchObject({ status: "posted", challengeId: posted.id });
    });
  });

  it("tells no Operator about a Challenge a Team posted itself", async () => {
    await withDb(async ({ database, db }) => {
      const match = await padelMatchup(database, now);
      await insertOperator(database, "operator-one");

      await withdrawChallenge(db, {
        challengeId: match.challenge.id,
        userId: match.poster.ali,
        now,
      });

      expect(await challengeRow(database, match.challenge.id)).toMatchObject({
        status: "withdrawn",
      });
      expect(await database.query.notifications.findMany()).toHaveLength(0);
    });
  });
});
