import {
  and,
  asc,
  desc,
  eq,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  sql,
  type SQL,
  type SQLWrapper,
} from "drizzle-orm";
import { z } from "zod";

import {
  games,
  groupJoinRequests,
  groups,
  trackingStarts,
  user,
  venues,
  type DbClient,
} from "@repo/db";
import {
  addProductDays,
  productDayKey,
  startOfProductDay,
} from "@repo/domain/product-timezone";
import type { Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";

import { activeSpans } from "#src/admin/active-spans";
import {
  bahrainDay,
  gameStatus,
  gameWasPlayed,
  groupSport,
  hasAccount,
  instant,
  playsSport,
  registeredCount,
  signedUpAt,
} from "#src/admin/sql";
import { adminProcedure } from "#src/trpc";

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_DAYS = 30;
const ATTENTION_ROWS = 5;
const STARTING_SOON_HOURS = 24;
const UNSCORED_AFTER_HOURS = 24;
const QUIET_AFTER_DAYS = 14;

export type OverviewPeriod = "today" | "week" | "month";

type Window = { from: Date; to: Date };
type Comparison = Record<OverviewPeriod, { now: number; previous: number }>;

const PERIODS: OverviewPeriod[] = ["today", "week", "month"];

/** Today against yesterday up to the same time; 7 and 30 rolling days against the ones before. */
function periodWindows(
  now: Date,
): Record<OverviewPeriod, { now: Window; previous: Window }> {
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  const today = startOfProductDay(now);
  return {
    today: {
      now: { from: today, to: now },
      previous: { from: addProductDays(now, -1), to: ago(1) },
    },
    week: {
      now: { from: ago(7), to: now },
      previous: { from: ago(14), to: ago(7) },
    },
    month: {
      now: { from: ago(30), to: now },
      previous: { from: ago(60), to: ago(30) },
    },
  };
}

/** One `count` per period and its previous one, over rows that span `start` to `end`. */
function periodCounts(
  windows: ReturnType<typeof periodWindows>,
  start: SQLWrapper,
  end: SQLWrapper,
  counted: SQL = sql`*`,
) {
  const count = (window: Window) =>
    sql<number>`count(${counted}) filter (where ${start} <= ${instant(window.to)} and ${end} >= ${instant(window.from)})`.mapWith(
      Number,
    );
  return Object.fromEntries(
    PERIODS.flatMap((period) => [
      [`${period}Now`, count(windows[period].now)],
      [`${period}Previous`, count(windows[period].previous)],
    ]),
  );
}

function comparison(row: Record<string, number> | undefined): Comparison {
  return Object.fromEntries(
    PERIODS.map((period) => [
      period,
      {
        now: row?.[`${period}Now`] ?? 0,
        previous: row?.[`${period}Previous`] ?? 0,
      },
    ]),
  ) as Comparison;
}

async function loadMetrics(
  database: DbClient,
  now: Date,
  sport: Sport | undefined,
) {
  const windows = periodWindows(now);
  const since = windows.month.previous.from;
  const spans = activeSpans(database, { since, now, sport });
  const ofSport = sport ? eq(games.sport, sport) : undefined;
  const one = async (query: PromiseLike<Record<string, unknown>[]>) =>
    comparison((await query)[0] as Record<string, number> | undefined);

  const [
    activePlayers,
    signups,
    gamesCreated,
    gamesPlayed,
    gamesCancelled,
    activeGroups,
  ] = await Promise.all([
    one(
      database
        .select(
          periodCounts(
            windows,
            spans.start,
            spans.end,
            sql`distinct ${spans.userId}`,
          ),
        )
        .from(spans),
    ),
    one(
      database
        .select(periodCounts(windows, signedUpAt, signedUpAt))
        .from(user)
        .where(
          and(
            hasAccount,
            sql`${signedUpAt} >= ${instant(since)}`,
            sport ? playsSport(sport) : undefined,
          ),
        ),
    ),
    one(
      database
        .select(periodCounts(windows, games.createdAt, games.createdAt))
        .from(games)
        .where(and(gte(games.createdAt, since), ofSport)),
    ),
    one(
      database
        .select(periodCounts(windows, games.windowStart, games.windowStart))
        .from(games)
        .where(
          and(gte(games.windowStart, since), gameWasPlayed(now), ofSport),
        ),
    ),
    one(
      database
        .select(periodCounts(windows, games.cancelledAt, games.cancelledAt))
        .from(games)
        .where(and(gte(games.cancelledAt, since), ofSport)),
    ),
    one(
      database
        .select(
          periodCounts(
            windows,
            games.windowStart,
            games.windowStart,
            sql`distinct ${games.groupId}`,
          ),
        )
        .from(games)
        .where(
          and(
            gte(games.windowStart, since),
            isNotNull(games.groupId),
            gameWasPlayed(now),
            ofSport,
          ),
        ),
    ),
  ]);
  return {
    activePlayers,
    signups,
    gamesCreated,
    gamesPlayed,
    gamesCancelled,
    activeGroups,
  };
}

async function loadTrend(
  database: DbClient,
  now: Date,
  sport: Sport | undefined,
) {
  const since = addProductDays(now, 1 - TREND_DAYS);
  const spans = activeSpans(database, { since, now, sport });
  const ofSport = sport ? eq(games.sport, sport) : undefined;
  const perDay = async (
    query: PromiseLike<{ day: string; count: number }[]>,
  ) => new Map((await query).map((row) => [row.day, row.count]));
  const every = sql<number>`count(*)`.mapWith(Number);

  const [active, signups, created, played] = await Promise.all([
    perDay(
      database
        .select({
          day: bahrainDay(spans.end),
          count: sql<number>`count(distinct ${spans.userId})`.mapWith(Number),
        })
        .from(spans)
        .groupBy(sql`1`),
    ),
    perDay(
      database
        .select({ day: bahrainDay(signedUpAt), count: every })
        .from(user)
        .where(
          and(
            hasAccount,
            sql`${signedUpAt} >= ${instant(since)}`,
            sport ? playsSport(sport) : undefined,
          ),
        )
        .groupBy(sql`1`),
    ),
    perDay(
      database
        .select({ day: bahrainDay(games.createdAt), count: every })
        .from(games)
        .where(and(gte(games.createdAt, since), ofSport))
        .groupBy(sql`1`),
    ),
    perDay(
      database
        .select({ day: bahrainDay(games.windowStart), count: every })
        .from(games)
        .where(and(gte(games.windowStart, since), gameWasPlayed(now), ofSport))
        .groupBy(sql`1`),
    ),
  ]);

  return Array.from({ length: TREND_DAYS }, (_, index) => {
    const day = productDayKey(addProductDays(since, index));
    return {
      day,
      activePlayers: active.get(day) ?? 0,
      signups: signups.get(day) ?? 0,
      gamesCreated: created.get(day) ?? 0,
      gamesPlayed: played.get(day) ?? 0,
    };
  });
}

async function loadAttention(
  database: DbClient,
  now: Date,
  sport: Sport | undefined,
) {
  const ofSport = sport ? eq(games.sport, sport) : undefined;
  const total = sql<number>`count(*) over ()`.mapWith(Number);
  const hoursFrom = (hours: number) =>
    new Date(now.getTime() + hours * 60 * 60 * 1000);
  const gameRow = {
    id: games.id,
    name: games.name,
    sport: games.sport,
    windowStart: games.windowStart,
    groupName: groups.name,
    venueName: venues.name,
    registered: registeredCount.mapWith(Number),
    playersAllowed: games.playersAllowed,
    total,
  };
  const lastGameAt =
    sql<Date | null>`(${sql`select max(g.window_start) from games g where g.group_id = ${groups.id} and g.cancelled_at is null`})`.mapWith(
      games.windowStart,
    );

  const [unscored, startingSoon, joinRequests, quietGroups] =
    await Promise.all([
      database
        .select(gameRow)
        .from(games)
        .innerJoin(venues, eq(venues.id, games.venueId))
        .leftJoin(groups, eq(groups.id, games.groupId))
        .where(
          and(
            lte(games.windowEnd, hoursFrom(-UNSCORED_AFTER_HOURS)),
            sql`${gameStatus(now)} = 'needs_score'`,
            ofSport,
          ),
        )
        .orderBy(desc(games.windowStart), games.id)
        .limit(ATTENTION_ROWS),
      database
        .select(gameRow)
        .from(games)
        .innerJoin(venues, eq(venues.id, games.venueId))
        .leftJoin(groups, eq(groups.id, games.groupId))
        .where(
          and(
            isNull(games.cancelledAt),
            gte(games.windowStart, now),
            lt(games.windowStart, hoursFrom(STARTING_SOON_HOURS)),
            sql`${registeredCount} < ${games.playersAllowed}`,
            ofSport,
          ),
        )
        .orderBy(asc(games.windowStart), games.id)
        .limit(ATTENTION_ROWS),
      database
        .select({
          groupId: groups.id,
          name: groups.name,
          sport: groupSport,
          waiting: sql<number>`count(*)`.mapWith(Number),
          oldestAt: sql<Date>`min(${groupJoinRequests.createdAt})`.mapWith(
            groupJoinRequests.createdAt,
          ),
          total: sql<number>`sum(count(*)) over ()`.mapWith(Number),
        })
        .from(groupJoinRequests)
        .innerJoin(groups, eq(groups.id, groupJoinRequests.groupId))
        .where(
          and(
            sql`${groupJoinRequests.status} = 'pending'`,
            isNull(groups.deletedAt),
            sport ? sql`${groupSport} = ${sport}` : undefined,
          ),
        )
        .groupBy(groups.id)
        .orderBy(asc(sql`min(${groupJoinRequests.createdAt})`))
        .limit(ATTENTION_ROWS),
      database
        .select({
          groupId: groups.id,
          name: groups.name,
          sport: groupSport,
          lastGameAt,
          total,
        })
        .from(groups)
        .where(
          and(
            isNull(groups.deletedAt),
            sql`${lastGameAt} <= ${instant(hoursFrom(-24 * QUIET_AFTER_DAYS))}`,
            sport ? sql`${groupSport} = ${sport}` : undefined,
          ),
        )
        .orderBy(desc(lastGameAt), groups.id)
        .limit(ATTENTION_ROWS),
    ]);

  const section = <Row extends { total: number }>(rows: Row[]) => ({
    total: rows[0]?.total ?? 0,
    rows: rows.map(({ total: _total, ...row }) => row),
  });
  return {
    unscored: section(unscored),
    startingSoon: section(startingSoon),
    joinRequests: section(joinRequests),
    quietGroups: section(quietGroups),
  };
}

/**
 * The Overview: each number for today, 7 and 30 days beside the period
 * before, the last 30 days by day, and what needs a look. `opensSince` says
 * when app opens began to count, so an older period counts Games alone.
 */
export async function loadOverview(
  database: DbClient,
  args: { sport?: Sport; now?: Date },
) {
  const now = args.now ?? new Date();
  const [metrics, trend, attention, opens] = await Promise.all([
    loadMetrics(database, now, args.sport),
    loadTrend(database, now, args.sport),
    loadAttention(database, now, args.sport),
    database.query.trackingStarts.findFirst({
      where: eq(trackingStarts.key, "app_opens"),
    }),
  ]);
  return {
    asOf: now,
    opensSince: opens?.startedAt ?? null,
    metrics,
    trend,
    attention,
  };
}

export const overview = adminProcedure
  .input(z.object({ sport: sportSchema.optional() }))
  .query(({ ctx, input }) => loadOverview(ctx.db, input));
