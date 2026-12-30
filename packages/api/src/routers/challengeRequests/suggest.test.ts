import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { venues } from "@repo/db/schema";
import { challengeRequestTerms } from "@repo/domain/challenge-request";
import { messagesFor } from "@repo/i18n/messages";

import {
  DAY,
  HOUR,
  MINUTE,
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
  makeVenue,
  refusal,
  withDb,
} from "#src/challenges/challenges.test-support";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";

import { acceptRequestSuggestion } from "./acceptSuggestion";
import { suggestRequestTerms } from "./suggest";

const en = messagesFor("en");
const later = new Date(now.getTime() + HOUR);
const laterStill = new Date(now.getTime() + 2 * HOUR);

describe("challengeRequests.suggest", () => {
  const jobs = recordJobs();

  it("puts another time on the request at the Venue asked for, moves the expiry Job and tells the Team", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      jobs.clear();

      expect(
        await suggestRequestTerms(db, {
          requestId: id,
          startsAt: otherKickoff,
          operatorUserId: setup.operator.id,
          now: later,
        }),
      ).toEqual({ id });

      const row = await requestRow(database, id);
      expect(row).toMatchObject({
        status: "suggested",
        venueId: setup.pitches.id,
        startsAt: kickoff,
        suggestedVenueId: setup.pitches.id,
        suggestedStartsAt: otherKickoff,
        suggestedAt: later,
        suggestionAcceptedAt: null,
        handledBy: setup.operator.id,
        updatedAt: later,
      });
      expect(challengeRequestTerms(row)).toEqual({
        venueId: setup.pitches.id,
        startsAt: otherKickoff,
        suggested: true,
      });
      expect(jobs.added).toEqual([
        expect.objectContaining({
          name: "challenge-request.expire",
          key: challengeRequestExpireJobKey(id),
          payload: { requestId: id },
          mode: "replace",
          runAt: new Date(otherKickoff.getTime() - HOUR),
        }),
        expect.objectContaining({ name: "notification.email" }),
      ]);
      const told = await requestNotices(
        database,
        id,
        "challenge_request_suggested",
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

  it("replaces a suggestion still unanswered, and one the Team took, telling the Team each time", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);
      await suggestRequestTerms(db, {
        requestId: id,
        startsAt: otherKickoff,
        operatorUserId: setup.operator.id,
        now,
      });

      await suggestRequestTerms(db, {
        requestId: id,
        startsAt: kickoff,
        venueId: setup.arena.id,
        operatorUserId: setup.otherOperator.id,
        now: later,
      });
      expect(await requestRow(database, id)).toMatchObject({
        status: "suggested",
        suggestedVenueId: setup.arena.id,
        suggestedStartsAt: kickoff,
        suggestedAt: later,
        handledBy: setup.otherOperator.id,
      });

      await acceptRequestSuggestion(db, {
        requestId: id,
        userId: setup.captain,
        now: later,
      });
      jobs.clear();
      await suggestRequestTerms(db, {
        requestId: id,
        startsAt: otherKickoff,
        venueId: setup.arena.id,
        operatorUserId: setup.operator.id,
        now: laterStill,
      });

      expect(await requestRow(database, id)).toMatchObject({
        status: "suggested",
        suggestedVenueId: setup.arena.id,
        suggestedStartsAt: otherKickoff,
        suggestedAt: laterStill,
        suggestionAcceptedAt: null,
        handledBy: setup.operator.id,
      });
      expect(jobs.added[0]).toMatchObject({
        name: "challenge-request.expire",
        runAt: new Date(otherKickoff.getTime() - HOUR),
      });
      expect(
        await requestNotices(database, id, "challenge_request_suggested"),
      ).toHaveLength(3);
    });
  });

  it("refuses the terms that already stand, a start too close or too far, and a Venue without the sport", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const central = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const [archived] = await database
        .insert(venues)
        .values({
          name: "Closed Ground",
          city: "Manama",
          country: "BH",
          sports: ["football"],
          archivedAt: now,
        })
        .returning({ id: venues.id });
      const state = await requestInEveryState(db, setup);
      jobs.clear();
      const suggest = (
        requestId: string,
        startsAt: Date,
        venueId?: string | null,
      ) =>
        refusal(
          suggestRequestTerms(db, {
            requestId,
            startsAt,
            venueId,
            operatorUserId: setup.operator.id,
            now,
          }),
        );
      const badRequest = (message: string) => ({
        code: "BAD_REQUEST",
        message,
      });
      const sameTerms = badRequest(en.challengeRequest.errors.sameTerms);

      expect(await suggest(state.requested.id, kickoff)).toEqual(sameTerms);
      expect(await suggest(state.requested.id, kickoff, null)).toEqual(
        sameTerms,
      );
      expect(
        await suggest(state.requested.id, kickoff, setup.pitches.id),
      ).toEqual(sameTerms);
      expect(await suggest(state.suggested.id, otherKickoff)).toEqual(
        sameTerms,
      );

      expect(
        await suggest(state.requested.id, new Date(now.getTime() + HOUR)),
      ).toEqual(badRequest(en.challengeRequest.errors.postTooSoon));
      expect(
        await suggest(
          state.requested.id,
          new Date(now.getTime() + 30 * DAY + MINUTE),
        ),
      ).toEqual(badRequest(en.challengeRequest.errors.startTooFar(30)));

      for (const venueId of [central.id, archived!.id, crypto.randomUUID()]) {
        expect(
          await suggest(state.requested.id, otherKickoff, venueId),
        ).toEqual(badRequest(en.challenge.errors.venueSport.football));
      }

      expect(await requestRow(database, state.requested.id)).toMatchObject({
        status: "requested",
        suggestedVenueId: null,
        handledBy: null,
      });
      expect(jobs.added).toEqual([]);
    });
  });

  it("takes a start just over an hour away and one exactly thirty days ahead", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const { id } = await ask(db, setup);

      for (const startsAt of [
        new Date(now.getTime() + HOUR + MINUTE),
        new Date(now.getTime() + 30 * DAY),
      ]) {
        await suggestRequestTerms(db, {
          requestId: id,
          startsAt,
          operatorUserId: setup.operator.id,
          now,
        });
        expect((await requestRow(database, id)).suggestedStartsAt).toEqual(
          startsAt,
        );
      }
    });
  });

  it("refuses a request that is posted, closed or past its deadline", async () => {
    await withDb(async ({ database, db }) => {
      const setup = await requestSetup(database);
      const state = await requestInEveryState(db, setup);
      const suggest = (requestId: string) =>
        refusal(
          suggestRequestTerms(db, {
            requestId,
            startsAt: otherKickoff,
            venueId: setup.arena.id,
            operatorUserId: setup.operator.id,
            now,
          }),
        );

      expect(await suggest(crypto.randomUUID())).toEqual({
        code: "NOT_FOUND",
        message: en.challengeRequest.errors.notFound,
      });
      expect(await suggest(state.posted.id)).toEqual({
        code: "BAD_REQUEST",
        message: en.challengeRequest.errors.movedOn,
      });
      for (const closed of [state.declined, state.withdrawn, state.expired]) {
        expect(await suggest(closed.id)).toEqual({
          code: "BAD_REQUEST",
          message: en.challengeRequest.errors.closed,
        });
      }
      expect((await requestRow(database, state.expired.id)).status).toBe(
        "requested",
      );
    });
  });
});
