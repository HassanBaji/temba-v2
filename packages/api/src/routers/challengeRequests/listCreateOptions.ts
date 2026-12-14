import { inArray } from "drizzle-orm";

import { teamMembers, teams } from "@repo/db";
import { CHALLENGE_CARD_TILES } from "@repo/domain/challenge-card";
import { CHALLENGE_DEFAULT_DURATION_MINUTES } from "@repo/domain/challenge-form";
import {
  CHALLENGE_REQUEST_LIVE_CAP,
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  CHALLENGE_REQUEST_MIN_LEAD_HOURS,
} from "@repo/domain/challenge-request";
import { formatsPlayable, teamRosterRule } from "@repo/domain/team-roster";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { loadLiveRequestCounts } from "#src/challenge-requests/live-requests";
import { loadTeamDisplayNames } from "#src/challenges/challenge-proposals";
import { liveVenuesOfferingSport } from "#src/challenges/venues-for-sport";
import { type db } from "#src/db";
import { teamsUserActsFor } from "#src/teams/acts-for-team";
import { teamDisplayName } from "#src/teams/helpers/team-display-name";
import { loadTeamLevels } from "#src/teams/team-level";
import {
  loadTeamMatches,
  teamRecordFromMatches,
  type TeamMatch,
} from "#src/teams/team-record";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

/** Each opponent Team once, with its last Match against this Team; most recent first. */
function lastMatchByOpponent(teamMatches: readonly TeamMatch[]) {
  const last = new Map<string, TeamMatch>();
  for (const match of teamMatches) {
    if (match.opponentTeamId) {
      last.set(match.opponentTeamId, match);
    }
  }
  return [...last.values()].sort(
    (a, b) => b.playedAt.getTime() - a.playedAt.getTime(),
  );
}

/**
 * For the request form: the viewer's Teams that may ask (padel with both
 * players, football with a Roster of five or more, listing the Formats it can
 * field), each with how many live requests and open posted Challenges it
 * holds and whether it is under the cap, the Venues offering each sport, the
 * default Game length and the rule numbers. Each Team carries what its review
 * card shows, and the Teams it has played, which a Rematch names and is
 * pre-filled from: the last Game's Side size and Venue, and the opponent's
 * Team Level.
 */
export async function listRequestCreateOptions(
  database: DbClient,
  args: { userId: string; now?: Date },
) {
  const now = args.now ?? new Date();
  const acting = await teamsUserActsFor(database, args.userId);
  const teamIds = acting.map((team) => team.id);
  const members =
    teamIds.length === 0
      ? []
      : await database.query.teamMembers.findMany({
          where: inArray(teamMembers.teamId, teamIds),
          columns: { teamId: true },
          with: { user: { columns: { id: true, name: true, image: true } } },
          orderBy: (table, { asc }) => [asc(table.createdAt)],
        });
  const requestable = acting.filter(
    (team) =>
      members.filter((member) => member.teamId === team.id).length >=
      teamRosterRule(team.sport).completeAt,
  );
  const requestableIds = requestable.map((team) => team.id);
  const [levels, matches, liveCounts, padelVenues, footballVenues] =
    await Promise.all([
      loadTeamLevels(database, requestable),
      loadTeamMatches(database, requestableIds),
      loadLiveRequestCounts(database, requestableIds, now),
      liveVenuesOfferingSport(database, "padel"),
      liveVenuesOfferingSport(database, "football"),
    ]);
  const opponentIds = [
    ...new Set(
      [...matches.values()].flatMap((list) =>
        list.flatMap((match) =>
          match.opponentTeamId ? [match.opponentTeamId] : [],
        ),
      ),
    ),
  ];
  const opponentRows =
    opponentIds.length === 0
      ? []
      : await database.query.teams.findMany({
          where: inArray(teams.id, opponentIds),
          columns: { id: true, sport: true },
        });
  const [opponentNames, opponentLevels] = await Promise.all([
    loadTeamDisplayNames(database, opponentIds),
    loadTeamLevels(database, opponentRows),
  ]);
  const playedTeams = (team: (typeof requestable)[number]) =>
    lastMatchByOpponent(matches.get(team.id) ?? []).flatMap((match) => {
      const opponent = opponentRows.find(
        (row) => row.id === match.opponentTeamId,
      );
      if (opponent?.sport !== team.sport) {
        return [];
      }
      return [
        {
          id: opponent.id,
          displayName: opponentNames.get(opponent.id) ?? null,
          teamLevel: opponentLevels.get(opponent.id) ?? null,
          lastGame: {
            playedAt: match.playedAt,
            sideSize: match.sideSize,
            venueId: match.venueId,
          },
        },
      ];
    });

  return {
    teams: requestable.map((team) => {
      const roster = members.filter((member) => member.teamId === team.id);
      const liveCount = liveCounts.get(team.id) ?? 0;
      return {
        id: team.id,
        displayName: teamDisplayName(
          team.name,
          roster.map((member) => member.user.name),
        ),
        sport: team.sport,
        rosterCount: roster.length,
        formatsPlayable:
          team.sport === "football" ? formatsPlayable(roster.length) : [],
        members: roster.slice(0, CHALLENGE_CARD_TILES).map((member) => ({
          userId: member.user.id,
          name: member.user.name,
          image: member.user.image,
          isViewer: member.user.id === args.userId,
        })),
        teamLevel: levels.get(team.id) ?? null,
        record: teamRecordFromMatches(matches.get(team.id) ?? []),
        playedTeams: playedTeams(team),
        liveCount,
        canRequest: liveCount < CHALLENGE_REQUEST_LIVE_CAP,
      };
    }),
    venues: { padel: padelVenues, football: footballVenues },
    defaultDurationMinutes: CHALLENGE_DEFAULT_DURATION_MINUTES,
    liveCap: CHALLENGE_REQUEST_LIVE_CAP,
    minLeadHours: CHALLENGE_REQUEST_MIN_LEAD_HOURS,
    maxDaysAhead: CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  };
}

export const listCreateOptionsProcedure = protectedProcedure.query(
  async ({ ctx }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return listRequestCreateOptions(ctx.db, { userId: appUser.id });
  },
);
