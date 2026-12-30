import { and, eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  challengeProposals,
  gamePlayers,
  games,
  gameTeamPlayers,
  gameTeams,
  groups,
  matches,
  notifications,
  teamMembers,
  teams,
} from "@repo/db/schema";
import { messagesFor } from "@repo/i18n/messages";

import {
  addPostedChallenge,
  challengeRow,
  footballMatchup,
  makeTeam,
  makeUsers,
  padelMatchup,
  rate,
  refusal,
  withDb,
  type Fixture,
} from "#src/challenges/challenges.test-support";
import {
  canViewGame,
  gameAdminUserIds,
  isGameOrganizer,
  requireGame,
} from "#src/games/access";
import { recordJobs } from "#src/jobs/job-sink.test-support";
import {
  challengeExpireJobKey,
  challengeSquadDueJobKey,
} from "#src/jobs/specs";
import { gameById } from "#src/routers/games/byId";
import { nameChallengeSquad } from "#src/routers/games/nameChallengeSquad";
import { teamById } from "#src/routers/teams/byId";

import { acceptChallenge } from "./accept";
import { listMine } from "./listMine";
import { withdrawChallenge } from "./withdraw";

const HOUR = 60 * 60 * 1000;
const postedAt = new Date(Date.now() - 4 * 24 * HOUR);
const acceptedAt = new Date(postedAt.getTime() + HOUR);
const kickOff = new Date(postedAt.getTime() + 48 * HOUR);
const errors = messagesFor("en").challenge.errors;

type Database = Fixture["database"];

/** Seef's padel Challenge, posted for `kickOff` on Court 1 at Padel Central; Riffa may accept it. */
async function postedPadel(
  database: Database,
  terms: { levelMinTenths?: number; levelMaxTenths?: number } = {},
) {
  const match = await padelMatchup(database, postedAt);
  const posted = await addPostedChallenge(database, {
    teamId: match.seef.id,
    postedBy: match.poster.ali,
    sport: "padel",
    venueId: match.venue.id,
    courtId: match.court.id,
    startsAt: kickOff,
    postedAt,
    pricePerPlayerFils: 1500,
    ...terms,
  });
  return { ...match, posted };
}

/** Hidd's football Challenge in a Format, posted for `kickOff` at Pitch Park; Arad may accept it. */
async function postedFootball(
  database: Database,
  args: { sideSize?: number; roster?: number } = {},
) {
  const match = await footballMatchup(database, postedAt, args);
  const posted = await addPostedChallenge(database, {
    teamId: match.hidd.id,
    postedBy: match.hiddIds[0]!,
    sport: "football",
    sideSize: args.sideSize ?? 6,
    venueId: match.venue.id,
    courtId: match.court.id,
    startsAt: kickOff,
    postedAt,
  });
  return { ...match, posted };
}

function confirmedNotifications(database: Database) {
  return database.query.notifications.findMany({
    where: eq(notifications.type, "challenge_proposal_confirmed"),
  });
}

function proposalsOf(database: Database, challengeId: string) {
  return database.query.challengeProposals.findMany({
    where: eq(challengeProposals.challengeId, challengeId),
  });
}

async function expectNothingWritten(database: Database, challengeId: string) {
  expect(await database.query.games.findMany()).toHaveLength(0);
  expect(await proposalsOf(database, challengeId)).toHaveLength(0);
  expect(await challengeRow(database, challengeId)).toMatchObject({
    status: "open",
    gameId: null,
    confirmedProposalId: null,
  });
  expect(await confirmedNotifications(database)).toHaveLength(0);
}

