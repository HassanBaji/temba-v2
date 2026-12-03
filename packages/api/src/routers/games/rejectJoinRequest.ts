import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { gameJoinRequests, GameJoinRequestStatusEnum } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { requirePendingGameJoinRequest } from "#src/games/join-requests";
import { notifyGameJoinDecided } from "#src/notifications/notify-requests";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function rejectJoinRequest(
  database: DbClient,
  args: { requestId: string; userId: string; locale?: Locale },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const { request, game } = await requirePendingGameJoinRequest(
    database,
    args.requestId,
    args.userId,
    "reject",
    locale,
  );
  await database.transaction(async (tx) => {
    const [updated] = await tx
      .update(gameJoinRequests)
      .set({
        status: GameJoinRequestStatusEnum.REJECTED,
        decidedBy: args.userId,
        updatedAt: new Date(),
      })
      .where(eq(gameJoinRequests.id, request.id))
      .returning();
    if (!updated) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to reject Game join request",
      });
    }
    await notifyGameJoinDecided(tx, {
      game,
      requesterUserId: request.userId,
      deciderUserId: args.userId,
      approved: false,
    });
  });
  return { ok: true as const };
}

export const rejectJoinRequestProcedure = protectedProcedure
  .input(z.object({ requestId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return rejectJoinRequest(ctx.db, {
      requestId: input.requestId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
