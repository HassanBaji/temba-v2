import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { gameJoinRequests, GameJoinRequestStatusEnum } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The requester takes back a Game join request still waiting; one already answered is left as it stands. */
export async function withdrawJoinRequest(
  database: DbClient,
  args: { gameId: string; userId: string },
) {
  const withdrawn = await database
    .delete(gameJoinRequests)
    .where(
      and(
        eq(gameJoinRequests.gameId, args.gameId),
        eq(gameJoinRequests.userId, args.userId),
        eq(gameJoinRequests.status, GameJoinRequestStatusEnum.PENDING),
      ),
    )
    .returning({ id: gameJoinRequests.id });
  return { ok: true as const, withdrawn: withdrawn.length > 0 };
}

export const withdrawJoinRequestProcedure = protectedProcedure
  .input(z.object({ gameId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return withdrawJoinRequest(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
    });
  });
