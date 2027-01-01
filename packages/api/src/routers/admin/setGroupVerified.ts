import { TRPCError } from "@trpc/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { groups, type DbClient } from "@repo/db";

import { recordAdminAction } from "#src/admin/audit";
import { adminReason, type AdminActor } from "#src/admin/reason";
import { systemAdminProcedure } from "#src/trpc";

/** Verifies or unverifies a Group. A Group linked to a Venue is verified through it, so it is refused. */
export async function setAdminGroupVerified(
  database: DbClient,
  args: { actor: AdminActor; id: string; verified: boolean; reason: string },
) {
  return database.transaction(async (tx) => {
    const [group] = await tx
      .select({
        id: groups.id,
        verifiedAt: groups.verifiedAt,
        venueId: groups.venueId,
      })
      .from(groups)
      .where(and(eq(groups.id, args.id), isNull(groups.deletedAt)))
      .for("update");
    if (!group) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No such Group" });
    }
    if (group.venueId) {
      throw new TRPCError({
        code: "CONFLICT",
        message:
          "This Group is verified through its Venue. Unlink the Venue to change that.",
      });
    }
    if ((group.verifiedAt !== null) === args.verified) {
      throw new TRPCError({
        code: "CONFLICT",
        message: args.verified
          ? "This Group is already verified"
          : "This Group is not verified",
      });
    }
    await tx
      .update(groups)
      .set({
        verifiedAt: args.verified ? new Date() : null,
        verifiedBy: args.verified ? args.actor.userId : null,
      })
      .where(eq(groups.id, group.id));
    await recordAdminAction(tx, {
      actor: args.actor,
      action: args.verified ? "group_verified" : "group_unverified",
      target: { type: "group", id: group.id },
      before: { verified: !args.verified },
      after: { verified: args.verified },
      reason: args.reason,
    });
    return { verified: args.verified };
  });
}

export const setGroupVerified = systemAdminProcedure
  .input(
    z.object({
      id: z.string().uuid(),
      verified: z.boolean(),
      reason: adminReason,
    }),
  )
  .mutation(({ ctx, input }) =>
    setAdminGroupVerified(ctx.db, { ...input, actor: ctx.admin }),
  );
