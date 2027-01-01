import { and, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";

import { games, venues as venuesTable, type DbClient } from "@repo/db";

import {
  adminPageInput,
  bahrainTime,
  countWhere,
  gameWasPlayed,
  instant,
  pageSlice,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { containsPattern } from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

export const venuesInput = z.object({
  ...adminPageInput,
  q: z.string().trim().max(100).optional(),
  sort: z
    .enum(["name", "hosted", "recent", "upcoming", "lastGame"])
    .default("hosted"),
});

/**
 * Venues by the Games Temba players held there. The busiest day and hour come
 * from played Games by their start in Bahrain. Bookings made outside Temba
 * are unknown to it.
 */
export async function listAdminVenues(
  database: DbClient,
  args: Omit<z.infer<typeof venuesInput>, "page"> & AdminSlice & { now?: Date },
) {
  const now = args.now ?? new Date();
  const played = gameWasPlayed(now);
  const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const numbers = database
    .select({
      venueId: games.venueId,
      hosted: countWhere(played).as("hosted"),
      recent: countWhere(
        sql`${played} and ${games.windowStart} >= ${instant(monthAgo)}`,
      ).as("recent"),
      upcoming: countWhere(
        sql`${games.cancelledAt} is null and ${games.windowStart} > ${instant(now)}`,
      ).as("upcoming"),
      lastGameAt:
        sql<Date | null>`max(${games.windowStart}) filter (where ${played})`
          .mapWith(games.windowStart)
          .as("last_game_at"),
      busiestDay: sql<
        number | null
      >`(mode() within group (order by extract(dow from ${bahrainTime(games.windowStart)})) filter (where ${played}))::int`.as(
        "busiest_day",
      ),
      busiestHour: sql<
        number | null
      >`(mode() within group (order by extract(hour from ${bahrainTime(games.windowStart)})) filter (where ${played}))::int`.as(
        "busiest_hour",
      ),
    })
    .from(games)
    .where(args.sport ? eq(games.sport, args.sport) : undefined)
    .groupBy(games.venueId)
    .as("numbers");
  const pattern = args.q ? containsPattern(args.q) : null;
  const where = and(
    args.sport
      ? sql`${args.sport} = any(${venuesTable.sports}::text[])`
      : undefined,
    pattern
      ? or(ilike(venuesTable.name, pattern), ilike(venuesTable.city, pattern))
      : undefined,
  );
  const hosted = sql<number>`coalesce(${numbers.hosted}, 0)`.mapWith(Number);
  const recent = sql<number>`coalesce(${numbers.recent}, 0)`.mapWith(Number);
  const upcoming = sql<number>`coalesce(${numbers.upcoming}, 0)`.mapWith(
    Number,
  );
  const column = {
    name: sql`lower(${venuesTable.name})`,
    hosted,
    recent,
    upcoming,
    lastGame: sql`${numbers.lastGameAt}`,
  }[args.sort];

  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: venuesTable.id,
        name: venuesTable.name,
        city: venuesTable.city,
        sports: venuesTable.sports,
        hosted,
        recent,
        upcoming,
        lastGameAt: numbers.lastGameAt,
        busiestDay: numbers.busiestDay,
        busiestHour: numbers.busiestHour,
      })
      .from(venuesTable)
      .leftJoin(numbers, eq(numbers.venueId, venuesTable.id))
      .where(where)
      .orderBy(sorted(column, args.dir), venuesTable.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(venuesTable)
      .where(where),
  ]);
  return { total: count?.total ?? 0, rows };
}

export const venues = adminProcedure
  .input(venuesInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listAdminVenues(ctx.db, { ...input, ...pageSlice(page) }),
  );
