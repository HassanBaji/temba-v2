import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { user, type DbClient } from "@repo/db";

import { recordAdminAction } from "#src/admin/audit";
import { adminReason, type AdminActor } from "#src/admin/reason";
import { systemAdminProcedure } from "#src/trpc";

/**
 * Suspends or restores a player (ADR-0130). A Suspended player is refused by
 * every signed-in procedure; their seats, Groups and history stay.
 */
export async function setPlayerSuspended(
  database: DbClient,
  args: { actor: AdminActor; id: string; suspended: boolean; reason: string },
) {
  if (args.suspended && args.id === args.actor.userId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "You cannot suspend yourself",
    });
  }
  return database.transaction(async (tx) => {
    const [target] = await tx
      .select({
        id: user.id,
        clerkId: user.clerkId,
        suspendedAt: user.suspendedAt,
      })
      .from(user)
      .where(eq(user.id, args.id))
      .for("update");
    if (!target) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No such player" });
    }
    if (args.suspended && !target.clerkId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "This player has no account to suspend",
      });
    }
    if ((target.suspendedAt !== null) === args.suspended) {
      throw new TRPCError({
        code: "CONFLICT",
        message: args.suspended
          ? "This player is already suspended"
          : "This player is not suspended",
      });
    }
    const now = new Date();
    await tx
      .update(user)
      .set({ suspendedAt: args.suspended ? now : null, updatedAt: now })
      .where(eq(user.id, target.id));
    await recordAdminAction(tx, {
      actor: args.actor,
      action: args.suspended ? "player_suspended" : "player_restored",
      target: { type: "player", id: target.id },
      before: { suspended: !args.suspended },
      after: { suspended: args.suspended },
      reason: args.reason,
    });
    return { suspended: args.suspended };
  });
}

export const setSuspended = systemAdminProcedure
  .input(
    z.object({
      id: z.string().uuid(),
      suspended: z.boolean(),
      reason: adminReason,
    }),
  )
  .mutation(({ ctx, input }) =>
    setPlayerSuspended(ctx.db, { ...input, actor: ctx.admin }),
  );
