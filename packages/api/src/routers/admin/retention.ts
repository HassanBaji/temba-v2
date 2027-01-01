import { and, eq, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import {
  gamePlayers,
  games,
  trackingStarts,
  user,
  type DbClient,
} from "@repo/db";
import {
  addProductDays,
  productDayKey,
  zonedParts,
} from "@repo/domain/product-timezone";
import type { Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";

import { activeSpans } from "#src/admin/active-spans";
import {
  bahrainTime,
  gameWasPlayed,
  hasAccount,
  instant,
  playsSport,
  signedUpAt,
} from "#src/admin/sql";
import { adminProcedure } from "#src/trpc";

export const COHORT_WEEKS = 12;

/** The Sunday the week of this time starts on, in Bahrain. */
function weekOf(column: SQL): SQL<Date> {
  const local = bahrainTime(column);
  return sql`(${local}::date - extract(dow from ${local})::int)`;
}

/** The Sunday of this week at midnight in Bahrain. */
function startOfWeek(now: Date) {
  const { year, month, day } = zonedParts(now);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addProductDays(now, -weekday);
}

/**
 * The last 12 weeks of signups: how many of each week's accounts were active
 * in each week after, and how many played a first and a third Game. A week
 * starts on Sunday. Week 0 is the signup week itself.
 */
export async function loadRetention(
  database: DbClient,
  args: { sport?: Sport; now?: Date },
) {
  const now = args.now ?? new Date();
  const since = addProductDays(startOfWeek(now), -7 * (COHORT_WEEKS - 1));
  const inCohorts = and(
    hasAccount,
    sql`${signedUpAt} >= ${instant(since)}`,
    sql`${signedUpAt} <= ${instant(now)}`,
    args.sport ? playsSport(args.sport) : undefined,
  );
  const cohort = sql<string>`to_char(${weekOf(signedUpAt)}, 'YYYY-MM-DD')`;
  const spans = activeSpans(database, { since, now, sport: args.sport });

  const numbered = database
    .select({
      userId: gamePlayers.userId,
      playedAt: games.windowStart,
      nth: sql<number>`row_number() over (partition by ${gamePlayers.userId} order by ${games.windowStart}, ${games.id})`.as(
        "nth",
      ),
    })
    .from(gamePlayers)
    .innerJoin(games, eq(games.id, gamePlayers.gameId))
    .where(
      and(
        gameWasPlayed(now),
        args.sport ? eq(games.sport, args.sport) : undefined,
      ),
    )
    .as("numbered");
  const milestone = (nth: 1 | 3) =>
    sql<Date | null>`max(${numbered.playedAt}) filter (where ${numbered.nth} = ${nth})`;
  const journeys = database
    .select({
      cohort: cohort.as("cohort"),
      signedUp: sql<Date>`${signedUpAt}`.as("signed_up"),
      first: milestone(1).as("first_game"),
      third: milestone(3).as("third_game"),
    })
    .from(user)
    .leftJoin(numbered, eq(numbered.userId, user.id))
    .where(inCohorts)
    .groupBy(user.id)
    .as("journeys");
  const medianDays = (from: SQL, to: SQL) =>
    sql<number | null>`round((percentile_cont(0.5) within group (order by
      greatest(0, extract(epoch from ${to} - ${from}) / 86400))
      filter (where ${to} is not null))::numeric, 1)::float`;
  const counts = {
    signups: sql<number>`count(*)`.mapWith(Number),
    firstGame: sql<number>`count(${journeys.first})`.mapWith(Number),
    thirdGame: sql<number>`count(${journeys.third})`.mapWith(Number),
  };

  const [sizes, [funnel], activeRows, opens] = await Promise.all([
    database
      .select({ cohort: journeys.cohort, ...counts })
      .from(journeys)
      .groupBy(journeys.cohort),
    database
      .select({
        ...counts,
        daysToFirst: medianDays(
          sql`${journeys.signedUp}`,
          sql`${journeys.first}`,
        ),
        daysFirstToThird: medianDays(
          sql`${journeys.first}`,
          sql`${journeys.third}`,
        ),
      })
      .from(journeys),
    database
      .select({
        cohort,
        week: sql<number>`(${weekOf(sql`${spans.end}`)} - ${weekOf(signedUpAt)}) / 7`.mapWith(
          Number,
        ),
        active: sql<number>`count(distinct ${user.id})`.mapWith(Number),
      })
      .from(spans)
      .innerJoin(user, eq(user.id, spans.userId))
      .where(and(inCohorts, sql`${spans.end} >= ${signedUpAt}`))
      .groupBy(sql`1`, sql`2`),
    database.query.trackingStarts.findFirst({
      where: eq(trackingStarts.key, "app_opens"),
    }),
  ]);

  return {
    opensSince: opens?.startedAt ?? null,
    funnel: funnel ?? {
      signups: 0,
      firstGame: 0,
      thirdGame: 0,
      daysToFirst: null,
      daysFirstToThird: null,
    },
    cohorts: Array.from({ length: COHORT_WEEKS }, (_, index) => {
      const week = productDayKey(addProductDays(since, index * 7));
      const size = sizes.find((row) => row.cohort === week);
      return {
        week,
        signups: size?.signups ?? 0,
        firstGame: size?.firstGame ?? 0,
        thirdGame: size?.thirdGame ?? 0,
        // The last of these is the week we are in, still incomplete.
        activeByWeek: Array.from(
          { length: COHORT_WEEKS - index },
          (_, offset) =>
            activeRows.find((row) => row.cohort === week && row.week === offset)
              ?.active ?? 0,
        ),
      };
    }),
  };
}

export const retention = adminProcedure
  .input(z.object({ sport: sportSchema.optional() }))
  .query(({ ctx, input }) => loadRetention(ctx.db, input));
