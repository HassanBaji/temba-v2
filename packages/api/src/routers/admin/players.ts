import { and, eq, ilike, inArray, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import { user, userActiveDays, type DbClient } from "@repo/db";
import type { Sport } from "@repo/domain/sport";

import { maskPhone } from "#src/admin/mask-phone";
import { ratingText } from "#src/admin/rating-view";
import {
  adminPageInput,
  gameWasPlayed,
  hasAccount,
  pageSlice,
  playedGameCount,
  playsSport,
  signedUpAt,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import {
  classifyLookupQuery,
  containsPattern,
  normalizedPhoneSql,
} from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

export const ADMIN_PLAYER_STATUSES = [
  "active",
  "suspended",
  "unclaimed",
  "guest",
  "deleted",
] as const;

export type AdminPlayerStatus = (typeof ADMIN_PLAYER_STATUSES)[number];

export const PLAYER_SORTS = [
  "name",
  "football",
  "padel",
  "games",
  "lastActive",
  "groups",
  "joined",
] as const;

export const playersInput = z.object({
  ...adminPageInput,
  q: z.string().trim().max(100).optional(),
  status: z.enum(ADMIN_PLAYER_STATUSES).optional(),
  sort: z.enum(PLAYER_SORTS).default("joined"),
});

export const playerStatus = sql<AdminPlayerStatus>`(${sql`case
  when ${user.deletedAt} is not null then 'deleted'
  when ${user.guestAt} is not null then 'guest'
  when not ${hasAccount} then 'unclaimed'
  when ${user.suspendedAt} is not null then 'suspended'
  else 'active' end`})`;

/** The last time a player opened Temba or played a Game, whichever is later. */
export function lastActiveAt(now: Date): SQL<Date | null> {
  return sql<Date | null>`greatest(
    ${sql`(select max(d.last_seen_at) from user_active_days d where d.user_id = ${user.id})`},
    ${sql`(select max(games.window_start) from game_players gp join games on games.id = gp.game_id
      where gp.user_id = ${user.id} and ${gameWasPlayed(now)})`}
  )`.mapWith(userActiveDays.lastSeenAt);
}

/** A name matches in part; a phone number only in full, so a masked one cannot be worked out. */
function matches(query: string): SQL | undefined {
  const lookup = classifyLookupQuery(query);
  if (lookup.phoneLike) {
    return inArray(
      normalizedPhoneSql(user.phoneNumber),
      lookup.phoneCandidates,
    );
  }
  return ilike(user.name, containsPattern(lookup.query));
}

function rating(sport: Sport) {
  return sql<
    number | null
  >`(${sql`select r.mu from ratings r where r.user_id = ${user.id} and r.sport = ${sport}`})`;
}

export async function listPlayers(
  database: DbClient,
  args: Omit<z.infer<typeof playersInput>, "page"> &
    AdminSlice & { now?: Date },
) {
  const now = args.now ?? new Date();
  const lastActive = lastActiveAt(now);
  const gamesPlayed = playedGameCount(user.id, args.sport);
  const groupCount =
    sql<number>`(${sql`select count(*) from group_members gm join groups gr on gr.id = gm.group_id
    where gm.user_id = ${user.id} and gr.deleted_at is null
    ${args.sport ? sql`and coalesce(gr.sport, 'padel') = ${args.sport}` : sql``}`})`.mapWith(
      Number,
    );
  const football = rating("football");
  const padel = rating("padel");
  const column = {
    name: sql`lower(${user.name})`,
    football,
    padel,
    games: gamesPlayed,
    lastActive,
    groups: groupCount,
    joined: signedUpAt,
  }[args.sort];
  const where = and(
    args.q ? matches(args.q) : undefined,
    args.status
      ? eq(playerStatus, args.status)
      : sql`${playerStatus} not in ('guest', 'deleted')`,
    args.sport ? playsSport(args.sport) : undefined,
  );

  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: user.id,
        name: user.name,
        phoneNumber: user.phoneNumber,
        sports: user.sports,
        status: playerStatus,
        joinedAt: sql<Date>`${signedUpAt}`.mapWith(user.createdAt),
        footballMu: football,
        padelMu: padel,
        gamesPlayed,
        groupCount,
        lastActiveAt: lastActive,
      })
      .from(user)
      .where(where)
      .orderBy(sorted(column, args.dir), user.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(user)
      .where(where),
  ]);
  return {
    total: count?.total ?? 0,
    rows: rows.map(({ phoneNumber, footballMu, padelMu, ...row }) => ({
      ...row,
      phoneMasked: maskPhone(phoneNumber),
      football: footballMu === null ? null : ratingText("football", footballMu),
      padel: padelMu === null ? null : ratingText("padel", padelMu),
    })),
  };
}

export const players = adminProcedure
  .input(playersInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listPlayers(ctx.db, { ...input, ...pageSlice(page) }),
  );
