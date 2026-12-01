import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { gameJoinRequests, GameJoinRequestStatusEnum } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  requirePendingGameJoinRequest,
  seatApprovedJoinRequest,
} from "#src/games/join-requests";
import { notifyGameJoinDecided } from "#src/notifications/notify-requests";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function approveJoinRequest(
  database: DbClient,
  args: { requestId: string; userId: string; locale?: Locale; now?: Date },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
  const { request, game } = await requirePendingGameJoinRequest(
    database,
    args.requestId,
    args.userId,
    "approve",
    locale,
  );
  const seated = await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(gameJoinRequests)
      .set({
        status: GameJoinRequestStatusEnum.APPROVED,
        decidedBy: args.userId,
        updatedAt: now,
      })
      .where(eq(gameJoinRequests.id, request.id))
      .returning();
    if (!updated) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to approve Game join request",
      });
    }
    const outcome = await seatApprovedJoinRequest(tx, {
      game,
      request,
      approverUserId: args.userId,
      locale,
      now,
    });
    await notifyGameJoinDecided(tx, {
      game,
      requesterUserId: request.userId,
      deciderUserId: args.userId,
      approved: true,
    });
    return outcome;
  });
  return { ok: true as const, seated };
}

export const approveJoinRequestProcedure = protectedProcedure
  .input(z.object({ requestId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return approveJoinRequest(ctx.db, {
      requestId: input.requestId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
