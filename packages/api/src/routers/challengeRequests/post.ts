import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import {
  challengeRequests,
  challengeVenues,
  challenges,
  teamMembers,
  teams,
  user,
} from "@repo/db";
import {
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  challengeRequestTerms,
  postedChallengeClosesAt,
  postedStartProblem,
} from "@repo/domain/challenge-request";
import { sideSizeLabel } from "@repo/domain/game-shape";
import { PRICE_PER_PLAYER_MAX_FILS } from "@repo/domain/price-per-player";
import { teamRosterRule } from "@repo/domain/team-roster";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { lockRequestForOperator } from "#src/challenge-requests/lock-request";
import {
  refuseUnseenTerms,
  seenTermsInput,
} from "#src/challenge-requests/seen-terms";
import { checkProposalTerms } from "#src/challenges/proposal-terms";
import { type db } from "#src/db";
import { enqueueAt, removeJob } from "#src/jobs/enqueue";
import {
  challengeExpireJob,
  challengeRequestExpireJobKey,
} from "#src/jobs/specs";
import { notifyRequestPosted } from "#src/notifications/notify-challenge-request";
import { notifyRematchNudge } from "#src/notifications/notify-challenge";
import { teamDisplayName } from "#src/teams/helpers/team-display-name";
import { operatorProcedure } from "#src/trpc";

type DbClient = typeof db;

export const postChallengeRequestInput = z.object({
  requestId: z.string().uuid(),
  courtId: z.string().uuid().nullable().optional(),
  pricePerPlayerFils: z
    .number()
    .int()
    .min(0)
    .max(PRICE_PER_PLAYER_MAX_FILS)
    .nullable()
    .optional(),
  seen: seenTermsInput.optional(),
});

export type PostChallengeRequestInput = z.input<
  typeof postChallengeRequestInput
>;

function refuse(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * An Operator posts a request as a Challenge once the field is booked, from
 * requested or booking, never over an unanswered suggestion. The Team's rules
 * are read again: its Roster still fields the Format (padel: both players),
 * the standing Venue is live with the sport, a Court named is on that Venue
 * for that sport, and the standing start is still open to an accept. In one
 * transaction the Challenge goes on the board with that Venue, Court, start
 * and price, open until an hour before the start and posted in the name of
 * the User who asked; the request is linked to it and its own expiry dropped;
 * the Team is told, and so is the Team a Rematch named. Terms that changed
 * since the Operator's page was loaded (`seen`) are not posted unseen: the
 * field was booked for the ones on that page.
 */
export async function postChallengeRequest(
  database: DbClient,
  args: PostChallengeRequestInput & {
    operatorUserId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const input = postChallengeRequestInput.parse(args);
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const m = messagesFor(locale);
  return database.transaction(async (tx) => {
    const { request, team } = await lockRequestForOperator(tx, {
      requestId: input.requestId,
      action: "post",
      now,
      locale,
    });
    const terms = challengeRequestTerms(request);
    refuseUnseenTerms(input.seen, terms, locale);

    const roster = await tx
      .select({ name: user.name })
      .from(teamMembers)
      .innerJoin(user, eq(user.id, teamMembers.userId))
      .where(eq(teamMembers.teamId, team.id))
      .orderBy(teamMembers.createdAt);
    const teamName = teamDisplayName(
      team.name,
      roster.map((member) => member.name),
    );
    if (request.sport === "padel") {
      if (roster.length < teamRosterRule("padel").max) {
        refuse(m.challenge.errors.recheck.padelIncomplete(teamName));
      }
    } else {
      const side = request.sideSize ?? teamRosterRule("football").completeAt;
      if (roster.length < side) {
        refuse(
          m.challenge.errors.recheck.rosterShort(
            teamName,
            sideSizeLabel(side, locale),
          ),
        );
      }
    }

    const startProblem = postedStartProblem(terms.startsAt, now);
    if (startProblem) {
      refuse(
        startProblem === "too_soon"
          ? m.challengeRequest.errors.postTooSoon
          : m.challengeRequest.errors.startTooFar(
              CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
            ),
      );
    }
    const courtId = input.courtId ?? null;
    await checkProposalTerms(tx, {
      sport: request.sport,
      venueId: terms.venueId,
      courtId,
      startsAt: terms.startsAt,
      now,
      locale,
    });

    const expiresAt = postedChallengeClosesAt(terms.startsAt);
    const [challenge] = await tx
      .insert(challenges)
      .values({
        teamId: team.id,
        sport: request.sport,
        status: "open",
        postedBy: request.requestedBy,
        levelMinTenths: request.levelMinTenths,
        levelMaxTenths: request.levelMaxTenths,
        days: [],
        timings: [],
        exactSlots: [],
        durationMinutes: request.durationMinutes,
        sideSize: request.sideSize,
        note: request.note,
        nudgeTeamId: request.nudgeTeamId,
        expiresAt,
        venueId: terms.venueId,
        courtId,
        startsAt: terms.startsAt,
        pricePerPlayerFils: input.pricePerPlayerFils ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: challenges.id });
    if (!challenge) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    }
    await tx
      .insert(challengeVenues)
      .values({ challengeId: challenge.id, venueId: terms.venueId, rank: 0 });
    await enqueueAt(tx, challengeExpireJob(challenge.id), expiresAt);

    await tx
      .update(challengeRequests)
      .set({
        status: "posted",
        postedAt: now,
        handledBy: args.operatorUserId,
        challengeId: challenge.id,
        updatedAt: now,
      })
      .where(eq(challengeRequests.id, request.id));
    await removeJob(tx, challengeRequestExpireJobKey(request.id));

    await notifyRequestPosted(tx, {
      requestId: request.id,
      team,
      operatorUserId: args.operatorUserId,
      challengeId: challenge.id,
    });
    const nudgedTeam = request.nudgeTeamId
      ? await tx.query.teams.findFirst({
          where: eq(teams.id, request.nudgeTeamId),
          columns: { id: true, sport: true, createdBy: true, groupId: true },
        })
      : null;
    if (nudgedTeam) {
      await notifyRematchNudge(tx, {
        challengeId: challenge.id,
        nudgedTeam,
        posterTeamId: team.id,
        postedBy: request.requestedBy,
      });
    }
    return { id: request.id, challengeId: challenge.id };
  });
}

export const postProcedure = operatorProcedure
  .input(postChallengeRequestInput)
  .mutation(async ({ ctx, input }) => {
    const operator = await resolveAppUser(ctx.userId);
    return postChallengeRequest(ctx.db, {
      ...input,
      operatorUserId: operator.id,
      locale: ctx.locale,
    });
  });
