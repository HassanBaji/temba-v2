import { inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { groups, teams } from "@repo/db/schema";
import { postedChallengeClosesAt } from "@repo/domain/challenge-request";

import {
  addOpenChallenge,
  addPostedChallenge,
  courtOf,
  footballMatchup,
  makeTeam,
  makeUsers,
  makeVenue,
  withDb,
  type Fixture,
} from "#src/challenges/challenges.test-support";

import { loadChallengeCards } from "./challenge-cards";

const now = new Date("2026-11-08T10:00:00Z");
const kickOff = new Date("2026-11-12T17:00:00Z");
const laterKickOff = new Date("2026-11-13T18:30:00Z");

/** Seef Smashers and Riffa Rackets, two padel pairs, and Padel Central with its Court. */
async function pairsAtPadelCentral(database: Fixture["database"]) {
  const [ali, omar, rafi, saad, viewer] = await makeUsers(
    database,
    "Player",
    5,
  );
  const seef = await makeTeam(database, {
    name: "Seef Smashers",
    sport: "padel",
    userIds: [ali!, omar!],
  });
  const riffa = await makeTeam(database, {
    name: "Riffa Rackets",
    sport: "padel",
    userIds: [rafi!, saad!],
  });
  const venue = await makeVenue(database, {
    name: "Padel Central",
    city: "Manama",
    sport: "padel",
  });
  return {
    ali: ali!,
    rafi: rafi!,
    viewer: viewer!,
    seef,
    riffa,
    venue,
    court: await courtOf(database, venue.id),
  };
}

describe("loadChallengeCards", () => {
  it("carries the set Venue, Court, start and price of a posted Challenge, and null on one that takes Proposals", async () => {
    await withDb(async ({ database, db }) => {
      const { ali, rafi, viewer, seef, riffa, venue, court } =
        await pairsAtPadelCentral(database);
      const priced = await addPostedChallenge(database, {
        teamId: seef.id,
        postedBy: ali,
        sport: "padel",
        venueId: venue.id,
        courtId: court.id,
        startsAt: kickOff,
        postedAt: now,
        pricePerPlayerFils: 1500,
      });
      const bare = await addPostedChallenge(database, {
        teamId: riffa.id,
        postedBy: rafi,
        sport: "padel",
        venueId: venue.id,
        startsAt: laterKickOff,
        postedAt: now,
      });
      const legacy = await addOpenChallenge(database, {
        teamId: seef.id,
        postedBy: ali,
        sport: "padel",
        postedAt: now,
        venueIds: [venue.id],
      });

      const cards = await loadChallengeCards(db, [priced, bare, legacy], {
        userId: viewer,
        now,
      });

      const padelCentral = {
        id: venue.id,
        name: "Padel Central",
        city: "Manama",
      };
      expect(cards.map((card) => [card.id, card.posted])).toEqual([
        [
          priced.id,
          {
            venue: padelCentral,
            court: { id: court.id, name: "Court 1" },
            startsAt: kickOff,
            pricePerPlayerFils: 1500,
          },
        ],
        [
          bare.id,
          {
            venue: padelCentral,
            court: null,
            startsAt: laterKickOff,
            pricePerPlayerFils: null,
          },
        ],
        [legacy.id, null],
      ]);
      expect(cards[0]).toMatchObject({
        state: "open",
        proposalCount: 0,
        venues: [padelCentral],
        expiresAt: postedChallengeClosesAt(kickOff),
        team: { id: seef.id, displayName: "Seef Smashers" },
        postedBy: { id: ali, name: "Player 1" },
      });
    });
  });

  it("keeps a posted Challenge open to the viewer's eligible Teams until an hour before its start", async () => {
    await withDb(async ({ database, db }) => {
      const { ali, rafi, seef, riffa, venue } =
        await pairsAtPadelCentral(database);
      const posted = await addPostedChallenge(database, {
        teamId: seef.id,
        postedBy: ali,
        sport: "padel",
        venueId: venue.id,
        startsAt: kickOff,
        postedAt: now,
      });
      const closesAt = postedChallengeClosesAt(kickOff);
      const cardAt = async (userId: string, at: Date) => {
        const [card] = await loadChallengeCards(db, [posted], {
          userId,
          now: at,
        });
        return card!;
      };

      expect(
        await cardAt(rafi, new Date(closesAt.getTime() - 1000)),
      ).toMatchObject({
        state: "open",
        viewer: {
          eligibleTeams: [{ id: riffa.id, displayName: "Riffa Rackets" }],
          ineligibleReason: null,
          actsForPoster: false,
        },
      });
      expect(await cardAt(ali, now)).toMatchObject({
        state: "open",
        viewer: {
          eligibleTeams: [],
          ineligibleReason: "own",
          actsForPoster: true,
        },
      });

      const closed = await cardAt(rafi, closesAt);
      expect(closed).toMatchObject({
        state: "expired",
        viewer: { eligibleTeams: [], ineligibleReason: null },
      });
      expect(closed.posted?.startsAt).toEqual(kickOff);
    });
  });

  it("offers a posted Challenge to no Team of someone who acts for the posting Team, though they may still propose on one that takes Proposals", async () => {
    await withDb(async ({ database, db }) => {
      const match = await footballMatchup(database, now, { sideSize: 5 });
      const [organizer] = await makeUsers(database, "Organizer", 1);
      const [group] = await database
        .insert(groups)
        .values({ name: "Gooz", sport: "football", createdBy: organizer! })
        .returning({ id: groups.id });
      await database
        .update(teams)
        .set({ groupId: group!.id })
        .where(inArray(teams.id, [match.hidd.id, match.arad.id]));
      const posted = await addPostedChallenge(database, {
        teamId: match.hidd.id,
        postedBy: match.hiddIds[0]!,
        sport: "football",
        sideSize: 5,
        venueId: match.venue.id,
        startsAt: kickOff,
        postedAt: now,
      });
      const arad = [{ id: match.arad.id, displayName: "Arad Athletic" }];
      const cardsOf = async (userId: string) => {
        const cards = await loadChallengeCards(db, [posted, match.challenge], {
          userId,
          now,
        });
        return cards.map((card) => card.viewer);
      };

      expect(await cardsOf(organizer!)).toEqual([
        { eligibleTeams: [], ineligibleReason: "own", actsForPoster: true },
        { eligibleTeams: arad, ineligibleReason: null, actsForPoster: true },
      ]);
      expect(await cardsOf(match.aradIds[0]!)).toEqual([
        { eligibleTeams: arad, ineligibleReason: null, actsForPoster: false },
        { eligibleTeams: arad, ineligibleReason: null, actsForPoster: false },
      ]);
    });
  });

  it("tells a football player who acts for no Team of theirs that the captain does, reads their own Team's Challenge as theirs, and sends only someone with no Team of the sport to create one", async () => {
    await withDb(async ({ database, db }) => {
      const match = await footballMatchup(database, now, { sideSize: 5 });
      const posted = await addPostedChallenge(database, {
        teamId: match.hidd.id,
        postedBy: match.hiddIds[0]!,
        sport: "football",
        sideSize: 5,
        venueId: match.venue.id,
        startsAt: kickOff,
        postedAt: now,
      });
      const [stranger, padelPlayer, partner] = await makeUsers(
        database,
        "Other",
        3,
      );
      await makeTeam(database, {
        name: "Riffa Rackets",
        sport: "padel",
        userIds: [padelPlayer!, partner!],
      });
      const viewerOf = async (userId: string) => {
        const cards = await loadChallengeCards(db, [posted, match.challenge], {
          userId,
          now,
        });
        return cards.map((card) => card.viewer);
      };
      const both = (reason: string) =>
        [1, 2].map(() => ({
          eligibleTeams: [],
          ineligibleReason: reason,
          actsForPoster: false,
        }));

      expect(await viewerOf(match.aradIds[1]!)).toEqual(both("not_acting"));
      expect(await viewerOf(match.hiddIds[1]!)).toEqual(both("own"));
      expect(await viewerOf(stranger!)).toEqual(both("no_team"));
      expect(await viewerOf(padelPlayer!)).toEqual(both("no_team"));
    });
  });
});
