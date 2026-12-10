import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  challengeRequests,
  challengeVenues,
  courts,
  notifications,
  teamMembers,
  venues,
} from "@repo/db/schema";
import { sideSizeLabel } from "@repo/domain/game-shape";
import { messagesFor } from "@repo/i18n/messages";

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
import {
  challengeRow,
  makeTeam,
  makeUsers,
  makeVenue,
  playTeams,
  refusal,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import {
  challengeExpireJobKey,
  challengeRequestExpireJobKey,
} from "#src/jobs/specs";

import { acceptRequestSuggestion } from "./acceptSuggestion";
import { agreeToChallengeRequest } from "./agree";
import { createChallengeRequest } from "./create";
import { postChallengeRequest } from "./post";
import { suggestRequestTerms } from "./suggest";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);

describe("challengeRequests.post", () => {
  const jobs = recordJobs();

  it("puts a new request on the board with its Venue, Court, start and price, in the name of who asked", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup, {
        levelMinTenths: 28,
        levelMaxTenths: 48,
        note: "Friendly, on time",
      });
      jobs.clear();

      const posted = await postChallengeRequest(db, {
        requestId: id,
        courtId: setup.pitchesCourt.id,
        pricePerPlayerFils: 1500,
        operatorUserId: setup.operator.id,
        now: later,
      });

      expect(posted.id).toBe(id);
      const closesAt = new Date(kickoff.getTime() - HOUR);
      expect(await challengeRow(database, posted.challengeId)).toMatchObject({
        teamId: setup.gooz.id,
        sport: "football",
        status: "open",
        postedBy: setup.captain,
        levelMinTenths: 28,
        levelMaxTenths: 48,
        days: [],
        timings: [],
        exactSlots: [],
        durationMinutes: 60,
        sideSize: 6,
        note: "Friendly, on time",
        nudgeTeamId: null,
        expiresAt: closesAt,
        venueId: setup.pitches.id,
        courtId: setup.pitchesCourt.id,
        startsAt: kickoff,
        pricePerPlayerFils: 1500,
        gameId: null,
        createdAt: later,
      });
      expect(
        await database.query.challengeVenues.findMany({
          where: eq(challengeVenues.challengeId, posted.challengeId),
        }),
      ).toMatchObject([{ venueId: setup.pitches.id, rank: 0 }]);
      expect(await requestRow(database, id)).toMatchObject({
        status: "posted",
        postedAt: later,
        handledBy: setup.operator.id,
        challengeId: posted.challengeId,
        updatedAt: later,
      });

      expect(jobs.added).toEqual([
        expect.objectContaining({
          name: "challenge.expire",
          key: challengeExpireJobKey(posted.challengeId),
          payload: { challengeId: posted.challengeId },
          mode: "replace",
          runAt: closesAt,
        }),
        expect.objectContaining({ name: "notification.email" }),
      ]);
      expect(jobs.removed).toEqual([challengeRequestExpireJobKey(id)]);
      const told = await requestNotices(
        database,
        id,
        "challenge_request_posted",
      );
      expect(told).toHaveLength(1);
      expect(told[0]).toMatchObject({
        recipientUserId: setup.captain,
        audience: "player",
        teamId: setup.gooz.id,
        challengeId: posted.challengeId,
        challengeRequestId: id,
      });
    });
  });

  it("posts a booked request on the terms the Team took, and sends a Rematch to the Team it named", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      await playTeams(database, {
        teamIds: [setup.gooz.id, setup.seven.id],
        createdBy: setup.captain,
        venueId: setup.pitches.id,
        sport: "football",
        playedAt: new Date(now.getTime() - 7 * DAY),
        sideSize: 6,
      });
      const { id } = await ask(db, setup, { nudgeTeamId: setup.seven.id });
      await suggestRequestTerms(db, {
        requestId: id,
        startsAt: otherKickoff,
        venueId: setup.arena.id,
        operatorUserId: setup.operator.id,
        now,
      });
      await acceptRequestSuggestion(db, {
        requestId: id,
        userId: setup.captain,
        now,
      });

      const posted = await postChallengeRequest(db, {
        requestId: id,
        operatorUserId: setup.otherOperator.id,
        now: later,
      });

      expect(await challengeRow(database, posted.challengeId)).toMatchObject({
        venueId: setup.arena.id,
        courtId: null,
        startsAt: otherKickoff,
        expiresAt: new Date(otherKickoff.getTime() - HOUR),
        pricePerPlayerFils: null,
        nudgeTeamId: setup.seven.id,
        postedBy: setup.captain,
      });
      expect(
        await database.query.challengeVenues.findMany({
          where: eq(challengeVenues.challengeId, posted.challengeId),
        }),
      ).toMatchObject([{ venueId: setup.arena.id, rank: 0 }]);
      expect((await requestRow(database, id)).handledBy).toBe(
        setup.otherOperator.id,
      );
      const nudges = await database.query.notifications.findMany({
        where: and(
          eq(notifications.challengeId, posted.challengeId),
          eq(notifications.type, "challenge_rematch_nudge"),
        ),
      });
      expect(nudges).toHaveLength(1);
      expect(nudges[0]).toMatchObject({
        recipientUserId: setup.sevenCaptain,
        actorUserId: setup.captain,
        teamId: setup.gooz.id,
      });
    });
  });

  it("posts the terms the Operator saw, never ones that came to stand since", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      const asked = { startsAt: kickoff, venueId: setup.pitches.id };
      const taken = { startsAt: otherKickoff, venueId: setup.arena.id };
      await suggestRequestTerms(db, {
        requestId: id,
        ...taken,
        operatorUserId: setup.operator.id,
        now,
      });
      await acceptRequestSuggestion(db, {
        requestId: id,
        userId: setup.captain,
        now,
      });
      jobs.clear();
      const post = (seen: { startsAt: Date; venueId: string }) =>
        postChallengeRequest(db, {
          requestId: id,
          seen,
          operatorUserId: setup.otherOperator.id,
          now: later,
        });

      for (const stale of [asked, { ...taken, venueId: setup.pitches.id }]) {
        expect(await refusal(post(stale))).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.movedOn,
        });
      }
      expect(await requestRow(database, id)).toMatchObject({
        status: "booking",
        challengeId: null,
      });
      expect(jobs.added).toEqual([]);

      const posted = await post(taken);
      expect(await challengeRow(database, posted.challengeId)).toMatchObject({
        venueId: setup.arena.id,
        startsAt: otherKickoff,
      });
    });
  });

  it("posts a request an Operator agreed to, and a padel pair's with a 90-minute Game", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { booking } = await requestInEveryState(db, setup);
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
      const pair = await createChallengeRequest(db, {
        teamId: seef.id,
        venueId: central.id,
        startsAt: kickoff,
        userId: ali!,
        now,
      });

      const fromBooking = await postChallengeRequest(db, {
        requestId: booking.id,
        operatorUserId: setup.operator.id,
        now,
      });
      const padel = await postChallengeRequest(db, {
        requestId: pair.id,
        operatorUserId: setup.operator.id,
        now,
      });

      expect((await requestRow(database, booking.id)).status).toBe("posted");
      expect(
        await challengeRow(database, fromBooking.challengeId),
      ).toMatchObject({ status: "open", startsAt: kickoff });
      expect(await challengeRow(database, padel.challengeId)).toMatchObject({
        teamId: seef.id,
        sport: "padel",
        sideSize: null,
        durationMinutes: 90,
        postedBy: ali,
      });
      const told = await requestNotices(
        database,
        pair.id,
        "challenge_request_posted",
      );
      expect(told.map((row) => row.recipientUserId).sort()).toEqual(
        [ali!, omar!].sort(),
      );
    });
  });

  it("refuses a request waiting on the Team, already posted, closed or past its deadline", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const post = (requestId: string) =>
        refusal(
          postChallengeRequest(db, {
            requestId,
            operatorUserId: setup.operator.id,
            now,
          }),
        );

      expect(await post(crypto.randomUUID())).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      for (const moved of [state.suggested, state.posted]) {
        expect(await post(moved.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.movedOn,
        });
      }
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await post(closed.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.closed,
        });
      }

      expect(await database.query.challenges.findMany()).toHaveLength(1);
      expect(await requestRow(database, state.suggested.id)).toMatchObject({
        status: "suggested",
        challengeId: null,
      });
      expect(jobs.added).toEqual([]);
      expect(jobs.removed).toEqual([]);
    });
  });

  it("reads the rules again: the Court, the Venue, the start and a Roster that still fields the Format", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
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
      const [padelCourtAtPitches] = await database
        .insert(courts)
        .values({
          venueId: setup.pitches.id,
          name: "Padel cage",
          sport: "padel",
        })
        .returning({ id: courts.id });
      const { id } = await ask(db, setup);
      await agreeToChallengeRequest(db, {
        requestId: id,
        operatorUserId: setup.operator.id,
        now,
      });
      const pair = await createChallengeRequest(db, {
        teamId: seef.id,
        venueId: central.id,
        startsAt: kickoff,
        userId: ali!,
        now,
      });
      jobs.clear();
      const post = (requestId: string, courtId?: string) =>
        refusal(
          postChallengeRequest(db, {
            requestId,
            courtId,
            operatorUserId: setup.operator.id,
            now,
          }),
        );
      const badRequest = (message: string) => ({
        code: "BAD_REQUEST",
        message,
      });

      for (const courtId of [
        setup.arenaCourt.id,
        padelCourtAtPitches!.id,
        crypto.randomUUID(),
      ]) {
        expect(await post(id, courtId)).toEqual(
          badRequest(en.challenge.errors.courtVenue),
        );
      }

      await database
        .update(venues)
        .set({ archivedAt: now })
        .where(eq(venues.id, setup.pitches.id));
      expect(await post(id)).toEqual(
        badRequest(en.challenge.errors.venueSport.football),
      );
      await database
        .update(venues)
        .set({ archivedAt: null })
        .where(eq(venues.id, setup.pitches.id));

      const [beyondThirtyDays] = await database
        .insert(challengeRequests)
        .values({
          teamId: setup.seven.id,
          sport: "football",
          requestedBy: setup.sevenCaptain,
          sideSize: 6,
          venueId: setup.pitches.id,
          startsAt: new Date(now.getTime() + 40 * DAY),
          durationMinutes: 60,
        })
        .returning({ id: challengeRequests.id });
      expect(await post(beyondThirtyDays!.id)).toEqual(
        badRequest(en.challengeRequest.errors.startTooFar(30)),
      );

      for (const userId of setup.goozIds.slice(5)) {
        await database
          .delete(teamMembers)
          .where(
            and(
              eq(teamMembers.teamId, setup.gooz.id),
              eq(teamMembers.userId, userId),
            ),
          );
      }
      expect(await post(id)).toEqual(
        badRequest(
          en.challenge.errors.recheck.rosterShort(
            "Gooz FC",
            sideSizeLabel(6, "en"),
          ),
        ),
      );

      await database
        .delete(teamMembers)
        .where(
          and(eq(teamMembers.teamId, seef.id), eq(teamMembers.userId, omar!)),
        );
      expect(await post(pair.id)).toEqual(
        badRequest(
          en.challenge.errors.recheck.padelIncomplete("Seef Smashers"),
        ),
      );

      expect(await database.query.challenges.findMany()).toEqual([]);
      expect((await requestRow(database, id)).status).toBe("booking");
      expect(jobs.added).toEqual([]);
      expect(jobs.removed).toEqual([]);
    });
  });

  it("takes a price per player in fils, never a negative one", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);

      await expect(
        postChallengeRequest(db, {
          requestId: id,
          pricePerPlayerFils: -1,
          operatorUserId: setup.operator.id,
          now,
        }),
      ).rejects.toThrow();
      await expect(
        postChallengeRequest(db, {
          requestId: id,
          pricePerPlayerFils: 1.5,
          operatorUserId: setup.operator.id,
          now,
        }),
      ).rejects.toThrow();
      expect((await requestRow(database, id)).status).toBe("requested");

      const free = await postChallengeRequest(db, {
        requestId: id,
        pricePerPlayerFils: 0,
        operatorUserId: setup.operator.id,
        now,
      });
      expect(
        (await challengeRow(database, free.challengeId)).pricePerPlayerFils,
      ).toBe(0);
    });
  });
});
