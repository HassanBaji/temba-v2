import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import {
  groups,
  ratings,
  teamMembers,
  teams,
  user,
} from "@repo/db";

import { ratingText } from "#src/admin/rating-view";
import { loadTeamMatches, teamRecordFromMatches } from "#src/teams/team-record";
import { type db } from "#src/db";
import { adminProcedure } from "#src/trpc";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const RECENT_MATCHES = 20;

export async function loadAdminTeam(database: DbClient, args: { id: string }) {
  const [team] = await database
    .select({
      id: teams.id,
      name: teams.name,
      createdAt: teams.createdAt,
      captainId: teams.createdBy,
      captainName: user.name,
      groupId: groups.id,
      groupName: groups.name,
    })
    .from(teams)
    .innerJoin(user, eq(user.id, teams.createdBy))
    .leftJoin(groups, eq(groups.id, teams.groupId))
    .where(and(eq(teams.id, args.id), eq(teams.sport, "football")));
  if (!team) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such Team" });
  }
  const [roster, byTeam] = await Promise.all([
    database
      .select({
        id: user.id,
        name: user.name,
        position: user.preferredFootballPosition,
        joinedAt: teamMembers.createdAt,
        mu: ratings.mu,
      })
      .from(teamMembers)
      .innerJoin(user, eq(user.id, teamMembers.userId))
      .leftJoin(
        ratings,
        and(eq(ratings.userId, user.id), eq(ratings.sport, "football")),
      )
      .where(eq(teamMembers.teamId, team.id))
      .orderBy(asc(user.name)),
    loadTeamMatches(database, [team.id]),
  ]);
  const matches = byTeam.get(team.id) ?? [];
  return {
    ...team,
    record: teamRecordFromMatches(matches),
    roster: roster.map(({ mu, ...member }) => ({
      ...member,
      isCaptain: member.id === team.captainId,
      rating: mu === null ? null : ratingText("football", mu),
    })),
    matches: matches
      .slice(-RECENT_MATCHES)
      .reverse()
      .map((match) => ({
        id: match.matchId,
        gameId: match.gameId,
        playedAt: match.playedAt,
        venueName: match.venueName,
        opponentName: match.opponentSideName,
        result: match.result,
        goalsFor: match.sets[0]?.us ?? null,
        goalsAgainst: match.sets[0]?.them ?? null,
      })),
  };
}

export const team = adminProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(({ ctx, input }) => loadAdminTeam(ctx.db, input));
