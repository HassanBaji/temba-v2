import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { challengeRequests, notifications } from "@repo/db/schema";

import {
  addOpenChallenge,
  addPostedChallenge,
  makeTeam,
  makeUsers,
  makeVenue,
  withDb,
} from "#src/challenges/challenges.test-support";
import { loadNotificationItems } from "#src/notifications/load-notification-items";

const SECOND = 1000;
const postedAt = new Date("2026-11-08T10:00:00Z");
const kickoff = new Date("2026-11-13T18:00:00Z");

describe("loadNotificationItems for Challenges and Challenge requests", () => {
  it("says whether Temba posted the Challenge, and carries the Challenge request", async () => {
    await withDb(async ({ database, db }) => {
      const userIds = await makeUsers(database, "Gooz", 7);
      const captain = userIds[0]!;
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds,
      });
      const venue = await makeVenue(database, {
        name: "Arad Fort Pitch",
        city: "Arad",
        sport: "football",
      });
      const open = await addOpenChallenge(database, {
        teamId: gooz.id,
        postedBy: captain,
        sport: "football",
        postedAt,
        sideSize: 7,
      });
      const posted = await addPostedChallenge(database, {
        teamId: gooz.id,
        postedBy: captain,
        sport: "football",
        venueId: venue.id,
        startsAt: kickoff,
        postedAt,
        sideSize: 7,
      });
      const [request] = await database
        .insert(challengeRequests)
        .values({
          teamId: gooz.id,
          sport: "football",
          status: "posted",
          requestedBy: captain,
          sideSize: 7,
          venueId: venue.id,
          startsAt: kickoff,
          durationMinutes: 60,
          postedAt,
          challengeId: posted.id,
        })
        .returning({ id: challengeRequests.id });
      const requestId = request!.id;
      const told = { recipientUserId: captain, teamId: gooz.id };
      await database.insert(notifications).values([
        {
          ...told,
          type: "challenge_expired",
          audience: "player",
          challengeId: open.id,
          createdAt: new Date(postedAt.getTime() + SECOND),
        },
        {
          ...told,
          type: "challenge_request_received",
          audience: "admin",
          challengeRequestId: requestId,
          createdAt: new Date(postedAt.getTime() + 2 * SECOND),
        },
        {
          ...told,
          type: "challenge_request_posted",
          audience: "player",
          challengeId: posted.id,
          challengeRequestId: requestId,
          createdAt: new Date(postedAt.getTime() + 3 * SECOND),
        },
      ]);

      const loaded = await loadNotificationItems(db, {
        where: eq(notifications.recipientUserId, captain),
        limit: 10,
      });

      expect(
        loaded.map(({ item }) => ({
          type: item.type,
          team: item.team?.name,
          challenge: item.challenge,
          challengeRequest: item.challengeRequest,
        })),
      ).toEqual([
        {
          type: "challenge_request_posted",
          team: "Gooz FC",
          challenge: { id: posted.id, posted: true },
          challengeRequest: { id: requestId },
        },
        {
          type: "challenge_request_received",
          team: "Gooz FC",
          challenge: null,
          challengeRequest: { id: requestId },
        },
        {
          type: "challenge_expired",
          team: "Gooz FC",
          challenge: { id: open.id, posted: false },
          challengeRequest: null,
        },
      ]);
    });
  });
});
