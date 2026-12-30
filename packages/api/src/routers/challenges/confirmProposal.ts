import { TRPCError } from "@trpc/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { challengeProposals, teams } from "@repo/db";
import {
  isChallengeOpen,
  isProposalPending,
} from "@repo/domain/challenge-clock";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { createChallengeGame } from "#src/challenges/challenge-game";
import { lockProposalWithChallenge } from "#src/challenges/lock-proposal";
import { type db } from "#src/db";
import { removeJob } from "#src/jobs/enqueue";
import { proposalExpireJobKey } from "#src/jobs/specs";
import { notifyProposalPassedOver } from "#src/notifications/notify-challenge";
import { userActsForTeam } from "#src/teams/acts-for-team";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

function refuse(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * "Confirm, make it a game": the posting Team confirms one pending Proposal.
 * Every propose rule is read again for both Teams, then, in one transaction,
 * the Challenge Game is created with no Group, registration closed and both
 * Game teams bound to the Teams. Both count for Temba Level. Padel seats
 * both pairs; football opens two empty sides of `side + 3` seats, the one
 * Match and its Score shell, and moves OVR once each Team confirms the score
 * (ADR-0069). The other pending Proposals are passed over and told.
 */
export async function confirmProposal(
  database: DbClient,
  args: { proposalId: string; userId: string; now?: Date; locale?: Locale },
) {
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const m = messagesFor(locale).challenge;
  return database.transaction(async (tx) => {
    const locked = await lockProposalWithChallenge(tx, args.proposalId);
    if (!locked) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: m.errors.proposalNotFound,
      });
    }
    const { proposal, challenge } = locked;
    if (!challenge) {
      throw new TRPCError({ code: "NOT_FOUND", message: m.detail.notFound });
    }
    const [posterTeam, proposingTeam] = await Promise.all([
      tx.query.teams.findFirst({ where: eq(teams.id, challenge.teamId) }),
      tx.query.teams.findFirst({ where: eq(teams.id, proposal.teamId) }),
    ]);
    if (!posterTeam || !(await userActsForTeam(tx, posterTeam, args.userId))) {
      throw new TRPCError({ code: "FORBIDDEN", message: m.errors.notActing });
    }
    if (
      proposingTeam &&
      (await userActsForTeam(tx, proposingTeam, args.userId))
    ) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: m.errors.confirmOwnProposal,
      });
    }
    const pendingRows = await tx.query.challengeProposals.findMany({
      where: and(
        eq(challengeProposals.challengeId, challenge.id),
        eq(challengeProposals.status, "pending"),
      ),
    });
    const live = pendingRows.filter((row) => isProposalPending(row, now));
    if (
      challenge.status !== "open" ||
      !isChallengeOpen(challenge, now, live.length > 0)
    ) {
      refuse(m.errors.notOpen);
    }
    if (!proposingTeam || !isProposalPending(proposal, now)) {
      refuse(m.errors.proposalNotPending);
    }

    const created = await createChallengeGame(tx, {
      challenge,
      proposal,
      posterTeam,
      proposingTeam,
      userId: args.userId,
      now,
      locale,
    });

    const passedOver = live.filter((row) => row.id !== proposal.id);
    if (passedOver.length > 0) {
      await tx
        .update(challengeProposals)
        .set({ status: "passed_over", decidedAt: now, updatedAt: now })
        .where(
          inArray(
            challengeProposals.id,
            passedOver.map((row) => row.id),
          ),
        );
    }
    for (const row of [proposal, ...passedOver]) {
      await removeJob(tx, proposalExpireJobKey(row.id));
    }
    const otherTeams =
      passedOver.length === 0
        ? []
        : await tx.query.teams.findMany({
            where: inArray(
              teams.id,
              passedOver.map((row) => row.teamId),
            ),
            columns: { id: true, sport: true, createdBy: true, groupId: true },
          });
    for (const row of passedOver) {
      const team = otherTeams.find((candidate) => candidate.id === row.teamId);
      if (team) {
        await notifyProposalPassedOver(tx, {
          challengeId: challenge.id,
          proposalId: row.id,
          proposingTeam: team,
          posterTeamId: posterTeam.id,
        });
      }
    }
    return created;
  });
}

export const confirmProposalProcedure = protectedProcedure
  .input(z.object({ proposalId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return confirmProposal(ctx.db, {
      proposalId: input.proposalId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
