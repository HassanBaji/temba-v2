import { and, eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";

import {
  challengeRequests,
  challenges,
  gamePlayers,
  gameWaitlist,
  groups,
  teamMemberInvites,
  teamMembers,
  teams,
} from "@repo/db/schema";
import { postedChallengeClosesAt } from "@repo/domain/challenge-request";

import {
  addOpenChallenge,
  addPostedChallenge,
  makeTeam,
  makeUsers,
  makeVenue,
  withDb,
  type Fixture,
} from "#src/challenges/challenges.test-support";

import { hubViewerIsOperator, maidanHub } from "./hub";
import { addRushGame } from "./maidan.test-support";

type Database = Fixture["database"];
type Sport = "padel" | "football";

const now = new Date("2026-11-08T10:00:00Z");
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const kickoff = new Date("2026-11-12T17:00:00Z");
const otherKickoff = new Date("2026-11-13T18:00:00Z");
/** A start whose last hour began half an hour before `now`. */
const tooSoon = new Date(now.getTime() + 30 * MINUTE);

const NO_REQUESTS = { live: 0, needsAnswer: 0, suggestion: null };

function emptyHub(sport: Sport) {
  return {
    sport,
    team: {
      count: 0,
      primary: null,
      actingCount: 0,
      askingCount: 0,
      pendingInvites: 0,
    },
    play: { versusOpen: 0, rushOpen: 0, nextRush: null },
    requests: NO_REQUESTS,
    operator: null,
  };
}

/** A football Team of `size` captained by its first User. */
async function squad(database: Database, name: string, size: number) {
  const ids = await makeUsers(database, name, size);
  const team = await makeTeam(database, {
    name,
    sport: "football",
    userIds: ids,
  });
  return { team, ids, captain: ids[0]! };
}

/** A Team created at a set time, so "oldest" does not hang on insert order. */
async function teamCreatedAt(
  database: Database,
  createdAt: Date,
  args: Parameters<typeof makeTeam>[1],
) {
  const team = await makeTeam(database, args);
  await database.update(teams).set({ createdAt }).where(eq(teams.id, team.id));
  return team;
}

/** A Challenge request written straight to the table: a 6-a-side asked for `kickoff` unless told otherwise. */
async function addRequest(
  database: Database,
  args: Pick<
    typeof challengeRequests.$inferInsert,
    "teamId" | "requestedBy" | "venueId"
  > &
    Partial<typeof challengeRequests.$inferInsert>,
) {
  const [row] = await database
    .insert(challengeRequests)
    .values({
      sport: "football",
      sideSize: 6,
      startsAt: kickoff,
      durationMinutes: 60,
      ...args,
    })
    .returning({ id: challengeRequests.id });
  return row!.id;
}

describe("maidan.hub", () => {
  it("reads no Team, nothing to play and no Requests for a player on their own", async () => {
    await withDb(async ({ database, db }) => {
      const [loner, ali, omar] = await makeUsers(database, "Player", 3);
      await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const hub = (userId: string, sport: Sport) =>
        maidanHub(db, { userId, sport, isOperator: false, now });

      expect(await hub(loner!, "padel")).toEqual(emptyHub("padel"));
      expect(await hub(loner!, "football")).toEqual(emptyHub("football"));
      expect(await hub(ali!, "football")).toEqual(emptyHub("football"));
    });
  });

  it("leads a Roster member with the Team they are on, and keeps its Requests for who acts for it", async () => {
    await withDb(async ({ database, db }) => {
      const gooz = await squad(database, "Gooz FC", 7);
      const pitches = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      await addRequest(database, {
        teamId: gooz.team.id,
        requestedBy: gooz.captain,
        venueId: pitches.id,
      });
      const hub = (userId: string) =>
        maidanHub(db, { userId, sport: "football", isOperator: false, now });

      const forMember = await hub(gooz.ids[3]!);
      expect(forMember.team).toEqual({
        count: 1,
        primary: {
          id: gooz.team.id,
          displayName: "Gooz FC",
          rosterCount: 7,
          rosterMax: 20,
          otherMemberNames: expect.any(Array),
          viewerActs: false,
        },
        actingCount: 0,
        askingCount: 0,
        pendingInvites: 0,
      });
      expect([...forMember.team.primary!.otherMemberNames].sort()).toEqual([
        "Gooz FC 1",
        "Gooz FC 2",
        "Gooz FC 3",
        "Gooz FC 5",
        "Gooz FC 6",
        "Gooz FC 7",
      ]);
      expect(forMember.requests).toEqual(NO_REQUESTS);

      const forCaptain = await hub(gooz.captain);
      expect(forCaptain.team).toMatchObject({
        count: 1,
        primary: { id: gooz.team.id, rosterCount: 7, viewerActs: true },
        actingCount: 1,
        askingCount: 1,
      });
      expect(forCaptain.team.primary!.otherMemberNames).toHaveLength(6);
      expect(forCaptain.team.primary!.otherMemberNames).not.toContain(
        "Gooz FC 1",
      );
      expect(forCaptain.requests).toEqual({
        live: 1,
        needsAnswer: 0,
        suggestion: null,
      });
    });
  });

  it("leads with the oldest Team the viewer acts for, before an older one they are only on", async () => {
    await withDb(async ({ database, db }) => {
      const [viewer, ...others] = await makeUsers(database, "Player", 9);
      const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);
      const oldBoys = await teamCreatedAt(database, daysAgo(30), {
        name: "Old Boys",
        sport: "football",
        userIds: [others[0]!, others[1]!, viewer!],
      });
      const [group] = await database
        .insert(groups)
        .values({ name: "Riffa Club", sport: "football", createdBy: viewer! })
        .returning({ id: groups.id });
      const clubXi = await teamCreatedAt(database, daysAgo(20), {
        name: "Club XI",
        sport: "football",
        userIds: [others[2]!, others[3]!, others[4]!],
        groupId: group!.id,
      });
      const newStars = await teamCreatedAt(database, daysAgo(10), {
        name: "New Stars",
        sport: "football",
        userIds: [viewer!, others[5]!],
      });
      const hub = (userId: string) =>
        maidanHub(db, { userId, sport: "football", isOperator: false, now });

      const forViewer = await hub(viewer!);
      expect(forViewer.team).toEqual({
        count: 3,
        primary: {
          id: clubXi.id,
          displayName: "Club XI",
          rosterCount: 3,
          rosterMax: 20,
          otherMemberNames: expect.any(Array),
          viewerActs: true,
        },
        actingCount: 2,
        askingCount: 0,
        pendingInvites: 0,
      });
      expect([...forViewer.team.primary!.otherMemberNames].sort()).toEqual([
        "Player 4",
        "Player 5",
        "Player 6",
      ]);

      await database.delete(teams).where(eq(teams.id, clubXi.id));
      expect((await hub(viewer!)).team).toMatchObject({
        count: 2,
        primary: { id: newStars.id, viewerActs: true, rosterCount: 2 },
        actingCount: 1,
        askingCount: 0,
      });

      await database.delete(teams).where(eq(teams.id, newStars.id));
      expect((await hub(viewer!)).team).toMatchObject({
        count: 1,
        primary: { id: oldBoys.id, viewerActs: false, rosterCount: 3 },
        actingCount: 0,
        askingCount: 0,
      });
    });
  });

  it("reads a padel pair by its two names, with the partner as the other member", async () => {
    await withDb(async ({ database, db }) => {
      const [ali, omar, hana] = await makeUsers(database, "Player", 3);
      const pair = await teamCreatedAt(
        database,
        new Date(now.getTime() - 2 * DAY),
        { name: "", sport: "padel", userIds: [ali!, omar!] },
      );
      for (const [userId, daysAgo] of [
        [ali!, 2],
        [omar!, 1],
      ] as const) {
        await database
          .update(teamMembers)
          .set({ createdAt: new Date(now.getTime() - daysAgo * DAY) })
          .where(
            and(
              eq(teamMembers.teamId, pair.id),
              eq(teamMembers.userId, userId),
            ),
          );
      }
      const waiting = await teamCreatedAt(database, now, {
        name: "",
        sport: "padel",
        userIds: [hana!],
      });
      const hub = (userId: string) =>
        maidanHub(db, { userId, sport: "padel", isOperator: false, now });

      expect((await hub(omar!)).team).toEqual({
        count: 1,
        primary: {
          id: pair.id,
          displayName: "Player 1 & Player 2",
          rosterCount: 2,
          rosterMax: 2,
          otherMemberNames: ["Player 1"],
          viewerActs: true,
        },
        actingCount: 1,
        askingCount: 1,
        pendingInvites: 0,
      });
      expect((await hub(ali!)).team.primary).toMatchObject({
        otherMemberNames: ["Player 2"],
      });
      expect((await hub(hana!)).team.primary).toEqual({
        id: waiting.id,
        displayName: "Player 3",
        rosterCount: 1,
        rosterMax: 2,
        otherMemberNames: [],
        viewerActs: true,
      });
    });
  });

  it("counts the viewer's pending Team invites of the sport", async () => {
    await withDb(async ({ database, db }) => {
      const [viewer, friend] = await makeUsers(database, "Player", 2);
      const pending = await squad(database, "Gooz FC", 5);
      const joined = await squad(database, "Sunday Seven", 5);
      const revoked = await squad(database, "United", 5);
      const [ali] = await makeUsers(database, "Pair", 1);
      const pair = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!],
      });
      await database.insert(teamMemberInvites).values([
        {
          teamId: pending.team.id,
          userId: viewer!,
          invitedBy: pending.captain,
        },
        {
          teamId: pending.team.id,
          userId: friend!,
          invitedBy: pending.captain,
        },
        {
          teamId: joined.team.id,
          userId: viewer!,
          invitedBy: joined.captain,
          acceptedAt: now,
        },
        {
          teamId: revoked.team.id,
          userId: viewer!,
          invitedBy: revoked.captain,
          revokedAt: now,
        },
        { teamId: pair.id, userId: viewer!, invitedBy: ali! },
      ]);
      const invites = async (sport: Sport) =>
        (
          await maidanHub(db, {
            userId: viewer!,
            sport,
            isOperator: false,
            now,
          })
        ).team.pendingInvites;

      expect(await invites("football")).toBe(1);
      expect(await invites("padel")).toBe(1);
    });
  });

  it("counts the open posted Challenges of the sport that other Teams hold", async () => {
    await withDb(async ({ database, db }) => {
      const pitch = await makeVenue(database, {
        name: "Pitch Park",
        city: "Hidd",
        sport: "football",
      });
      const padelVenue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const gooz = await squad(database, "Gooz FC", 7);
      const seven = await squad(database, "Sunday Seven", 7);
      const united = await squad(database, "United", 7);
      const [mixedCaptain, ali, omar, stranger] = await makeUsers(
        database,
        "Player",
        4,
      );
      const mixed = await makeTeam(database, {
        name: "Mixed XI",
        sport: "football",
        userIds: [mixedCaptain!, gooz.captain],
      });
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const inDays = (days: number) => new Date(now.getTime() + days * DAY);
      const post = (
        team: { id: string },
        postedBy: string,
        startsAt: Date,
        sport: Sport = "football",
      ) =>
        addPostedChallenge(database, {
          teamId: team.id,
          postedBy,
          sport,
          sideSize: sport === "football" ? 5 : null,
          venueId: sport === "football" ? pitch.id : padelVenue.id,
          startsAt,
          postedAt: now,
        });
      const close = (id: string, status: "withdrawn" | "confirmed") =>
        database
          .update(challenges)
          .set({ status })
          .where(eq(challenges.id, id));

      await post(seven.team, seven.captain, inDays(2));
      await post(united.team, united.captain, inDays(3));
      await post(gooz.team, gooz.captain, inDays(4));
      await post(mixed, mixedCaptain!, inDays(5));
      await post(seef, ali!, inDays(2), "padel");
      await addOpenChallenge(database, {
        teamId: seven.team.id,
        postedBy: seven.captain,
        sport: "football",
        sideSize: 5,
        postedAt: now,
      });
      await post(united.team, united.captain, tooSoon);
      await close(
        (await post(seven.team, seven.captain, inDays(6))).id,
        "withdrawn",
      );
      await close(
        (await post(united.team, united.captain, inDays(7))).id,
        "confirmed",
      );
      const versusOpen = async (userId: string, sport: Sport, at = now) =>
        (await maidanHub(db, { userId, sport, isOperator: false, now: at }))
          .play.versusOpen;

      expect(await versusOpen(stranger!, "football")).toBe(4);
      expect(await versusOpen(gooz.captain, "football")).toBe(2);
      expect(await versusOpen(seven.captain, "football")).toBe(3);
      expect(await versusOpen(gooz.captain, "padel")).toBe(1);
      expect(await versusOpen(omar!, "padel")).toBe(0);

      const sevenCloses = postedChallengeClosesAt(inDays(2));
      expect(
        await versusOpen(
          gooz.captain,
          "football",
          new Date(sevenCloses.getTime() - 1000),
        ),
      ).toBe(2);
      expect(await versusOpen(gooz.captain, "football", sevenCloses)).toBe(1);
    });
  });

  it("counts the Rush games the viewer can still take a seat in, and offers the soonest", async () => {
    await withDb(async ({ database, db }) => {
      const [operator, viewer, other, a, b, c, d] = await makeUsers(
        database,
        "Player",
        7,
      );
      const venue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const pitch = await makeVenue(database, {
        name: "Pitch Park",
        city: "Hidd",
        sport: "football",
      });
      const rush = (
        hours: number,
        overrides: Partial<Parameters<typeof addRushGame>[1]> = {},
      ) =>
        addRushGame(database, {
          createdBy: operator!,
          venueId: venue.id,
          sport: "padel",
          startsAt: new Date(now.getTime() + hours * HOUR),
          ...overrides,
        });
      const seat = (gameId: string, userIds: string[]) =>
        database
          .insert(gamePlayers)
          .values(userIds.map((userId) => ({ gameId, userId })));

      await rush(-0.5);
      const full = await rush(2);
      await seat(full.id, [a!, b!, c!, d!]);
      const mine = await rush(3);
      await seat(mine.id, [viewer!]);
      const queued = await rush(4);
      await seat(queued.id, [a!, b!, c!, d!]);
      await database
        .insert(gameWaitlist)
        .values({ gameId: queued.id, userId: viewer! });
      await rush(5, { registrationClosedAt: now });
      const open = await rush(6);
      await seat(open.id, [a!]);
      const later = await rush(30);
      const play = async (userId: string, sport: Sport, at = now) =>
        (await maidanHub(db, { userId, sport, isOperator: false, now: at }))
          .play;

      expect(await play(viewer!, "padel")).toEqual({
        versusOpen: 0,
        rushOpen: 2,
        nextRush: { gameId: open.id, startsAt: open.startsAt, seatsLeft: 3 },
      });
      expect(await play(other!, "padel")).toEqual({
        versusOpen: 0,
        rushOpen: 3,
        nextRush: { gameId: mine.id, startsAt: mine.startsAt, seatsLeft: 3 },
      });
      expect(
        await play(viewer!, "padel", new Date(open.startsAt.getTime())),
      ).toEqual({
        versusOpen: 0,
        rushOpen: 1,
        nextRush: { gameId: later.id, startsAt: later.startsAt, seatsLeft: 4 },
      });

      expect(await play(viewer!, "football")).toEqual({
        versusOpen: 0,
        rushOpen: 0,
        nextRush: null,
      });
      const uncapped = await addRushGame(database, {
        createdBy: operator!,
        venueId: pitch.id,
        sport: "football",
        startsAt: new Date(now.getTime() + 8 * HOUR),
        playersAllowed: null,
      });
      expect(await play(viewer!, "football")).toEqual({
        versusOpen: 0,
        rushOpen: 1,
        nextRush: {
          gameId: uncapped.id,
          startsAt: uncapped.startsAt,
          seatsLeft: null,
        },
      });
    });
  });

  it("reads the Requests of the Teams the viewer acts for in each state, and what waits for Temba only for an Operator", async () => {
    await withDb(async ({ database, db }) => {
      const pitches = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const arena = await makeVenue(database, {
        name: "Arad Arena",
        city: "Muharraq",
        sport: "football",
      });
      const padelVenue = await makeVenue(database, {
        name: "Padel Central",
        city: "Manama",
        sport: "padel",
      });
      const [viewer, ali, omar] = await makeUsers(database, "Player", 3);
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds: [viewer!, ...(await makeUsers(database, "Gooz", 6))],
      });
      const seven = await makeTeam(database, {
        name: "Sunday Seven",
        sport: "football",
        userIds: [viewer!, ...(await makeUsers(database, "Seven", 6))],
      });
      const otherFc = await squad(database, "Other FC", 7);
      const seef = await makeTeam(database, {
        name: "Seef Smashers",
        sport: "padel",
        userIds: [ali!, omar!],
      });
      const ask = (
        teamId: string,
        columns: Partial<typeof challengeRequests.$inferInsert> = {},
      ) =>
        addRequest(database, {
          teamId,
          requestedBy: viewer!,
          venueId: pitches.id,
          ...columns,
        });
      const suggestion = {
        suggestedVenueId: arena.id,
        suggestedStartsAt: otherKickoff,
        suggestedAt: new Date(now.getTime() - 2 * HOUR),
      };
      const postedAs = async (
        startsAt: Date,
        status?: "withdrawn" | "confirmed",
      ) => {
        const challenge = await addPostedChallenge(database, {
          teamId: seven.id,
          postedBy: viewer!,
          sport: "football",
          sideSize: 6,
          venueId: pitches.id,
          startsAt,
          postedAt: now,
        });
        if (status) {
          await database
            .update(challenges)
            .set({ status })
            .where(eq(challenges.id, challenge.id));
        }
        return ask(seven.id, {
          status: "posted",
          startsAt,
          challengeId: challenge.id,
        });
      };

      await ask(gooz.id);
      const suggested = await ask(gooz.id, {
        status: "suggested",
        ...suggestion,
      });
      await ask(gooz.id, { status: "booking" });
      await ask(seven.id, {
        status: "booking",
        ...suggestion,
        suggestionAcceptedAt: now,
      });
      await postedAs(kickoff);
      await postedAs(kickoff, "confirmed");
      await postedAs(kickoff, "withdrawn");
      await postedAs(tooSoon);
      await ask(seven.id, { status: "declined" });
      await ask(seven.id, { status: "withdrawn" });
      await ask(seven.id, { status: "expired" });
      await ask(seven.id, { startsAt: tooSoon });
      await ask(seven.id, {
        status: "suggested",
        ...suggestion,
        suggestedStartsAt: tooSoon,
      });
      await addRequest(database, {
        teamId: otherFc.team.id,
        requestedBy: otherFc.captain,
        venueId: pitches.id,
      });
      await addRequest(database, {
        teamId: seef.id,
        requestedBy: ali!,
        venueId: padelVenue.id,
        sport: "padel",
        sideSize: null,
        startsAt: otherKickoff,
        durationMinutes: 90,
      });
      const hub = (
        userId: string,
        sport: Sport,
        isOperator: boolean,
        at = now,
      ) => maidanHub(db, { userId, sport, isOperator, now: at });

      const forViewer = await hub(viewer!, "football", false);
      expect(forViewer.team.actingCount).toBe(2);
      expect(forViewer.requests).toEqual({
        live: 5,
        needsAnswer: 1,
        suggestion: {
          requestId: suggested,
          startsAt: otherKickoff,
          venueName: "Arad Arena",
          teamName: "Gooz FC",
        },
      });
      expect(forViewer.operator).toBeNull();

      expect(await hub(viewer!, "football", true)).toMatchObject({
        requests: { live: 5, needsAnswer: 1 },
        operator: { waiting: 5 },
      });
      expect(await hub(viewer!, "padel", true)).toMatchObject({
        requests: NO_REQUESTS,
        operator: { waiting: 5 },
      });
      expect(await hub(otherFc.captain, "football", false)).toMatchObject({
        requests: { live: 1, needsAnswer: 0, suggestion: null },
        operator: null,
      });
      expect(await hub(ali!, "padel", false)).toMatchObject({
        requests: { live: 1, needsAnswer: 0, suggestion: null },
        operator: null,
      });

      const firstDeadline = postedChallengeClosesAt(kickoff);
      expect(await hub(viewer!, "football", true, firstDeadline)).toMatchObject(
        {
          requests: {
            live: 2,
            needsAnswer: 1,
            suggestion: { requestId: suggested },
          },
          operator: { waiting: 2 },
        },
      );
      expect(
        await hub(
          viewer!,
          "football",
          true,
          postedChallengeClosesAt(otherKickoff),
        ),
      ).toMatchObject({ requests: NO_REQUESTS, operator: { waiting: 0 } });
    });
  });

  it("names the suggestion that has waited longest for an answer", async () => {
    await withDb(async ({ database, db }) => {
      const pitches = await makeVenue(database, {
        name: "Matchday Pitches",
        city: "Manama",
        sport: "football",
      });
      const arena = await makeVenue(database, {
        name: "Arad Arena",
        city: "Muharraq",
        sport: "football",
      });
      const [viewer] = await makeUsers(database, "Player", 1);
      const gooz = await makeTeam(database, {
        name: "Gooz FC",
        sport: "football",
        userIds: [viewer!, ...(await makeUsers(database, "Gooz", 6))],
      });
      const seven = await makeTeam(database, {
        name: "Sunday Seven",
        sport: "football",
        userIds: [viewer!, ...(await makeUsers(database, "Seven", 6))],
      });
      const hoursAgo = (hours: number) =>
        new Date(now.getTime() - hours * HOUR);
      await addRequest(database, {
        teamId: gooz.id,
        requestedBy: viewer!,
        venueId: pitches.id,
        status: "suggested",
        suggestedVenueId: arena.id,
        suggestedStartsAt: otherKickoff,
        suggestedAt: hoursAgo(1),
        createdAt: hoursAgo(72),
      });
      const laterStart = new Date(kickoff.getTime() + 2 * HOUR);
      const waitedLongest = await addRequest(database, {
        teamId: seven.id,
        requestedBy: viewer!,
        venueId: pitches.id,
        status: "suggested",
        suggestedVenueId: pitches.id,
        suggestedStartsAt: laterStart,
        suggestedAt: hoursAgo(5),
        createdAt: hoursAgo(48),
      });

      const { requests } = await maidanHub(db, {
        userId: viewer!,
        sport: "football",
        isOperator: false,
        now,
      });
      expect(requests).toEqual({
        live: 2,
        needsAnswer: 2,
        suggestion: {
          requestId: waitedLongest,
          startsAt: laterStart,
          venueName: "Matchday Pitches",
          teamName: "Sunday Seven",
        },
      });
    });
  });
});

describe("hubViewerIsOperator", () => {
  it("asks Clerk only about a User the directory lists as an Operator, and lets Clerk decide", async () => {
    const player = vi.fn(async () => ({ operator: true }));
    expect(await hubViewerIsOperator({ isOperator: false }, player)).toBe(
      false,
    );
    expect(player).not.toHaveBeenCalled();

    const operator = vi.fn(async () => ({ operator: true }));
    expect(await hubViewerIsOperator({ isOperator: true }, operator)).toBe(
      true,
    );
    expect(operator).toHaveBeenCalledTimes(1);

    for (const metadata of [{ operator: false }, {}, undefined]) {
      expect(
        await hubViewerIsOperator({ isOperator: true }, async () => metadata),
      ).toBe(false);
    }
  });
});
