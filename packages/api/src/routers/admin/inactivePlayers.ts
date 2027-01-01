import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { user, type DbClient } from "@repo/db";

import {
  adminPageInput,
  instant,
  pageSlice,
  playedGameCount,
  playsSport,
  signedUpAt,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { adminProcedure } from "#src/trpc";

import { lastActiveAt, playerStatus } from "./players";

const DAY_MS = 24 * 60 * 60 * 1000;
const QUIET_FROM_DAYS = 30;
const QUIET_TO_DAYS = 90;

export const inactivePlayersInput = z.object({
  ...adminPageInput,
  sort: z.enum(["lastActive", "games", "joined"]).default("lastActive"),
});

/** Players who went inactive: they played at least once, and were last active 30 to 90 days ago. */
export async function listInactivePlayers(
  database: DbClient,
  args: Omit<z.infer<typeof inactivePlayersInput>, "page"> &
    AdminSlice & { now?: Date },
) {
  const now = args.now ?? new Date();
  const ago = (days: number) =>
    instant(new Date(now.getTime() - days * DAY_MS));
  const gamesPlayed = playedGameCount(user.id, args.sport);
  const rows = database
    .select({
      id: user.id,
      name: user.name,
      joinedAt: sql<Date>`${signedUpAt}`
        .mapWith(user.createdAt)
        .as("joined_at"),
      gamesPlayed: gamesPlayed.as("games_played"),
      lastActiveAt: lastActiveAt(now).as("last_active_at"),
    })
    .from(user)
    .where(
      and(
        eq(playerStatus, "active"),
        args.sport ? playsSport(args.sport) : undefined,
      ),
    )
    .as("quiet");
  const where = sql`${rows.gamesPlayed} > 0
    and ${rows.lastActiveAt} < ${ago(QUIET_FROM_DAYS)}
    and ${rows.lastActiveAt} >= ${ago(QUIET_TO_DAYS)}`;
  const column = {
    lastActive: rows.lastActiveAt,
    games: rows.gamesPlayed,
    joined: rows.joinedAt,
  }[args.sort];
  const [page, [count]] = await Promise.all([
    database
      .select()
      .from(rows)
      .where(where)
      .orderBy(sorted(sql`${column}`, args.dir), rows.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(rows)
      .where(where),
  ]);
  return { total: count?.total ?? 0, rows: page };
}

export const inactivePlayers = adminProcedure
  .input(inactivePlayersInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listInactivePlayers(ctx.db, { ...input, ...pageSlice(page) }),
  );
