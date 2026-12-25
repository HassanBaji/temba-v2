import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { gameJoinRequests, GameJoinRequestStatusEnum } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { castJoinRequestVote } from "#src/games/join-request-votes";
import { requirePendingGameJoinRequest } from "#src/games/join-requests";
import { notifyGameJoinDecided } from "#src/notifications/notify-requests";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * An Organizer's decline ends the request. A registered player's is a no
 * vote: the players can no longer let the requester in, and the request keeps
 * waiting for an Organizer (ADR-0127).
 */
export async function rejectJoinRequest(
  database: DbClient,
  args: { requestId: string; userId: string; locale?: Locale },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  await database.transaction(async (tx) => {
    const { request, game, decidesAs } = await requirePendingGameJoinRequest(
      tx,
      args.requestId,
      args.userId,
      "reject",
      locale,
    );
    if (decidesAs === "player") {
      await castJoinRequestVote(tx, {
        requestId: request.id,
        userId: args.userId,
        approved: false,
        now: new Date(),
      });
      return;
    }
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
