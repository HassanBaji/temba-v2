import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests } from "@repo/db";
import {
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  challengeRequestDeadline,
  challengeRequestTerms,
  postedStartProblem,
} from "@repo/domain/challenge-request";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForOperator } from "#src/challenge-requests/lock-request";
import { liveVenuesOfferingSport } from "#src/challenges/venues-for-sport";
import { type db } from "#src/db";
import { enqueueAt } from "#src/jobs/enqueue";
import { challengeRequestExpireJob } from "#src/jobs/specs";
import { notifyRequestSuggested } from "#src/notifications/notify-challenge-request";
import { operatorProcedure } from "#src/trpc";

type DbClient = typeof db;

export const suggestRequestTermsInput = z.object({
  requestId: z.string().uuid(),
  startsAt: z.date(),
  venueId: z.string().uuid().nullable().optional(),
});

export type SuggestRequestTermsInput = z.input<typeof suggestRequestTermsInput>;

function refuse(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * An Operator suggests another time, and another Venue when it differs: a
 * live Venue with the sport (the standing one unless named), a start still
 * open to an accept and within thirty days, and not the terms that already
 * stand. The request waits for the Team's answer, its expiry follows the new
 * start, and the Team is told. A suggestion still unanswered is replaced.
 */
export async function suggestRequestTerms(
  database: DbClient,
  args: SuggestRequestTermsInput & {
    operatorUserId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const input = suggestRequestTermsInput.parse(args);
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const m = messagesFor(locale);
  return database.transaction(async (tx) => {
    const { request, team } = await lockRequestForOperator(tx, {
      requestId: input.requestId,
      action: "suggest",
      now,
      locale,
    });
    const standing = challengeRequestTerms(request);
    const venueId = input.venueId ?? standing.venueId;
    if (
      venueId === standing.venueId &&
      input.startsAt.getTime() === standing.startsAt.getTime()
    ) {
      refuse(m.challengeRequest.errors.sameTerms);
    }
    const startProblem = postedStartProblem(input.startsAt, now);
    if (startProblem) {
      refuse(
        startProblem === "too_soon"
          ? m.challengeRequest.errors.postTooSoon
          : m.challengeRequest.errors.startTooFar(
              CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
            ),
      );
    }
    const offering = await liveVenuesOfferingSport(tx, request.sport, [
      venueId,
    ]);
    if (offering.length !== 1) {
      refuse(m.challenge.errors.venueSport[request.sport]);
    }

    const [suggested] = await tx
      .update(challengeRequests)
      .set({
        status: "suggested",
        suggestedVenueId: venueId,
        suggestedStartsAt: input.startsAt,
        suggestedAt: now,
        suggestionAcceptedAt: null,
        handledBy: args.operatorUserId,
        updatedAt: now,
      })
      .where(eq(challengeRequests.id, request.id))
      .returning();
    if (!suggested) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    }
    await enqueueAt(
      tx,
      challengeRequestExpireJob(suggested.id),
      challengeRequestDeadline(suggested),
    );
    await notifyRequestSuggested(tx, {
      requestId: suggested.id,
      team,
      operatorUserId: args.operatorUserId,
      suggestedAt: now,
    });
    return { id: suggested.id };
  });
}

export const suggestProcedure = operatorProcedure
  .input(suggestRequestTermsInput)
  .mutation(async ({ ctx, input }) => {
    const operator = await resolveAppUser(ctx.userId);
    return suggestRequestTerms(ctx.db, {
      ...input,
      operatorUserId: operator.id,
      locale: ctx.locale,
    });
  });
