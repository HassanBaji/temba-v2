import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForTeam } from "#src/challenge-requests/lock-request";
import { type db } from "#src/db";
import { removeJob } from "#src/jobs/enqueue";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";
import { notifyRequestWithdrawn } from "#src/notifications/notify-challenge-request";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

/**
 * Take a request back while it is still with Temba. Only someone who acts for
 * the Team may. Operators are told once one of them had picked it up, since a
 * field may need releasing; a request nobody answered goes quietly.
 */
export async function withdrawChallengeRequest(
  database: DbClient,
  args: { requestId: string; userId: string; now?: Date; locale?: Locale },
) {
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  return database.transaction(async (tx) => {
    const { request, state } = await lockRequestForTeam(tx, {
      requestId: args.requestId,
      userId: args.userId,
      action: "withdraw",
      now,
      locale,
    });
    await tx
      .update(challengeRequests)
      .set({ status: "withdrawn", withdrawnAt: now, updatedAt: now })
      .where(eq(challengeRequests.id, request.id));
    await removeJob(tx, challengeRequestExpireJobKey(request.id));
    if (state !== "requested") {
      await notifyRequestWithdrawn(tx, {
        requestId: request.id,
        teamId: request.teamId,
        actorUserId: args.userId,
      });
    }
    return { id: request.id };
  });
}

export const withdrawProcedure = protectedProcedure
  .input(z.object({ requestId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return withdrawChallengeRequest(ctx.db, {
      requestId: input.requestId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
