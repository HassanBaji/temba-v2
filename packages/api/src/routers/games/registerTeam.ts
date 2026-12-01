import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { gameTeams, gameWaitlist, teamMembers, teams } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  FRIENDLY_TEAMS_ALLOWED,
  assertGameNotFrozen,
  assertMayRegisterOnHiddenGame,
  assertRegistrationOpen,
  assertUserPassesJoinGate,
  lockGameForAdmit,
  registeredGameTeamCount,
  requireGame,
  requireNotChallengeGame,
} from "#src/games/access";
import { assertPoolDrawNotPosted } from "#src/games/assert-pool-draw-not-posted";
import { admit } from "#src/games/admit";
import { throwIfAdmitRefused } from "#src/games/helpers/throw-if-admit-refused";
import { userAlreadyOnGame } from "#src/games/helpers/user-already-on-game";
import { userAllowedByLevelRange } from "#src/games/user-allowed-by-level-range";
import { enqueueWaitlistTeam } from "#src/games/enqueue-waitlist-team";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function registerTeam(
  database: DbClient,
  args: { gameId: string; userId: string; teamId: string; locale?: Locale },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  requireNotChallengeGame(game, locale);
  assertPoolDrawNotPosted(game, locale);
  const now = new Date();

  if (
    game.format !== "friendly_game" &&
    game.format !== "friendly_tournament"
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.registerTeamFriendly,
    });
  }
  if (game.registrationMode !== "team_only") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.individual,
    });
  }

  assertRegistrationOpen(game, now, locale);
  await assertGameNotFrozen(database, game, now, locale);

  const team = await database.query.teams.findFirst({
    where: eq(teams.id, args.teamId),
  });
  if (!team) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).team.notFound.title,
    });
  }

  const members = await database.query.teamMembers.findMany({
    where: eq(teamMembers.teamId, team.id),
  });
  // Game-side pair check, like the ones in admit, promote-waitlist and invites:
  // not the Team roster rule.
  if (members.length !== 2) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.incompleteTeams,
    });
  }
  if (!members.some((member) => member.userId === args.userId)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.teamMemberRequired,
    });
  }

  for (const member of members) {
    await assertUserPassesJoinGate(database, game, member.userId, locale);
  }
  await assertMayRegisterOnHiddenGame(database, game, args.userId, locale);

  const existing = await database.query.gameTeams.findFirst({
    where: and(eq(gameTeams.gameId, game.id), eq(gameTeams.teamId, team.id)),
    columns: { id: true },
  });
  if (existing) {
    throw new TRPCError({
      code: "CONFLICT",
      message: messagesFor(locale).game.errors.teamAlreadyRegistered,
    });
  }

  const alreadyWaitlistedTeam = await database.query.gameWaitlist.findFirst({
    where: and(
      eq(gameWaitlist.gameId, game.id),
      eq(gameWaitlist.teamId, team.id),
    ),
    columns: { id: true },
  });
  if (alreadyWaitlistedTeam) {
    throw new TRPCError({
      code: "CONFLICT",
      message: messagesFor(locale).game.errors.teamWaitlisted,
    });
  }

  for (const member of members) {
    if (await userAlreadyOnGame(database, game.id, member.userId)) {
      throw new TRPCError({
        code: "CONFLICT",
        message: messagesFor(locale).game.errors.partnerAlreadyRegistered,
      });
    }
  }

  for (const member of members) {
    if (!(await userAllowedByLevelRange(database, game, member.userId))) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: messagesFor(locale).level.rangeTeam,
      });
    }
  }

  return database.transaction(async (tx) => {
    const locked = await lockGameForAdmit(tx, game.id, locale);
    const teamCount = await registeredGameTeamCount(tx, locked.id);
    if (teamCount >= (locked.teamsAllowed ?? FRIENDLY_TEAMS_ALLOWED)) {
      await enqueueWaitlistTeam(tx, locked.id, team.id);
      return { ok: true as const, waitlisted: true as const };
    }
    throwIfAdmitRefused(
      await admit(tx, {
        game: locked,
        door: "register",
        party: { kind: "team", teamId: team.id },
        now,
        locale,
      }),
      locale,
      "team",
    );
    return { ok: true as const, waitlisted: false as const };
  });
}

export const registerTeamProcedure = protectedProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      teamId: z.string().uuid(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return registerTeam(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      teamId: input.teamId,
      locale: ctx.locale,
    });
  });
