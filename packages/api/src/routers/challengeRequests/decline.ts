import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import { CHALLENGE_REQUEST_DECLINE_REASON_MAX } from "@repo/domain/challenge-request";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForOperator } from "#src/challenge-requests/lock-request";
import { type db } from "#src/db";
import { removeJob } from "#src/jobs/enqueue";
import { challengeRequestExpireJobKey } from "#src/jobs/specs";
import { notifyRequestDeclined } from "#src/notifications/notify-challenge-request";
import { operatorProcedure } from "#src/trpc";

type DbClient = typeof db;

export const declineChallengeRequestInput = z.object({
  requestId: z.string().uuid(),
  reason: z.string().max(1000).nullable().optional(),
});

export type DeclineChallengeRequestInput = z.input<
  typeof declineChallengeRequestInput
>;

/**
 * An Operator declines a request still with Temba, whether new, booking or
 * waiting on a suggestion, with an optional reason the Team reads. The request
 * closes, its expiry is dropped and the Team is told.
 */
export async function declineChallengeRequest(
  database: DbClient,
  args: DeclineChallengeRequestInput & {
    operatorUserId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const input = declineChallengeRequestInput.parse(args);
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const reason = input.reason?.trim() ?? "";
  if (reason.length > CHALLENGE_REQUEST_DECLINE_REASON_MAX) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).challengeRequest.errors.reasonTooLong(
        CHALLENGE_REQUEST_DECLINE_REASON_MAX,
      ),
    });
  }
  return database.transaction(async (tx) => {
    const { request, team } = await lockRequestForOperator(tx, {
      requestId: input.requestId,
      action: "decline",
      now,
      locale,
    });
    await tx
      .update(challengeRequests)
      .set({
        status: "declined",
        declinedAt: now,
        declineReason: reason.length > 0 ? reason : null,
        handledBy: args.operatorUserId,
        updatedAt: now,
      })
      .where(eq(challengeRequests.id, request.id));
    await removeJob(tx, challengeRequestExpireJobKey(request.id));
    await notifyRequestDeclined(tx, {
      requestId: request.id,
      team,
      operatorUserId: args.operatorUserId,
    });
    return { id: request.id };
  });
}

export const declineProcedure = operatorProcedure
  .input(declineChallengeRequestInput)
  .mutation(async ({ ctx, input }) => {
    const operator = await resolveAppUser(ctx.userId);
    return declineChallengeRequest(ctx.db, {
      ...input,
      operatorUserId: operator.id,
      locale: ctx.locale,
    });
  });
