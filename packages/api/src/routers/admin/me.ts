import { eq } from "drizzle-orm";

import { user } from "@repo/db";

import { adminProcedure } from "#src/trpc";

/** Who is looking, which every `/admin` page asks before it renders anything. */
export const me = adminProcedure.query(async ({ ctx }) => {
  const account = await ctx.db.query.user.findFirst({
    where: eq(user.id, ctx.admin.userId),
    columns: { name: true },
  });
  return { role: ctx.admin.role, name: account?.name ?? "" };
});
