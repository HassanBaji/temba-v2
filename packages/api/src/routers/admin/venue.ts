import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { games, venues, type DbClient } from "@repo/db";
import type { Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";

import {
  bahrainTime,
  countWhere,
  gameWasPlayed,
  instant,
} from "#src/admin/sql";
import { adminProcedure } from "#src/trpc";

/** One Venue, with its played Games by day of the week (0 is Sunday) and hour in Bahrain. */
export async function loadAdminVenue(
  database: DbClient,
  args: { id: string; sport?: Sport; now?: Date },
) {
  const now = args.now ?? new Date();
  const venue = await database.query.venues.findFirst({
    where: eq(venues.id, args.id),
    columns: { id: true, name: true, city: true, sports: true },
  });
  if (!venue) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such Venue" });
  }
  const here = and(
    eq(games.venueId, venue.id),
    args.sport ? eq(games.sport, args.sport) : undefined,
  );
  const start = bahrainTime(games.windowStart);
  const [[numbers], hours] = await Promise.all([
    database
      .select({
        hosted: countWhere(gameWasPlayed(now)),
        upcoming: countWhere(
          sql`${games.cancelledAt} is null and ${games.windowStart} > ${instant(now)}`,
        ),
        cancelled: countWhere(sql`${games.cancelledAt} is not null`),
      })
      .from(games)
      .where(here),
    database
      .select({
        day: sql<number>`extract(dow from ${start})::int`.mapWith(Number),
        hour: sql<number>`extract(hour from ${start})::int`.mapWith(Number),
        count: sql<number>`count(*)`.mapWith(Number),
      })
      .from(games)
      .where(and(here, gameWasPlayed(now)))
      .groupBy(sql`1`, sql`2`),
  ]);
  return {
    ...venue,
    hosted: numbers?.hosted ?? 0,
    upcoming: numbers?.upcoming ?? 0,
    cancelled: numbers?.cancelled ?? 0,
    hours,
  };
}

export const venue = adminProcedure
  .input(z.object({ id: z.string().uuid(), sport: sportSchema.optional() }))
  .query(({ ctx, input }) => loadAdminVenue(ctx.db, input));