describe("challenges.accept", () => {
  const jobs = recordJobs();

  it("makes a posted padel Challenge the Game of the first Team to accept, on the Challenge's terms", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);
      jobs.clear();

      const { gameId } = await acceptChallenge(db, {
        challengeId: match.posted.id,
        teamId: match.riffa.id,
        userId: match.proposer.rafi,
        now: acceptedAt,
      });

      expect(
        await database.query.games.findFirst({ where: eq(games.id, gameId) }),
      ).toMatchObject({
        groupId: null,
        isPublic: false,
        rated: true,
        groupRated: false,
        sport: "padel",
        challengeId: match.posted.id,
        registrationClosedAt: acceptedAt,
        venueId: match.venue.id,
        pricePerPlayerFils: 1500,
        windowStart: kickOff,
        windowEnd: new Date(kickOff.getTime() + 90 * 60 * 1000),
      });
      const sides = await database.query.gameTeams.findMany({
        where: eq(gameTeams.gameId, gameId),
        with: {
          players: { with: { gamePlayer: { columns: { userId: true } } } },
        },
      });
      expect(sides.map((side) => [side.sideIndex, side.teamId]).sort()).toEqual(
        [
          [1, match.seef.id],
          [2, match.riffa.id],
        ],
      );
      const seated = (sideIndex: number) =>
        sides
          .find((side) => side.sideIndex === sideIndex)
          ?.players.map((link) => link.gamePlayer.userId)
          .sort();
      expect(seated(1)).toEqual([match.poster.ali, match.poster.omar].sort());
      expect(seated(2)).toEqual(
        [match.proposer.rafi, match.proposer.saad].sort(),
      );
      expect(
        await database.query.gamePlayers.findMany({
          where: eq(gamePlayers.gameId, gameId),
        }),
      ).toHaveLength(4);
      const [gameMatch] = await database.query.matches.findMany({
        where: eq(matches.gameId, gameId),
      });
      expect(gameMatch).toMatchObject({
        courtId: match.court.id,
        slot1GameTeamId: sides.find((side) => side.sideIndex === 1)?.id,
        slot2GameTeamId: sides.find((side) => side.sideIndex === 2)?.id,
      });

      const [proposal, ...otherProposals] = await proposalsOf(
        database,
        match.posted.id,
      );
      expect(otherProposals).toHaveLength(0);
      expect(proposal).toMatchObject({
        teamId: match.riffa.id,
        proposedBy: match.proposer.rafi,
        status: "confirmed",
        venueId: match.venue.id,
        courtId: match.court.id,
        startsAt: kickOff,
        pricePerPlayerFils: 1500,
        decidedBy: match.proposer.rafi,
        decidedAt: acceptedAt,
      });
      expect(await challengeRow(database, match.posted.id)).toMatchObject({
        status: "confirmed",
        confirmedProposalId: proposal?.id,
        gameId,
        confirmedAt: acceptedAt,
      });
      expect(await challengeRow(database, match.challenge.id)).toMatchObject({
        status: "open",
        gameId: null,
      });

      expect(jobs.removed).toEqual([challengeExpireJobKey(match.posted.id)]);
      expect(jobs.added.map((job) => job.name)).not.toContain(
        "challenge.squad-due",
      );
      const told = await confirmedNotifications(database);
      expect(
        told.map((row) => [row.recipientUserId, row.teamId]).sort(),
      ).toEqual(
        [
          [match.poster.ali, match.riffa.id],
          [match.poster.omar, match.riffa.id],
          [match.proposer.saad, match.seef.id],
        ].sort(),
      );
      expect(
        told.every(
          (row) =>
            row.gameId === gameId &&
            row.challengeId === match.posted.id &&
            row.actorUserId === match.proposer.rafi,
        ),
      ).toBe(true);

      for (const teamId of [match.seef.id, match.riffa.id]) {
        const team = await teamById(db, { teamId, userId: match.poster.ali });
        expect(team.challengeGames.map((row) => row.gameId)).toEqual([gameId]);
      }
    });
  });

  it("opens a posted football Challenge as two empty sides with the squad reminder, telling who acts for each Team", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedFootball(database, { sideSize: 6 });
      const hiddCaptain = match.hiddIds[0]!;
      const aradCaptain = match.aradIds[0]!;
      jobs.clear();

      const { gameId } = await acceptChallenge(db, {
        challengeId: match.posted.id,
        teamId: match.arad.id,
        userId: aradCaptain,
        now: acceptedAt,
      });

      expect(
        await database.query.games.findFirst({ where: eq(games.id, gameId) }),
      ).toMatchObject({
        sport: "football",
        sideSize: 6,
        playersAllowed: 18,
        rated: true,
        groupRated: false,
        groupId: null,
        challengeId: match.posted.id,
        registrationClosedAt: acceptedAt,
        venueId: match.venue.id,
        pricePerPlayerFils: null,
        windowStart: kickOff,
        windowEnd: new Date(kickOff.getTime() + 60 * 60 * 1000),
      });
      const sides = await database.query.gameTeams.findMany({
        where: eq(gameTeams.gameId, gameId),
      });
      expect(
        sides.map((side) => [side.sideIndex, side.teamId, side.bib]).sort(),
      ).toEqual([
        [1, match.hidd.id, "black"],
        [2, match.arad.id, "white"],
      ]);
      expect(
        await database.query.gamePlayers.findMany({
          where: eq(gamePlayers.gameId, gameId),
        }),
      ).toHaveLength(0);
      expect(
        await database.query.gameTeamPlayers.findMany({
          where: inArray(
            gameTeamPlayers.gameTeamId,
            sides.map((side) => side.id),
          ),
        }),
      ).toHaveLength(0);
      const gameMatches = await database.query.matches.findMany({
        where: eq(matches.gameId, gameId),
        with: { sets: true },
      });
      expect(gameMatches).toHaveLength(1);
      expect(gameMatches[0]).toMatchObject({ courtId: match.court.id });
      expect(
        gameMatches[0]?.sets.map((set) => [
          set.setNumber,
          set.slot1GamesWon,
          set.slot2GamesWon,
        ]),
      ).toEqual([[1, null, null]]);

      expect(jobs.removed).toEqual([challengeExpireJobKey(match.posted.id)]);
      expect(jobs.added).toContainEqual(
        expect.objectContaining({
          key: challengeSquadDueJobKey(gameId),
          runAt: new Date(kickOff.getTime() - 24 * HOUR),
        }),
      );
      const told = await confirmedNotifications(database);
      expect(told.map((row) => [row.recipientUserId, row.teamId])).toEqual([
        [hiddCaptain, match.arad.id],
      ]);

      const [proposal] = await proposalsOf(database, match.posted.id);
      expect(proposal).toMatchObject({
        teamId: match.arad.id,
        proposedBy: aradCaptain,
        status: "confirmed",
        decidedBy: aradCaptain,
      });
      await nameChallengeSquad(db, {
        gameId,
        teamId: match.arad.id,
        userIds: match.aradIds.slice(0, 6),
        userId: aradCaptain,
      });
      const mine = await listMine(db, { userId: hiddCaptain, now: acceptedAt });
      expect(mine.items.find((item) => item.kind === "accepted")).toMatchObject(
        {
          challengeId: match.posted.id,
          gameId,
          team: { id: match.hidd.id },
          opponent: { id: match.arad.id },
          nameYourSquad: true,
        },
      );
    });
  });

  it("keeps both Teams' acting Users as Organizers of the Game, and lets every Roster member open it", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedFootball(database, { sideSize: 5 });
      const [hiddCaptain, hiddMember] = match.hiddIds;
      const [aradCaptain, aradMember] = match.aradIds;
      const [organizer, stranger] = await makeUsers(database, "Outside", 2);
      const [group] = await database
        .insert(groups)
        .values({ name: "Arad FC", sport: "football", createdBy: organizer! })
        .returning({ id: groups.id });
      await database
        .update(teams)
        .set({ groupId: group!.id })
        .where(eq(teams.id, match.arad.id));

      const { gameId } = await acceptChallenge(db, {
        challengeId: match.posted.id,
        teamId: match.arad.id,
        userId: organizer!,
        now: acceptedAt,
      });

      const game = await requireGame(database, gameId);
      for (const userId of [hiddCaptain!, aradCaptain!, organizer!]) {
        expect(await isGameOrganizer(database, game, userId)).toBe(true);
      }
      for (const userId of [hiddMember!, aradMember!, stranger!]) {
        expect(await isGameOrganizer(database, game, userId)).toBe(false);
      }
      expect((await gameAdminUserIds(database, game)).sort()).toEqual(
        [hiddCaptain, aradCaptain, organizer].sort(),
      );
      for (const userId of [hiddMember!, aradMember!]) {
        expect(await canViewGame(database, game, userId)).toBe(true);
      }
      expect(await canViewGame(database, game, stranger!)).toBe(false);

      for (const userId of [hiddCaptain!, aradCaptain!, aradMember!]) {
        const details = await gameById(db, { gameId, userId });
        expect(details).toMatchObject({ id: gameId, sport: "football" });
        expect(details.challenge).toMatchObject({
          id: match.posted.id,
          posted: true,
          postedByTeamId: match.hidd.id,
          proposedBy: { userId: organizer, teamId: match.arad.id },
          confirmedBy: { userId: organizer, isViewer: false },
          pitch: { venueName: "Pitch Park", courtName: "Court 1" },
        });
        expect(
          details.challenge?.sides.map((side) => [side.sideIndex, side.teamId]),
        ).toEqual([
          [1, match.hidd.id],
          [2, match.arad.id],
        ]);
      }
      expect(
        (await gameById(db, { gameId, userId: hiddCaptain! })).challenge
          ?.viewerCanNameSide,
      ).toBe(match.hidd.id);
      expect(
        await refusal(gameById(db, { gameId, userId: stranger! })),
      ).toMatchObject({ code: "NOT_FOUND" });
    });
  });

  it("refuses a second accept once a Team has the Game", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);
      const [sami, tariq] = await makeUsers(database, "Sitra", 2);
      const sitra = await makeTeam(database, {
        name: "Sitra Spin",
        sport: "padel",
        userIds: [sami!, tariq!],
      });
      await acceptChallenge(db, {
        challengeId: match.posted.id,
        teamId: match.riffa.id,
        userId: match.proposer.saad,
        now: acceptedAt,
      });

      for (const [teamId, userId] of [
        [sitra.id, sami!],
        [match.riffa.id, match.proposer.rafi],
      ] as const) {
        expect(
          await refusal(
            acceptChallenge(db, {
              challengeId: match.posted.id,
              teamId,
              userId,
              now: acceptedAt,
            }),
          ),
        ).toEqual({ code: "BAD_REQUEST", message: errors.notOpen });
      }
      expect(await database.query.games.findMany()).toHaveLength(1);
      const proposals = await proposalsOf(database, match.posted.id);
      expect(proposals.map((row) => row.teamId)).toEqual([match.riffa.id]);
    });
  });

  it("gives the Game to one of two Teams that accept at once", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);
      const [sami, tariq] = await makeUsers(database, "Sitra", 2);
      const sitra = await makeTeam(database, {
        name: "Sitra Spin",
        sport: "padel",
        userIds: [sami!, tariq!],
      });

      const results = await Promise.allSettled(
        (
          [
            [match.riffa.id, match.proposer.rafi],
            [sitra.id, sami!],
          ] as const
        ).map(([teamId, userId]) =>
          acceptChallenge(db, {
            challengeId: match.posted.id,
            teamId,
            userId,
            now: acceptedAt,
          }),
        ),
      );

      const wonGameIds = results.flatMap((result) =>
        result.status === "fulfilled" ? [result.value.gameId] : [],
      );
      const refusals = results.flatMap((result): unknown[] =>
        result.status === "rejected" ? [result.reason] : [],
      );
      expect(wonGameIds).toHaveLength(1);
      expect(refusals).toEqual([
        expect.objectContaining({
          code: "BAD_REQUEST",
          message: errors.notOpen,
        }),
      ]);
      const gameRows = await database.query.games.findMany();
      expect(gameRows.map((game) => game.id)).toEqual(wonGameIds);
      expect(await proposalsOf(database, match.posted.id)).toHaveLength(1);
      expect(await confirmedNotifications(database)).toHaveLength(3);
    });
  });

  it("refuses a Challenge that takes Proposals, one that is closed, and one past its last hour", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);
      const accept = (challengeId: string, now: Date) =>
        acceptChallenge(db, {
          challengeId,
          teamId: match.riffa.id,
          userId: match.proposer.rafi,
          now,
        });

      expect(
        await refusal(accept(crypto.randomUUID(), acceptedAt)),
      ).toMatchObject({ code: "NOT_FOUND" });
      expect(await refusal(accept(match.challenge.id, acceptedAt))).toEqual({
        code: "BAD_REQUEST",
        message: errors.notPosted,
      });
      expect(
        await refusal(
          accept(match.posted.id, new Date(kickOff.getTime() - HOUR)),
        ),
      ).toEqual({ code: "BAD_REQUEST", message: errors.notOpen });
      await expectNothingWritten(database, match.posted.id);

      await withdrawChallenge(db, {
        challengeId: match.posted.id,
        userId: match.poster.ali,
        now: acceptedAt,
      });
      expect(await refusal(accept(match.posted.id, acceptedAt))).toEqual({
        code: "BAD_REQUEST",
        message: errors.notOpen,
      });
      expect(await database.query.games.findMany()).toHaveLength(0);
    });
  });

  it("accepts up to the last hour before the start", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);

      const { gameId } = await acceptChallenge(db, {
        challengeId: match.posted.id,
        teamId: match.riffa.id,
        userId: match.proposer.rafi,
        now: new Date(kickOff.getTime() - HOUR - 1000),
      });

      expect(gameId).toBeTruthy();
    });
  });

  it("refuses whoever does not act for the accepting Team", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedFootball(database, { sideSize: 5 });
      const [stranger] = await makeUsers(database, "Stranger", 1);
      const accept = (teamId: string, userId: string) =>
        acceptChallenge(db, {
          challengeId: match.posted.id,
          teamId,
          userId,
          now: acceptedAt,
        });

      for (const [teamId, userId] of [
        [match.arad.id, match.aradIds[1]!],
        [match.arad.id, match.hiddIds[0]!],
        [match.arad.id, stranger!],
        [crypto.randomUUID(), match.aradIds[0]!],
      ] as const) {
        expect(await refusal(accept(teamId, userId))).toEqual({
          code: "FORBIDDEN",
          message: errors.notActing,
        });
      }
      await expectNothingWritten(database, match.posted.id);
    });
  });

  it("refuses an Organizer who acts for both tagged Teams, and lets the other Team's Captain accept", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedFootball(database, { sideSize: 5 });
      const [organizer] = await makeUsers(database, "Organizer", 1);
      const [group] = await database
        .insert(groups)
        .values({ name: "Gooz", sport: "football", createdBy: organizer! })
        .returning({ id: groups.id });
      await database
        .update(teams)
        .set({ groupId: group!.id })
        .where(inArray(teams.id, [match.hidd.id, match.arad.id]));
      const accept = (userId: string) =>
        acceptChallenge(db, {
          challengeId: match.posted.id,
          teamId: match.arad.id,
          userId,
          now: acceptedAt,
        });

      expect(await refusal(accept(organizer!))).toEqual({
        code: "FORBIDDEN",
        message: errors.acceptOwnChallenge,
      });
      await expectNothingWritten(database, match.posted.id);

      await accept(match.aradIds[0]!);
      expect(await database.query.games.findMany()).toHaveLength(1);
    });
  });

  it("refuses the posting Team, a Team of another sport, a Team sharing a player and a padel Team short of a player", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database);
      const [nour, lone, ...squad] = await makeUsers(database, "Extra", 7);
      const mixed = await makeTeam(database, {
        name: "Mixed Doubles",
        sport: "padel",
        userIds: [nour!, match.poster.omar],
      });
      const solo = await makeTeam(database, {
        name: "Solo Lobs",
        sport: "padel",
        userIds: [lone!],
      });
      const eleven = await makeTeam(database, {
        name: "Budaiya Eleven",
        sport: "football",
        userIds: squad,
      });
      const accept = (teamId: string, userId: string) =>
        refusal(
          acceptChallenge(db, {
            challengeId: match.posted.id,
            teamId,
            userId,
            now: acceptedAt,
          }),
        );

      expect(await accept(match.seef.id, match.poster.ali)).toEqual({
        code: "BAD_REQUEST",
        message: "Your Team's challenge",
      });
      expect(await accept(eleven.id, squad[0]!)).toEqual({
        code: "BAD_REQUEST",
        message: "You need a padel pair to accept",
      });
      expect(await accept(mixed.id, nour!)).toEqual({
        code: "BAD_REQUEST",
        message: "The two Teams share a player",
      });
      expect(await accept(solo.id, lone!)).toEqual({
        code: "BAD_REQUEST",
        message: "Solo Lobs needs both players",
      });
      await expectNothingWritten(database, match.posted.id);
    });
  });

  it("refuses a Team outside the Level wanted or with no Level, then takes one inside it", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedPadel(database, {
        levelMinTenths: 35,
        levelMaxTenths: 45,
      });
      const [sami, tariq] = await makeUsers(database, "Sitra", 2);
      const sitra = await makeTeam(database, {
        name: "Sitra Spin",
        sport: "padel",
        userIds: [sami!, tariq!],
      });
      await rate(database, [sami!, tariq!], "padel", 1400);
      const accept = (teamId: string, userId: string) =>
        acceptChallenge(db, {
          challengeId: match.posted.id,
          teamId,
          userId,
          now: acceptedAt,
        });

      expect(await refusal(accept(sitra.id, sami!))).toEqual({
        code: "BAD_REQUEST",
        message: "Sitra Spin's Team Level is outside the level wanted",
      });
      expect(
        await refusal(accept(match.riffa.id, match.proposer.rafi)),
      ).toEqual({
        code: "BAD_REQUEST",
        message: "Riffa Rackets has no rated player yet",
      });
      await expectNothingWritten(database, match.posted.id);

      await rate(
        database,
        [match.proposer.rafi, match.proposer.saad],
        "padel",
        2000,
      );
      const { gameId } = await accept(match.riffa.id, match.proposer.rafi);
      expect(await challengeRow(database, match.posted.id)).toMatchObject({
        status: "confirmed",
        gameId,
      });
    });
  });

  it("reads both football Rosters again against the Format", async () => {
    await withDb(async ({ database, db }) => {
      const match = await postedFootball(database, { sideSize: 6, roster: 6 });
      const accept = () =>
        refusal(
          acceptChallenge(db, {
            challengeId: match.posted.id,
            teamId: match.arad.id,
            userId: match.aradIds[0]!,
            now: acceptedAt,
          }),
        );
      const leave = (teamId: string, userId: string) =>
        database
          .delete(teamMembers)
          .where(
            and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)),
          );

      await leave(match.arad.id, match.aradIds[5]!);
      expect(await accept()).toEqual({
        code: "BAD_REQUEST",
        message: "Arad Athletic's Roster is short for 6-a-side",
      });
      await database
        .insert(teamMembers)
        .values({ teamId: match.arad.id, userId: match.aradIds[5]! });
      await leave(match.hidd.id, match.hiddIds[5]!);
      expect(await accept()).toEqual({
        code: "BAD_REQUEST",
        message: "Hidd United's Roster is short for 6-a-side",
      });
      await expectNothingWritten(database, match.posted.id);
      expect(jobs.added).toHaveLength(0);
    });
  });
});
