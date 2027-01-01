import { and, eq, ilike, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import {
  activityEvents,
  games,
  groups as groupsTable,
  user,
  type DbClient,
} from "@repo/db";

import {
  adminPageInput,
  gameWasPlayed,
  groupSport,
  instant,
  pageSlice,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { groupIsVerified } from "#src/groups/group-is-verified";
import { containsPattern } from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

/** Games a week is the average over this many weeks, or the Group's whole life when it is younger. */
export const GAMES_PER_WEEK_OVER = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const QUIET_AFTER_MS = 2 * WEEK_MS;

export const GROUP_SORTS = [
  "name",
  "members",
  "gamesPerWeek",
  "lastActivity",
  "created",
] as const;

export const groupsInput = z.object({
  ...adminPageInput,
  q: z.string().trim().max(100).optional(),
  status: z.enum(["verified", "unverified", "quiet", "deleted"]).optional(),
  sort: z.enum(GROUP_SORTS).default("lastActivity"),
});

export function groupNumbers(now: Date) {
  const played = sql`select count(*) from ${games} where ${games.groupId} = ${groupsTable.id}
    and ${games.windowStart} >= ${instant(new Date(now.getTime() - GAMES_PER_WEEK_OVER * WEEK_MS))}
    and ${gameWasPlayed(now)}`;
  const weeks = sql`least(${GAMES_PER_WEEK_OVER}::numeric, greatest(1,
    extract(epoch from ${instant(now)} - ${groupsTable.createdAt}) / ${WEEK_MS / 1000}))`;
  return {
    members:
      sql<number>`(${sql`select count(*) from group_members gm where gm.group_id = ${groupsTable.id}`})`.mapWith(
        Number,
      ),
    gamesPerWeek: sql<number>`round((${played}) / ${weeks}, 1)`.mapWith(Number),
    lastActivityAt:
      sql<Date | null>`(${sql`select max(e.created_at) from activity_events e where e.group_id = ${groupsTable.id}`})`.mapWith(
        activityEvents.createdAt,
      ),
    lastGameAt: lastGroupGameAt,
  };
}

/** The latest Game that was not called off, one still to come included. */
const lastGroupGameAt: SQL<Date | null> =
  sql<Date | null>`(${sql`select max(g.window_start) from games g where g.group_id = ${groupsTable.id} and g.cancelled_at is null`})`.mapWith(
    games.windowStart,
  );

export async function listAdminGroups(
  database: DbClient,
  args: Omit<z.infer<typeof groupsInput>, "page"> & AdminSlice & { now?: Date },
) {
  const now = args.now ?? new Date();
  const numbers = groupNumbers(now);
  const verified = sql`(${groupsTable.verifiedAt} is not null or ${groupsTable.venueId} is not null)`;
  const where = and(
    args.status === "deleted"
      ? isNotNull(groupsTable.deletedAt)
      : isNull(groupsTable.deletedAt),
    args.sport ? sql`${groupSport} = ${args.sport}` : undefined,
    args.q ? ilike(groupsTable.name, containsPattern(args.q)) : undefined,
    args.status === "verified" ? verified : undefined,
    args.status === "unverified" ? sql`not ${verified}` : undefined,
    args.status === "quiet"
      ? sql`${lastGroupGameAt} <= ${instant(new Date(now.getTime() - QUIET_AFTER_MS))}`
      : undefined,
  );
  const column = {
    name: sql`lower(${groupsTable.name})`,
    members: numbers.members,
    gamesPerWeek: numbers.gamesPerWeek,
    lastActivity: numbers.lastActivityAt,
    created: groupsTable.createdAt,
  }[args.sort];

  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: groupsTable.id,
        name: groupsTable.name,
        sport: groupSport,
        verifiedAt: groupsTable.verifiedAt,
        venueId: groupsTable.venueId,
        createdAt: groupsTable.createdAt,
        deletedAt: groupsTable.deletedAt,
        ownerId: user.id,
        ownerName: user.name,
        ...numbers,
      })
      .from(groupsTable)
      .innerJoin(user, eq(user.id, groupsTable.createdBy))
      .where(where)
      .orderBy(sorted(column, args.dir), groupsTable.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(groupsTable)
      .where(where),
  ]);
  return {
    total: count?.total ?? 0,
    rows: rows.map(({ verifiedAt, venueId, ...row }) => ({
      ...row,
      verified: groupIsVerified({ verifiedAt, venueId }),
    })),
  };
}

export const groups = adminProcedure
  .input(groupsInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listAdminGroups(ctx.db, { ...input, ...pageSlice(page) }),
  );
