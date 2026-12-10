import type { DbClient } from "@repo/db";
import {
  and,
  asc,
  count,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
} from "drizzle-orm";
import { z } from "zod";

import {
  challengeRequests,
  challenges,
  teamMemberInvites,
  teamMembers,
  teams,
  user,
  venues,
} from "@repo/db";
import { isChallengeOpen } from "@repo/domain/challenge-clock";
import {
  challengeRequestState,
  challengeRequestTerms,
  isRequestWithTemba,
  type ChallengeRequestState,
} from "@repo/domain/challenge-request";
import type { MaidanHubInput } from "@repo/domain/maidan";
import type { Sport } from "@repo/domain/sport";
import { teamRosterRule } from "@repo/domain/team-roster";
import type { Locale } from "@repo/i18n/locale";
import { sportSchema } from "@repo/validators/sport";

import { isOperatorPublicMetadata } from "#src/auth/require-operator";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { WITH_TEMBA_STATUSES } from "#src/challenge-requests/live-requests";
import { loadTeamDisplayNames } from "#src/challenges/challenge-proposals";
import { listRush } from "#src/routers/maidan/listRush";
import { teamsUserActsFor } from "#src/teams/acts-for-team";
import { teamDisplayName } from "#src/teams/helpers/team-display-name";
import { protectedProcedure } from "#src/trpc";

/** What an Operator has to act on: a suggestion waits for the Team instead. */
const WAITING_FOR_TEMBA: readonly ChallengeRequestState[] = [
  "requested",
  "booking",
];

const REQUEST_TERMS = {
  status: challengeRequests.status,
  venueId: challengeRequests.venueId,
  startsAt: challengeRequests.startsAt,
  suggestedVenueId: challengeRequests.suggestedVenueId,
  suggestedStartsAt: challengeRequests.suggestedStartsAt,
  suggestionAcceptedAt: challengeRequests.suggestionAcceptedAt,
};

function memberTeamsOfSport(database: DbClient, userId: string, sport: Sport) {
  return database
    .select({ id: teams.id, name: teams.name })
    .from(teamMembers)
    .innerJoin(teams, eq(teams.id, teamMembers.teamId))
    .where(and(eq(teamMembers.userId, userId), eq(teams.sport, sport)))
    .orderBy(asc(teams.createdAt), asc(teams.id));
}

function rosterOf(database: DbClient, teamId: string) {
  return database
    .select({ userId: teamMembers.userId, name: user.name })
    .from(teamMembers)
    .innerJoin(user, eq(user.id, teamMembers.userId))
    .where(eq(teamMembers.teamId, teamId))
    .orderBy(asc(teamMembers.createdAt));
}

/** Of these Teams, how many have the players it takes to ask for a game. */
async function completeTeamCount(
  database: DbClient,
  teamIds: readonly string[],
  sport: Sport,
) {
  if (teamIds.length === 0) {
    return 0;
  }
  const rows = await database
    .select({ teamId: teamMembers.teamId, count: count() })
    .from(teamMembers)
    .where(inArray(teamMembers.teamId, [...teamIds]))
    .groupBy(teamMembers.teamId);
  const { completeAt } = teamRosterRule(sport);
  return rows.filter((row) => row.count >= completeAt).length;
}

async function pendingInviteCount(
  database: DbClient,
  userId: string,
  sport: Sport,
) {
  const [row] = await database
    .select({ count: count() })
    .from(teamMemberInvites)
    .innerJoin(teams, eq(teams.id, teamMemberInvites.teamId))
    .where(
      and(
        eq(teamMemberInvites.userId, userId),
        isNull(teamMemberInvites.acceptedAt),
        isNull(teamMemberInvites.revokedAt),
        eq(teams.sport, sport),
      ),
    );
  return row?.count ?? 0;
}

async function openVersusCount(
  database: DbClient,
  sport: Sport,
  exceptTeamIds: readonly string[],
  now: Date,
) {
  const [row] = await database
    .select({ count: count() })
    .from(challenges)
    .where(
      and(
        eq(challenges.sport, sport),
        eq(challenges.status, "open"),
        isNotNull(challenges.startsAt),
        gt(challenges.expiresAt, now),
        exceptTeamIds.length > 0
          ? notInArray(challenges.teamId, [...exceptTeamIds])
          : undefined,
      ),
    );
  return row?.count ?? 0;
}

/**
 * The requests of the Teams the viewer acts for: how many are live (with
 * Temba, or posted with the Challenge still open), how many carry a
 * suggestion to answer, and the suggestion that has waited longest.
 */
