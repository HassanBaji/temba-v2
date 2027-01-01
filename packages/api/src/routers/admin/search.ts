import { and, asc, eq, ilike, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { groups, user } from "@repo/db";

import { groupSport } from "#src/admin/sql";
import { containsPattern } from "#src/invites/search-lookup-users";
import { adminProcedure } from "#src/trpc";

const RESULTS = 10;

/** Names for the player and Group filters. With `ids` it names the ones already chosen. */
export const search = adminProcedure
  .input(
    z.object({
      kind: z.enum(["player", "group"]),
      q: z.string().trim().max(100).default(""),
      ids: z.array(z.string().uuid()).max(5).optional(),
    }),
  )
  .query(async ({ ctx, input }) => {
    if (input.kind === "player") {
      const rows = await ctx.db
        .select({ id: user.id, name: user.name })
        .from(user)
        .where(
          input.ids
            ? inArray(user.id, input.ids)
            : ilike(user.name, containsPattern(input.q)),
        )
        .orderBy(asc(user.name), user.id)
        .limit(RESULTS);
      return rows.map((row) => ({ ...row, detail: null }));
    }
    const rows = await ctx.db
      .select({
        id: groups.id,
        name: sql<string>`coalesce(${groups.name}, '')`,
        sport: groupSport,
        owner: user.name,
      })
      .from(groups)
      .innerJoin(user, eq(user.id, groups.createdBy))
      .where(
        and(
          isNull(groups.deletedAt),
          input.ids
            ? inArray(groups.id, input.ids)
            : ilike(groups.name, containsPattern(input.q)),
        ),
      )
      .orderBy(asc(groups.name), groups.id)
      .limit(RESULTS);
    return rows.map(({ sport, owner, ...row }) => ({
      ...row,
      detail: `${sport === "football" ? "Football" : "Padel"}, ${owner}`,
    }));
  });
