import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { user, type DbClient } from "@repo/db";

import { recordAdminAction } from "#src/admin/audit";
import { type AdminActor } from "#src/admin/reason";
import { systemAdminProcedure } from "#src/trpc";

/** The only door that answers with a phone number. Each call is logged, without the number. */
export async function revealPlayerPhone(
  database: DbClient,
  args: { actor: AdminActor; id: string },
) {
  return database.transaction(async (tx) => {
    const target = await tx.query.user.findFirst({
      where: eq(user.id, args.id),
      columns: { id: true, phoneNumber: true },
    });
    if (!target?.phoneNumber) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "This player has no phone number",
      });
    }
    await recordAdminAction(tx, {
      actor: args.actor,
      action: "phone_revealed",
      target: { type: "player", id: target.id },
    });
    return { phoneNumber: target.phoneNumber };
  });
}

export const revealPhone = systemAdminProcedure
  .input(z.object({ id: z.string().uuid() }))
  .mutation(({ ctx, input }) =>
    revealPlayerPhone(ctx.db, { ...input, actor: ctx.admin }),
  );
