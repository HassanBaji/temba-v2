import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import {
  ACTIVITY_EVENT_TYPE_VALUES,
  activityEvents,
  games,
  groups,
  teams,
  trackingStarts,
  user,
  venues,
  type DbClient,
} from "@repo/db";
import { sportSchema } from "@repo/validators/sport";

import { adminDayInput, ADMIN_PAGE_SIZE } from "#src/admin/sql";
import { betweenDays } from "#src/admin/day";
import { ratingText } from "#src/admin/rating-view";
import { adminProcedure } from "#src/trpc";

export const activityInput = z.object({
  sport: sportSchema.optional(),
  types: z.array(z.enum(ACTIVITY_EVENT_TYPE_VALUES)).max(20).optional(),
  userId: z.string().uuid().optional(),
  groupId: z.string().uuid().optional(),
  from: adminDayInput.optional(),
  to: adminDayInput.optional(),
});

/** The stored time as text, because a `Date` drops the microseconds that order two events. */
const cursorInput = z.object({
  at: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d{1,6})?$/),
  id: z.string().uuid(),
});

/**
 * The activity feed, newest first, paged by key so an event that arrives
 * while someone reads neither repeats nor hides another. Under a sport, a
 * signup shows for the sports the player says they play.
 */
export async function listActivity(
  database: DbClient,
  args: z.infer<typeof activityInput> & {
    cursor?: z.infer<typeof cursorInput>;
    limit: number;
  },
) {
  const at = sql<string>`(${sql`${activityEvents.createdAt}::text`})`;
  const rows = await database
    .select({
      id: activityEvents.id,
      type: activityEvents.type,
      sport: activityEvents.sport,
      createdAt: activityEvents.createdAt,
      at,
      data: activityEvents.data,
      userId: user.id,
      userName: user.name,
      gameId: games.id,
      gameName: games.name,
      gameStart: games.windowStart,
      venueName: venues.name,
      groupId: groups.id,
      groupName: groups.name,
      teamId: teams.id,
      teamName: teams.name,
    })
    .from(activityEvents)
    .leftJoin(user, eq(user.id, activityEvents.userId))
    .leftJoin(games, eq(games.id, activityEvents.gameId))
    .leftJoin(venues, eq(venues.id, games.venueId))
    .leftJoin(groups, eq(groups.id, activityEvents.groupId))
    .leftJoin(teams, eq(teams.id, activityEvents.teamId))
    .where(
      and(
        args.sport
          ? or(
              eq(activityEvents.sport, args.sport),
              and(
                isNull(activityEvents.sport),
                sql`${args.sport} = any(coalesce(${user.sports}::text[], array['padel']))`,
              ),
            )
          : undefined,
        args.types?.length
          ? inArray(activityEvents.type, args.types)
          : undefined,
        args.userId ? eq(activityEvents.userId, args.userId) : undefined,
        args.groupId ? eq(activityEvents.groupId, args.groupId) : undefined,
        betweenDays(activityEvents.createdAt, args.from, args.to),
        args.cursor
          ? sql`(${activityEvents.createdAt}, ${activityEvents.id}) < (${args.cursor.at}::timestamp, ${args.cursor.id}::uuid)`
          : undefined,
      ),
    )
    .orderBy(desc(activityEvents.createdAt), desc(activityEvents.id))
    .limit(args.limit + 1);

  const page = rows.slice(0, args.limit);
  const last = page.at(-1);
  return {
    items: page.map(({ at: _at, data, ...row }) => {
      const { muBefore, muAfter, ...rest } = data;
      const shown = (mu: number | null | undefined) =>
        row.sport && mu != null ? ratingText(row.sport, mu) : null;
      return {
        ...row,
        data: rest,
        ratingBefore: shown(muBefore),
        ratingAfter: shown(muAfter),
      };
    }),
    nextCursor:
      rows.length > args.limit && last ? { at: last.at, id: last.id } : null,
  };
}

export const activity = adminProcedure
  .input(activityInput.extend({ cursor: cursorInput.nullish() }))
  .query(async ({ ctx, input: { cursor, ...input } }) => {
    const [feed, log] = await Promise.all([
      listActivity(ctx.db, {
        ...input,
        cursor: cursor ?? undefined,
        limit: ADMIN_PAGE_SIZE,
      }),
      ctx.db.query.trackingStarts.findFirst({
        where: eq(trackingStarts.key, "activity_log"),
      }),
    ]);
    return { ...feed, trackedSince: log?.startedAt ?? null };
  });
