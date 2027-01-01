import { and, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";

import {
  groups,
  teams as teamsTable,
  user,
} from "@repo/db";

import {
  adminPageInput,
  pageSlice,
  sorted,
  type AdminSlice,
} from "#src/admin/sql";
import { containsPattern } from "#src/invites/search-lookup-users";
import { loadTeamMatches, teamRecordFromMatches } from "#src/teams/team-record";
import { type db } from "#src/db";
import { adminProcedure } from "#src/trpc";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export const teamsInput = z.object({
  page: adminPageInput.page,
  dir: adminPageInput.dir,
  q: z.string().trim().max(100).optional(),
  sort: z.enum(["name", "roster", "created"]).default("created"),
});

/** Football Teams only. The Captain is whoever made the Team. */
export async function listAdminTeams(
  database: DbClient,
  args: Omit<z.infer<typeof teamsInput>, "page"> & AdminSlice,
) {
  const roster =
    sql<number>`(${sql`select count(*) from team_members tm where tm.team_id = ${teamsTable.id}`})`.mapWith(
      Number,
    );
  const pattern = args.q ? containsPattern(args.q) : null;
  const where = and(
    eq(teamsTable.sport, "football"),
    pattern
      ? or(ilike(teamsTable.name, pattern), ilike(user.name, pattern))
      : undefined,
  );
  const column = {
    name: sql`lower(${teamsTable.name})`,
    roster,
    created: teamsTable.createdAt,
  }[args.sort];
  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: teamsTable.id,
        name: teamsTable.name,
        roster,
        createdAt: teamsTable.createdAt,
        captainId: user.id,
        captainName: user.name,
        groupId: groups.id,
        groupName: groups.name,
      })
      .from(teamsTable)
      .innerJoin(user, eq(user.id, teamsTable.createdBy))
      .leftJoin(groups, eq(groups.id, teamsTable.groupId))
      .where(where)
      .orderBy(sorted(column, args.dir), teamsTable.id)
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(teamsTable)
      .innerJoin(user, eq(user.id, teamsTable.createdBy))
      .where(where),
  ]);
  const matches = await loadTeamMatches(
    database,
    rows.map((row) => row.id),
  );
  return {
    total: count?.total ?? 0,
    rows: rows.map((row) => ({
      ...row,
      record: teamRecordFromMatches(matches.get(row.id) ?? []),
    })),
  };
}

export const teams = adminProcedure
  .input(teamsInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listAdminTeams(ctx.db, { ...input, ...pageSlice(page) }),
  );
