import { and, eq, gte, sql } from "drizzle-orm";
import { unionAll } from "drizzle-orm/pg-core";

import {
  gamePlayers,
  games,
  user,
  userActiveDays,
  type DbClient,
} from "@repo/db";
import type { Sport } from "@repo/domain/sport";

import { gameWasPlayed, hasAccount, playsSport } from "#src/admin/sql";

/** Every span in which an account opened Temba or was registered on a played Game. */
export function activeSpans(
  database: DbClient,
  args: { since: Date; now: Date; sport?: Sport },
) {
  const opened = database
    .select({
      userId: userActiveDays.userId,
      start: sql<Date>`${userActiveDays.firstSeenAt}`.as("span_start"),
      end: sql<Date>`${userActiveDays.lastSeenAt}`.as("span_end"),
    })
    .from(userActiveDays)
    .innerJoin(user, eq(user.id, userActiveDays.userId))
    .where(
      and(
        gte(userActiveDays.lastSeenAt, args.since),
        hasAccount,
        args.sport ? playsSport(args.sport) : undefined,
      ),
    );
  const played = database
    .select({
      userId: user.id,
      start: sql<Date>`${games.windowStart}`.as("span_start"),
      end: sql<Date>`${games.windowStart}`.as("span_end"),
    })
    .from(gamePlayers)
    .innerJoin(games, eq(games.id, gamePlayers.gameId))
    .innerJoin(user, eq(user.id, gamePlayers.userId))
    .where(
      and(
        gte(games.windowStart, args.since),
        gameWasPlayed(args.now),
        hasAccount,
        args.sport ? eq(games.sport, args.sport) : undefined,
      ),
    );
  return unionAll(opened, played).as("active_spans");
}