async function teamRequests(
  database: DbClient,
  teamIds: readonly string[],
  now: Date,
) {
  if (teamIds.length === 0) {
    return { live: 0, needsAnswer: 0, suggestion: null };
  }
  const rows = await database
    .select({
      ...REQUEST_TERMS,
      id: challengeRequests.id,
      teamId: challengeRequests.teamId,
      suggestedAt: challengeRequests.suggestedAt,
      createdAt: challengeRequests.createdAt,
      challengeStatus: challenges.status,
      challengeExpiresAt: challenges.expiresAt,
    })
    .from(challengeRequests)
    .leftJoin(challenges, eq(challenges.id, challengeRequests.challengeId))
    .where(
      and(
        inArray(challengeRequests.teamId, [...teamIds]),
        or(
          inArray(challengeRequests.status, WITH_TEMBA_STATUSES),
          and(
            eq(challengeRequests.status, "posted"),
            eq(challenges.status, "open"),
          ),
        ),
      ),
    )
    .orderBy(asc(challengeRequests.createdAt), asc(challengeRequests.id));
  const read = rows.map((row) => ({
    row,
    state: challengeRequestState(row, now),
  }));
  const live = read.filter(({ row, state }) =>
    state === "posted"
      ? row.challengeStatus != null &&
        row.challengeExpiresAt != null &&
        isChallengeOpen(
          { status: row.challengeStatus, expiresAt: row.challengeExpiresAt },
          now,
        )
      : isRequestWithTemba(state),
  );
  const suggested = read
    .filter(({ state }) => state === "suggested")
    .map(({ row }) => row)
    .sort(
      (a, b) =>
        (a.suggestedAt ?? a.createdAt).getTime() -
        (b.suggestedAt ?? b.createdAt).getTime(),
    );
  const [oldest] = suggested;
  if (!oldest) {
    return { live: live.length, needsAnswer: 0, suggestion: null };
  }
  const terms = challengeRequestTerms(oldest);
  const [venue, teamNames] = await Promise.all([
    database.query.venues.findFirst({
      where: eq(venues.id, terms.venueId),
      columns: { name: true },
    }),
    loadTeamDisplayNames(database, [oldest.teamId]),
  ]);
  return {
    live: live.length,
    needsAnswer: suggested.length,
    suggestion: {
      requestId: oldest.id,
      startsAt: terms.startsAt,
      venueName: venue?.name ?? "",
      teamName: teamNames.get(oldest.teamId) ?? teamDisplayName(null, []),
    },
  };
}

async function requestsWaitingForTemba(database: DbClient, now: Date) {
  const rows = await database
    .select(REQUEST_TERMS)
    .from(challengeRequests)
    .where(inArray(challengeRequests.status, [...WAITING_FOR_TEMBA]));
  return rows.filter((row) =>
    WAITING_FOR_TEMBA.includes(challengeRequestState(row, now)),
  ).length;
}

/**
 * The Maidan hub for one sport, as `maidanHubView` reads it. Team: the
 * viewer's Teams of the sport (on the Roster, or acted for), the oldest one
 * they act for, else the oldest they are on, how many of the Teams they act
 * for can ask for a game, and their pending Team invites. Play: the open
 * posted Challenges of other Teams, and the Rush games still to start that
 * the viewer can take a seat in, with the soonest. Requests: of the Teams the
 * viewer acts for. Operators also get the count of requests
 * waiting for Temba, across both sports.
 */
export async function maidanHub(
  database: DbClient,
  args: {
    userId: string;
    sport: Sport;
    isOperator: boolean;
    now?: Date;
    locale?: Locale;
  },
) {
  const now = args.now ?? new Date();
  const { userId, sport } = args;
  const [acting, memberTeams] = await Promise.all([
    teamsUserActsFor(database, userId),
    memberTeamsOfSport(database, userId, sport),
  ]);
  const actingTeams = acting.filter((team) => team.sport === sport);
  const actingIds = actingTeams.map((team) => team.id);
  const teamIds = [
    ...new Set([...actingIds, ...memberTeams.map((team) => team.id)]),
  ];
  const primary = actingTeams[0] ?? memberTeams[0] ?? null;

  const [
    roster,
    askingCount,
    pendingInvites,
    versusOpen,
    rush,
    requests,
    waiting,
  ] = await Promise.all([
    primary ? rosterOf(database, primary.id) : [],
    completeTeamCount(database, actingIds, sport),
    pendingInviteCount(database, userId, sport),
    openVersusCount(database, sport, teamIds, now),
    listRush(database, { userId, sport, now, locale: args.locale }),
    teamRequests(database, actingIds, now),
    args.isOperator ? requestsWaitingForTemba(database, now) : null,
  ]);

  const openRush = rush.filter(
    (game) =>
      game.startTime.getTime() > now.getTime() &&
      game.registrationStatus === "open" &&
      !game.isRegistered &&
      !game.isSeated &&
      !game.isWaitlisted &&
      (game.playersAllowed == null ||
        game.registeredUserCount < game.playersAllowed),
  );
  const [nextRush] = openRush;

  return {
    sport,
    team: {
      count: teamIds.length,
      primary: primary
        ? {
            id: primary.id,
            displayName: teamDisplayName(
              primary.name,
              roster.map((member) => member.name),
            ),
            rosterCount: roster.length,
            rosterMax: teamRosterRule(sport).max,
            otherMemberNames: roster
              .filter((member) => member.userId !== userId)
              .map((member) => member.name),
            viewerActs: actingIds.includes(primary.id),
          }
        : null,
      actingCount: actingIds.length,
      askingCount,
      pendingInvites,
    },
    play: {
      versusOpen,
      rushOpen: openRush.length,
      nextRush: nextRush
        ? {
            gameId: nextRush.id,
            startsAt: nextRush.startTime,
            seatsLeft:
              nextRush.playersAllowed == null
                ? null
                : Math.max(
                    0,
                    nextRush.playersAllowed - nextRush.registeredUserCount,
                  ),
          }
        : null,
    },
    requests,
    operator: waiting == null ? null : { waiting },
  } satisfies MaidanHubInput;
}

/**
 * Clerk decides who is an Operator; `user.is_operator` only finds them
 * (ADR-0081). Reading the copy first keeps the Clerk read off the hub of
 * every player who is not one.
 */
export async function hubViewerIsOperator(
  appUser: { isOperator: boolean },
  getPublicMetadata: () => Promise<Record<string, unknown> | undefined>,
) {
  return (
    appUser.isOperator && isOperatorPublicMetadata(await getPublicMetadata())
  );
}

export const hubProcedure = protectedProcedure
  .input(z.object({ sport: sportSchema }))
  .query(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return maidanHub(ctx.db, {
      userId: appUser.id,
      sport: input.sport,
      isOperator: await hubViewerIsOperator(appUser, ctx.getPublicMetadata),
      locale: ctx.locale,
    });
  });
