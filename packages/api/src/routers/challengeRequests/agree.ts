import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForOperator } from "#src/challenge-requests/lock-request";
import { type db } from "#src/db";
import { notifyRequestAgreed } from "#src/notifications/notify-challenge-request";
import { operatorProcedure } from "#src/trpc";

type DbClient = typeof db;

/**
 * An Operator agrees to a request as asked and goes to book the field. The
 * request moves to booking and the Team is told; its Venue, start and expiry
 * stay as they are.
 */
export async function agreeToChallengeRequest(
  database: DbClient,
  args: {
    requestId: string;
    operatorUserId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  return database.transaction(async (tx) => {
    const { request, team } = await lockRequestForOperator(tx, {
      requestId: args.requestId,
      action: "agree",
      now,
      locale,
    });
    await tx
      .update(challengeRequests)
      .set({
        status: "booking",
        agreedAt: now,
        handledBy: args.operatorUserId,
        updatedAt: now,
      })
      .where(eq(challengeRequests.id, request.id));
    await notifyRequestAgreed(tx, {
      requestId: request.id,
      team,
      operatorUserId: args.operatorUserId,
    });
    return { id: request.id };
  });
}

export const agreeProcedure = operatorProcedure
  .input(z.object({ requestId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const operator = await resolveAppUser(ctx.userId);
    return agreeToChallengeRequest(ctx.db, {
      requestId: input.requestId,
      operatorUserId: operator.id,
      locale: ctx.locale,
    });
  });
