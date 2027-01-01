import { and, eq, ilike, ne, or, sql } from "drizzle-orm";
import { z } from "zod";

import { games, groups, user, venues, type DbClient } from "@repo/db";

import {
  ADMIN_GAME_STATUSES,
  adminPageInput,
  gameStatus,
  pageSlice,
  registeredCount,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { containsPattern } from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

export const socialsInput = z.object({
  ...adminPageInput,
  q: z.string().trim().max(100).optional(),
  status: z.enum(ADMIN_GAME_STATUSES).optional(),
  sort: z.enum(["start", "registrations", "progress"]).default("start"),
});

export async function listSocials(
  database: DbClient,
  args: Omit<z.infer<typeof socialsInput>, "page"> &
    AdminSlice & { now?: Date },
) {
  const status = gameStatus(args.now ?? new Date());
  const matchCount = (only = sql``) =>
    sql<number>`(${sql`select count(*) from matches m where m.game_id = ${games.id} and m.status <> 'cancelled' ${only}`})`.mapWith(
      Number,
    );
  const matchesTotal = matchCount();
  const matchesDone = matchCount(
    sql`and (m.status = 'completed' or m.not_finished_at is not null)`,
  );
  const pattern = args.q ? containsPattern(args.q) : null;
  const where = and(
    ne(games.format, "friendly_game"),
    args.sport ? eq(games.sport, args.sport) : undefined,
    args.status ? eq(status, args.status) : undefined,
    pattern
      ? or(
          ilike(games.name, pattern),
          ilike(venues.name, pattern),
          ilike(groups.name, pattern),
          ilike(user.name, pattern),
        )
      : undefined,
  );
  const column = {
    start: games.windowStart,
    registrations: registeredCount,
    progress: sql`${matchesDone}::numeric / nullif(${matchesTotal}, 0)`,
  }[args.sort];

  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: games.id,
        name: games.name,
        sport: games.sport,
        format: games.format,
        shape: games.tournamentShape,
        status,
        windowStart: games.windowStart,
        registered: registeredCount.mapWith(Number),
        playersAllowed: games.playersAllowed,
        drawPostedAt: games.drawPostedAt,
        finalOrderPostedAt: games.finalOrderPostedAt,
        matchesTotal,
        matchesDone,
        groupName: groups.name,
        venueName: venues.name,
        organizerName: user.name,
      })
      .from(games)
      .innerJoin(venues, eq(venues.id, games.venueId))
      .innerJoin(user, eq(user.id, games.createdBy))
      .leftJoin(groups, eq(groups.id, games.groupId))
      .where(where)
      .orderBy(sorted(column, args.dir), games.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(games)
      .innerJoin(venues, eq(venues.id, games.venueId))
      .innerJoin(user, eq(user.id, games.createdBy))
      .leftJoin(groups, eq(groups.id, games.groupId))
      .where(where),
  ]);
  return { total: count?.total ?? 0, rows };
}

export const socials = adminProcedure
  .input(socialsInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listSocials(ctx.db, { ...input, ...pageSlice(page) }),
  );
