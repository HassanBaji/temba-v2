import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import {
  groupJoinRequests,
  groupMembers,
  groups,
  groupTierPoints,
  ratings,
  user,
  venues,
  type DbClient,
} from "@repo/db";

import { ratingText } from "#src/admin/rating-view";
import { groupSport } from "#src/admin/sql";
import { groupIsVerified } from "#src/groups/group-is-verified";
import { adminProcedure } from "#src/trpc";

import { groupNumbers } from "./groups";

/** One Group with every member. Group Tiers belong to its Organizers, so they are only read here. */
export async function loadAdminGroup(
  database: DbClient,
  args: { id: string; now?: Date },
) {
  const [row] = await database
    .select({
      id: groups.id,
      name: groups.name,
      description: groups.description,
      sport: groupSport,
      type: groups.type,
      requiresApproval: groups.requiresApproval,
      verifiedAt: groups.verifiedAt,
      createdAt: groups.createdAt,
      deletedAt: groups.deletedAt,
      ownerId: groups.createdBy,
      venueId: venues.id,
      venueName: venues.name,
      pendingRequests:
        sql<number>`(${sql`select count(*) from ${groupJoinRequests}
        where ${groupJoinRequests.groupId} = ${groups.id} and ${groupJoinRequests.status} = 'pending'`})`.mapWith(
          Number,
        ),
      ...groupNumbers(args.now ?? new Date()),
    })
    .from(groups)
    .leftJoin(venues, eq(venues.id, groups.venueId))
    .where(eq(groups.id, args.id));
  if (!row) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such Group" });
  }
  const { ownerId, venueId, venueName, members: memberCount, ...group } = row;

  const memberRows = await database
    .select({
      id: user.id,
      name: user.name,
      role: groupMembers.role,
      joinedAt: groupMembers.createdAt,
      mu: ratings.mu,
      tierPoints: groupTierPoints.points,
      tierBand: groupTierPoints.band,
      tierGames: groupTierPoints.gamesCounted,
    })
    .from(groupMembers)
    .innerJoin(user, eq(user.id, groupMembers.userId))
    .leftJoin(
      ratings,
      and(eq(ratings.userId, user.id), eq(ratings.sport, group.sport)),
    )
    .leftJoin(
      groupTierPoints,
      and(
        eq(groupTierPoints.groupId, groupMembers.groupId),
        eq(groupTierPoints.userId, user.id),
      ),
    )
    .where(eq(groupMembers.groupId, args.id))
    .orderBy(
      desc(eq(user.id, ownerId)),
      desc(groupMembers.role),
      sql`${groupTierPoints.points} desc nulls last`,
      user.name,
    );

  return {
    ...group,
    memberCount,
    verified: groupIsVerified({ verifiedAt: group.verifiedAt, venueId }),
    venue: venueId ? { id: venueId, name: venueName } : null,
    members: memberRows.map(({ mu, ...member }) => ({
      ...member,
      role: member.id === ownerId ? ("owner" as const) : member.role,
      rating: mu === null ? null : ratingText(group.sport, mu),
    })),
  };
}

export const group = adminProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(({ ctx, input }) => loadAdminGroup(ctx.db, input));
