import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeProposals, challenges, teams } from "@repo/db";
import { isChallengeOpen } from "@repo/domain/challenge-clock";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { createChallengeGame } from "#src/challenges/challenge-game";
import { type db } from "#src/db";
import { userActsForTeam } from "#src/teams/acts-for-team";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

function refuse(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * Accept a posted Challenge for a Team the User acts for: the first Team
 * through the Proposal's gate gets the Game (same sport, not the poster and
 * sharing no member with it, Roster at least the Format's side, Team Level
 * inside the Level wanted). In one transaction a Proposal carrying the
 * Challenge's Venue, Court, start and price is written for the Team and
 * becomes the Challenge Game as a confirmed one does; both Teams are told.
 * Accepting is final, so a User who also acts for the posting Team is
 * refused, as `confirmProposal` refuses one who acts for both: nobody settles
 * a Challenge for both sides. Two Teams accepting at once: the row lock lets
 * one through and the other reads "no longer open".
 */
export async function acceptChallenge(
  database: DbClient,
  args: {
    challengeId: string;
    teamId: string;
    userId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const m = messagesFor(locale).challenge;
  return database.transaction(async (tx) => {
    const [challenge] = await tx
      .select()
      .from(challenges)
      .where(eq(challenges.id, args.challengeId))
      .for("update");
    if (!challenge) {
      throw new TRPCError({ code: "NOT_FOUND", message: m.detail.notFound });
    }
    if (!challenge.startsAt || !challenge.venueId) {
      refuse(m.errors.notPosted);
    }
    if (!isChallengeOpen(challenge, now)) {
      refuse(m.errors.notOpen);
    }
    const [posterTeam, acceptingTeam] = await Promise.all([
      tx.query.teams.findFirst({ where: eq(teams.id, challenge.teamId) }),
      tx.query.teams.findFirst({ where: eq(teams.id, args.teamId) }),
    ]);
    if (
      !acceptingTeam ||
      !(await userActsForTeam(tx, acceptingTeam, args.userId))
    ) {
      throw new TRPCError({ code: "FORBIDDEN", message: m.errors.notActing });
    }
    if (!posterTeam) {
      refuse(m.errors.notOpen);
    }
    if (acceptingTeam.sport !== challenge.sport) {
      refuse(m.posted.noTeam[challenge.sport]);
    }
    if (
      acceptingTeam.id !== posterTeam.id &&
      (await userActsForTeam(tx, posterTeam, args.userId))
    ) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: m.errors.acceptOwnChallenge,
      });
    }

    const [proposal] = await tx
      .insert(challengeProposals)
      .values({
        challengeId: challenge.id,
        teamId: acceptingTeam.id,
        proposedBy: args.userId,
        venueId: challenge.venueId,
        courtId: challenge.courtId,
        startsAt: challenge.startsAt,
        pricePerPlayerFils: challenge.pricePerPlayerFils,
        expiresAt: challenge.expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!proposal) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    }
    return createChallengeGame(tx, {
      challenge,
      proposal,
      posterTeam,
      proposingTeam: acceptingTeam,
      userId: args.userId,
      now,
      locale,
    });
  });
}

export const acceptProcedure = protectedProcedure
  .input(
    z.object({ challengeId: z.string().uuid(), teamId: z.string().uuid() }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return acceptChallenge(ctx.db, {
      challengeId: input.challengeId,
      teamId: input.teamId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
