import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import { challengeRequestTerms } from "@repo/domain/challenge-request";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForTeam } from "#src/challenge-requests/lock-request";
import {
  refuseUnseenTerms,
  seenTermsInput,
  type SeenTerms,
} from "#src/challenge-requests/seen-terms";
import { type db } from "#src/db";
import { removeJob } from "#src/jobs/enqueue";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";
import { notifyRequestWithdrawn } from "#src/notifications/notify-challenge-request";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

/**
 * "Decline": the Team turns the Operator's suggestion down. The time it asked
 * for is off the table by then, so the request is withdrawn and Operators are
 * told; the Team asks again for another time. A suggestion replaced since the
 * Team's page was loaded (`seen`) is not turned down unseen.
 */
export async function declineRequestSuggestion(
  database: DbClient,
  args: {
    requestId: string;
    userId: string;
    seen?: SeenTerms;
    now?: Date;
    locale?: Locale;
  },
) {
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  return database.transaction(async (tx) => {
    const { request } = await lockRequestForTeam(tx, {
      requestId: args.requestId,
      userId: args.userId,
      action: "decline_suggestion",
      now,
      locale,
    });
    refuseUnseenTerms(args.seen, challengeRequestTerms(request), locale);
    await tx
      .update(challengeRequests)
      .set({ status: "withdrawn", withdrawnAt: now, updatedAt: now })
      .where(eq(challengeRequests.id, request.id));
    await removeJob(tx, challengeRequestExpireJobKey(request.id));
    await notifyRequestWithdrawn(tx, {
      requestId: request.id,
      teamId: request.teamId,
      actorUserId: args.userId,
    });
    return { id: request.id };
  });
}

export const declineSuggestionProcedure = protectedProcedure
  .input(
    z.object({
      requestId: z.string().uuid(),
      seen: seenTermsInput.optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return declineRequestSuggestion(ctx.db, {
      requestId: input.requestId,
      seen: input.seen,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
