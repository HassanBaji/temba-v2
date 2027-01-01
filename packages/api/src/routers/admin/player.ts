import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import {
  games,
  groupMembers,
  groups,
  groupTierPoints,
  ratings,
  teamMembers,
  teams,
  user,
  userActiveDays,
} from "@repo/db";
import type { CoinKind } from "@repo/domain/marks";
import { SPORTS, type Sport } from "@repo/domain/sport";

import { maskPhone } from "#src/admin/mask-phone";
import { ratingText } from "#src/admin/rating-view";
import {
  gameWasPlayed,
  groupSport,
  playedGameCount,
  signedUpAt,
} from "#src/admin/sql";
import { groupIsVerified } from "#src/groups/group-is-verified";
import { loadReceivedCoins } from "#src/marks/received-coins";
import { type db } from "#src/db";
import { adminProcedure } from "#src/trpc";

import { lastActiveAt, playerStatus } from "./players";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * One player: profile with the phone number masked, each sport's rating on
 * its own, Groups with their read-only Group Tier, Teams and Marks. Marks the
 * player hides from others are counted here too.
 */
export async function loadAdminPlayer(
  database: DbClient,
  args: { id: string; now?: Date },
) {
  const now = args.now ?? new Date();
  const [profile] = await database
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      sports: user.sports,
      status: playerStatus,
      suspendedAt: user.suspendedAt,
      joinedAt: sql<Date>`${signedUpAt}`.mapWith(user.createdAt),
      lastActiveAt: lastActiveAt(now),
      lastOpenedAt:
        sql<Date | null>`(${sql`select max(d.last_seen_at) from user_active_days d where d.user_id = ${user.id}`})`.mapWith(
          userActiveDays.lastSeenAt,
        ),
      lastPlayedAt:
        sql<Date | null>`(${sql`select max(games.window_start) from game_players gp join games on games.id = gp.game_id
        where gp.user_id = ${user.id} and ${gameWasPlayed(now)}`})`.mapWith(
          games.windowStart,
        ),
      footballGames: playedGameCount(user.id, "football"),
      padelGames: playedGameCount(user.id, "padel"),
      homeArea: user.homeArea,
      nationality: user.nationality,
      preferredPosition: user.preferredPosition,
      preferredFootballPosition: user.preferredFootballPosition,
      locale: user.locale,
    })
    .from(user)
    .where(eq(user.id, args.id));
  if (!profile) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such player" });
  }

  const [ratingRows, groupRows, teamRows, coins] = await Promise.all([
    database.query.ratings.findMany({ where: eq(ratings.userId, args.id) }),
    database
      .select({
        id: groups.id,
        name: groups.name,
        sport: groupSport,
        role: groupMembers.role,
        ownerId: groups.createdBy,
        verifiedAt: groups.verifiedAt,
        venueId: groups.venueId,
        joinedAt: groupMembers.createdAt,
        tierPoints: groupTierPoints.points,
        tierBand: groupTierPoints.band,
      })
      .from(groupMembers)
      .innerJoin(groups, eq(groups.id, groupMembers.groupId))
      .leftJoin(
        groupTierPoints,
        and(
          eq(groupTierPoints.groupId, groups.id),
          eq(groupTierPoints.userId, groupMembers.userId),
        ),
      )
      .where(and(eq(groupMembers.userId, args.id), isNull(groups.deletedAt)))
      .orderBy(desc(groupMembers.createdAt)),
    database
      .select({
        id: teams.id,
        name: teams.name,
        sport: teams.sport,
        captainId: teams.createdBy,
      })
      .from(teamMembers)
      .innerJoin(teams, eq(teams.id, teamMembers.teamId))
      .where(eq(teamMembers.userId, args.id))
      .orderBy(asc(teams.name)),
    loadReceivedCoins(database, { userId: args.id }),
  ]);

  const perSport = <T>(of: (sport: Sport) => T) =>
    Object.fromEntries(SPORTS.map((sport) => [sport, of(sport)])) as Record<
      Sport,
      T
    >;
  const { phoneNumber, ...shown } = profile;
  return {
    ...shown,
    phoneMasked: maskPhone(phoneNumber),
    ratings: perSport((sport) => {
      const row = ratingRows.find((item) => item.sport === sport);
      return row
        ? { text: ratingText(sport, row.mu), lastRatedAt: row.lastRatedAt }
        : null;
    }),
    groups: groupRows.map(({ ownerId, verifiedAt, venueId, ...row }) => ({
      ...row,
      role: ownerId === args.id ? ("owner" as const) : row.role,
      verified: groupIsVerified({ verifiedAt, venueId }),
    })),
    teams: teamRows.map(({ captainId, ...row }) => ({
      ...row,
      isCaptain: captainId === args.id,
    })),
    marks: perSport((sport) => {
      const counts = new Map<CoinKind, number>();
      for (const coin of coins) {
        if (coin.sport === sport) {
          counts.set(coin.kind, (counts.get(coin.kind) ?? 0) + 1);
        }
      }
      return [...counts]
        .map(([kind, count]) => ({ kind, count }))
        .sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
    }),
  };
}

export const player = adminProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(({ ctx, input }) => loadAdminPlayer(ctx.db, input));
