import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { z } from "zod";

import { games, groups, user } from "@repo/db";
import { PRODUCT_TIMEZONE } from "@repo/domain/product-timezone";
import type { Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";

export const ADMIN_PAGE_SIZE = 50;
export const ADMIN_EXPORT_ROWS = 5000;

const TIMEZONE = sql.raw(`'${PRODUCT_TIMEZONE}'`);

/** Times are stored in UTC without a zone, so an instant is bound the same way. */
export function instant(date: Date): SQL {
  return sql`${date.toISOString()}::timestamp`;
}

/** A stored time as the wall clock in Bahrain reads it. */
export function bahrainTime(column: SQLWrapper): SQL {
  return sql`(${column} at time zone 'UTC' at time zone ${TIMEZONE})`;
}

export function bahrainDay(column: SQLWrapper): SQL<string> {
  return sql<string>`to_char(${bahrainTime(column)}, 'YYYY-MM-DD')`;
}

export function countWhere(condition: SQL): SQL<number> {
  return sql<number>`count(*) filter (where ${condition})`.mapWith(Number);
}

/** A player with an account: neither a Guest player nor an unclaimed one. */
export const hasAccount = sql`(${user.guestAt} is null and (${user.addedAt} is null or ${user.claimedAt} is not null))`;

export const signedUpAt = sql`coalesce(${user.claimedAt}, ${user.createdAt})`;

/** `sports` is null until the question is answered; such a player counts as padel, as everywhere. */
export function playsSport(sport: Sport): SQL {
  return sql`${sport} = any(coalesce(${user.sports}::text[], array['padel']))`;
}

export const groupSport = sql<Sport>`coalesce(${groups.sport}, 'padel')`;

export function playedGameCount(
  userId: SQLWrapper,
  sport?: Sport,
): SQL<number> {
  return sql<number>`(${sql`select count(*) from game_players gp join ${games} on ${games.id} = gp.game_id
    where gp.user_id = ${userId} and ${gameWasPlayed(new Date())}
    ${sport ? sql`and ${games.sport} = ${sport}` : sql``}`})`.mapWith(Number);
}

export const ADMIN_GAME_STATUSES = [
  "upcoming",
  "live",
  "needs_score",
  "unconfirmed",
  "final",
  "played_without_score",
  "not_played",
  "cancelled",
] as const;

export type AdminGameStatus = (typeof ADMIN_GAME_STATUSES)[number];

const hasCompletedMatch = sql`exists (select 1 from matches m where m.game_id = ${games.id} and m.status = 'completed')`;

const hasOpenMatch = sql`exists (select 1 from matches m where m.game_id = ${games.id}
  and m.status not in ('completed', 'cancelled') and m.not_finished_at is null)`;

/** An open Match nobody has entered a score for. */
const hasUnscoredMatch = sql`exists (select 1 from matches m where m.game_id = ${games.id}
  and m.status not in ('completed', 'cancelled') and m.not_finished_at is null
  and not exists (select 1 from match_sets s where s.match_id = m.id and s.slot_1_games_won is not null))`;

const hasMatch = sql`exists (select 1 from matches m where m.game_id = ${games.id})`;

export const registeredCount = sql<number>`(${sql`select count(*) from game_players gp where gp.game_id = ${games.id} and gp.user_id is not null`})`;

/** The fewest players a score can be entered for: one a side in football, two in padel. */
const fewestToScore = sql`case when ${games.sport} = 'football' then 2 else 4 end`;

/**
 * Where a Game stands (spec section 2), worked out at read time in one fixed
 * order. An ended Game with too few players for a score, or whose every Match
 * was marked as not played, was not played. One whose every open Match holds a
 * score is waiting for it to be confirmed, not for a score.
 */
export function gameStatus(now: Date): SQL<AdminGameStatus> {
  const at = instant(now);
  const ended = sql`${games.windowEnd} <= ${at}`;
  return sql<AdminGameStatus>`(${sql`case
    when ${games.cancelledAt} is not null then 'cancelled'
    when ${games.finalOrderPostedAt} is not null then 'final'
    when ${hasCompletedMatch} and not ${hasOpenMatch}
      and (${games.format} = 'friendly_game' or ${ended}) then 'final'
    when ${games.playedWithoutScoreAt} is not null and not ${hasCompletedMatch} then 'played_without_score'
    when ${games.windowStart} is null or ${games.windowStart} > ${at} then 'upcoming'
    when ${games.windowEnd} is null or ${games.windowEnd} > ${at} then 'live'
    when not ${hasCompletedMatch} and (${registeredCount} < ${fewestToScore}
      or (${hasMatch} and not ${hasOpenMatch})) then 'not_played'
    when ${hasMatch} and not ${hasUnscoredMatch} then 'unconfirmed'
    else 'needs_score' end`})`;
}

/** Not cancelled, started, and has a result or was closed as Played without a score. */
export function gameWasPlayed(now: Date): SQL {
  return sql`(${games.cancelledAt} is null and ${games.windowStart} <= ${instant(now)}
    and (${games.finalOrderPostedAt} is not null or ${games.playedWithoutScoreAt} is not null or ${hasCompletedMatch}))`;
}

export const adminPageInput = {
  sport: sportSchema.optional(),
  page: z.number().int().min(1).max(100_000).default(1),
  dir: z.enum(["asc", "desc"]).default("desc"),
};

/** A calendar day in Bahrain, `YYYY-MM-DD`. */
export const adminDayInput = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((day) => !Number.isNaN(Date.parse(`${day}T00:00:00Z`)));

export type AdminSlice = { limit: number; offset: number };

export function pageSlice(page: number): AdminSlice {
  return { limit: ADMIN_PAGE_SIZE, offset: (page - 1) * ADMIN_PAGE_SIZE };
}

/** Empty values last whichever way the column is sorted. */
export function sorted(column: SQLWrapper, dir: "asc" | "desc"): SQL {
  return dir === "asc"
    ? sql`${column} asc nulls last`
    : sql`${column} desc nulls last`;
}
