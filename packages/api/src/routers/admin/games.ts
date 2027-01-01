import { and, eq, ilike, ne, or, sql } from "drizzle-orm";
import { z } from "zod";

import {
  games as gamesTable,
  groups,
  user,
  venues,
  type DbClient,
} from "@repo/db";

import { betweenDays } from "#src/admin/day";
import { matchScores } from "#src/admin/match-scores";
import {
  ADMIN_GAME_STATUSES,
  adminDayInput,
  adminPageInput,
  gameStatus,
  pageSlice,
  registeredCount,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { containsPattern } from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

export const GAME_SORTS = ["start", "created", "players", "venue"] as const;

export const gamesInput = z.object({
  ...adminPageInput,
  q: z.string().trim().max(100).optional(),
  status: z.enum(ADMIN_GAME_STATUSES).optional(),
  kind: z.enum(["friendly", "social"]).optional(),
  groupId: z.string().uuid().optional(),
  venueId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  from: adminDayInput.optional(),
  to: adminDayInput.optional(),
  sort: z.enum(GAME_SORTS).default("start"),
});

export async function listAdminGames(
  database: DbClient,
  args: Omit<z.infer<typeof gamesInput>, "page"> & AdminSlice & { now?: Date },
) {
  const status = gameStatus(args.now ?? new Date());
  const pattern = args.q ? containsPattern(args.q) : null;
  const where = and(
    args.sport ? eq(gamesTable.sport, args.sport) : undefined,
    args.status ? eq(status, args.status) : undefined,
    args.kind === "friendly"
      ? eq(gamesTable.format, "friendly_game")
      : args.kind === "social"
        ? ne(gamesTable.format, "friendly_game")
        : undefined,
    args.groupId ? eq(gamesTable.groupId, args.groupId) : undefined,
    args.venueId ? eq(gamesTable.venueId, args.venueId) : undefined,
    args.userId
      ? sql`exists (select 1 from game_players gp where gp.game_id = ${gamesTable.id} and gp.user_id = ${args.userId})`
      : undefined,
    betweenDays(gamesTable.windowStart, args.from, args.to),
    pattern
      ? or(
          ilike(gamesTable.name, pattern),
          ilike(venues.name, pattern),
          ilike(groups.name, pattern),
          ilike(user.name, pattern),
        )
      : undefined,
  );
  const column = {
    start: gamesTable.windowStart,
    created: gamesTable.createdAt,
    players: registeredCount,
    venue: venues.name,
  }[args.sort];

  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: gamesTable.id,
        name: gamesTable.name,
        sport: gamesTable.sport,
        format: gamesTable.format,
        shape: gamesTable.tournamentShape,
        windowStart: gamesTable.windowStart,
        windowEnd: gamesTable.windowEnd,
        createdAt: gamesTable.createdAt,
        status,
        registered: registeredCount.mapWith(Number),
        playersAllowed: gamesTable.playersAllowed,
        groupId: groups.id,
        groupName: groups.name,
        venueId: venues.id,
        venueName: venues.name,
        organizerId: user.id,
        organizerName: user.name,
      })
      .from(gamesTable)
      .innerJoin(venues, eq(venues.id, gamesTable.venueId))
      .innerJoin(user, eq(user.id, gamesTable.createdBy))
      .leftJoin(groups, eq(groups.id, gamesTable.groupId))
      .where(where)
      .orderBy(sorted(column, args.dir), gamesTable.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(gamesTable)
      .innerJoin(venues, eq(venues.id, gamesTable.venueId))
      .innerJoin(user, eq(user.id, gamesTable.createdBy))
      .leftJoin(groups, eq(groups.id, gamesTable.groupId))
      .where(where),
  ]);
  const scores = await matchScores(
    database,
    rows.filter((row) => row.format === "friendly_game").map((row) => row.id),
  );
  return {
    total: count?.total ?? 0,
    rows: rows.map((row) => ({ ...row, score: scores.get(row.id) ?? null })),
  };
}

export const games = adminProcedure
  .input(gamesInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listAdminGames(ctx.db, { ...input, ...pageSlice(page) }),
  );
