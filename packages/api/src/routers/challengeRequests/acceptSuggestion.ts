import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import {
  challengeRequestDeadline,
  challengeRequestTerms,
} from "@repo/domain/challenge-request";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForTeam } from "#src/challenge-requests/lock-request";
import {
  refuseUnseenTerms,
  seenTermsInput,
  type SeenTerms,
} from "#src/challenge-requests/seen-terms";
import { type db } from "#src/db";
import { enqueueAt } from "#src/jobs/enqueue";
import { challengeRequestExpireJob } from "#src/jobs/specs";
import { notifyRequestSuggestionAccepted } from "#src/notifications/notify-challenge-request";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

/**
 * "Accept the new time": the Team takes the Operator's suggestion. Its Venue
 * and start now stand, the request goes back to booking, its expiry follows
 * the new start, and Operators are told the field can be booked. A suggestion
 * replaced since the Team's page was loaded (`seen`) is not taken unseen.
 */
export async function acceptRequestSuggestion(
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
      action: "accept_suggestion",
      now,
      locale,
    });
    refuseUnseenTerms(args.seen, challengeRequestTerms(request), locale);
    const [accepted] = await tx
      .update(challengeRequests)
      .set({ status: "booking", suggestionAcceptedAt: now, updatedAt: now })
      .where(eq(challengeRequests.id, request.id))
      .returning();
    if (!accepted) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    }
    await enqueueAt(
      tx,
      challengeRequestExpireJob(accepted.id),
      challengeRequestDeadline(accepted),
    );
    await notifyRequestSuggestionAccepted(tx, {
      requestId: accepted.id,
      teamId: accepted.teamId,
      actorUserId: args.userId,
      acceptedAt: now,
    });
    return { id: accepted.id };
  });
}

export const acceptSuggestionProcedure = protectedProcedure
  .input(
    z.object({
      requestId: z.string().uuid(),
      seen: seenTermsInput.optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return acceptRequestSuggestion(ctx.db, {
      requestId: input.requestId,
      seen: input.seen,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
