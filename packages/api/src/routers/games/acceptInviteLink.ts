import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { gameInviteLinks, gamePlayers } from "@repo/db";

import {
  type FootballPosition,
  type FootballRole,
} from "@repo/domain/football-lineup";
import { awaitsOrganizerTeams } from "@repo/domain/alone-teams";
import { isFootballGame } from "@repo/domain/game-shape";
import {
  footballPositionSchema,
  footballRoleSchema,
} from "@repo/validators/football";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { isGroupMember, requireGame } from "#src/games/access";
import { assertPoolDrawNotPosted } from "#src/games/assert-pool-draw-not-posted";
import { assertKeeperSeatOpen } from "#src/games/football-lineup";
import { userAlreadyOnGame } from "#src/games/helpers/user-already-on-game";
import {
  admitInviteeToGroup,
  assertGameInviteDoorsOpen,
} from "#src/games/invites";
import { askToJoinIfApprovalRequired } from "#src/games/join-requests";
import { userAllowedByLevelRange } from "#src/games/user-allowed-by-level-range";
import { isBlockedFromGroup } from "#src/groups/helpers/is-blocked-from-group";
import { acceptLink, throwInviteFrozen } from "#src/invites/doors";
import { isPartnerRequiredGame } from "@repo/domain/tournament-rounds";

type DbClient = typeof db;

export async function acceptInviteLink(
  database: DbClient,
  args: {
    token: string;
    userId: string;
    sideIndex?: number;
    position?: "left" | "right" | "either";
    football?: { role: FootballRole; position: FootballPosition };
    /** Alone only, before the teams are made: the side asked for; left out is Either. */
    preferredSide?: "left" | "right";
    /** False sits as a guest on a public Game without joining its Group. */
    joinGroup?: boolean;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const link = await database.query.gameInviteLinks.findFirst({
    where: eq(gameInviteLinks.token, args.token),
  });
  if (!link) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).invite.errors.linkInvalid,
    });
  }
  const game = await requireGame(database, link.gameId, locale);
  assertPoolDrawNotPosted(game, locale);
  await assertGameInviteDoorsOpen(database, game, undefined, locale);

  if (args.football && !isFootballGame(game)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).football.errors.roleOnFootball,
    });
  }

  if (args.preferredSide && !awaitsOrganizerTeams(game)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).aloneTeams.errors.sideOnlyAloneOnly,
    });
  }

  if (await userAlreadyOnGame(database, game.id, args.userId)) {
    return {
      gameId: game.id,
      outcome: "already" as const,
      waitlisted: false as const,
      joinedGroup: false,
    };
  }

  if (!(await userAllowedByLevelRange(database, game, args.userId))) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).level.rangeOutside,
    });
  }

  if (isPartnerRequiredGame(game)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).tournament.errors.partnerRequired,
    });
  }

  if (args.football?.role === "keeper") {
    await assertKeeperSeatOpen(database, game.id, undefined, locale);
  }

  const heldSeat =
    args.football != null
      ? ({ kind: "football", ...args.football } as const)
      : args.sideIndex != null && args.position
        ? ({
            kind: "position",
            sideIndex: args.sideIndex,
            position: args.position,
          } as const)
        : null;
  const requested = await database.transaction(async (tx) => {
    if (game.registrationMode === "team_only") {
      return null;
    }
    // Approval would seat nobody the Group has blocked from a private Game.
    if (
      game.requiresApproval &&
      game.groupId &&
      !game.isPublic &&
      !(await isGroupMember(tx, game.groupId, args.userId)) &&
      (await isBlockedFromGroup(tx, game.groupId, args.userId))
    ) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: messagesFor(locale).group.errors.cannotJoin,
      });
    }
    return askToJoinIfApprovalRequired(tx, {
      game,
      userId: args.userId,
      ask: {
        heldSeat,
        preferredSide: args.preferredSide,
        inviteLinkId: link.id,
        joinGroup: args.joinGroup,
      },
      locale,
    });
  });
  if (requested) {
    return {
      gameId: game.id,
      outcome: "requested" as const,
      waitlisted: false as const,
      joinedGroup: false,
    };
  }

  const { accepted, joinedGroup } = await database.transaction(async (tx) => {
    const group = await admitInviteeToGroup(tx, game, args.userId, locale, {
      joinGroup: args.joinGroup,
    });
    const accepted = await acceptLink(tx, "game", {
      token: args.token,
      userId: args.userId,
      locale,
      seat:
        args.sideIndex != null && args.position
          ? { sideIndex: args.sideIndex, position: args.position }
          : undefined,
    });
    if (!accepted.ok) {
      if (accepted.reason === "seat_required") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: messagesFor(locale).game.errors.pickVacantPosition,
        });
      }
      if (accepted.reason === "frozen") {
        throwInviteFrozen(
          { kind: "game", id: game.id },
          "accept",
          "frozen",
          locale,
        );
      }
      throw new TRPCError({
        code: "NOT_FOUND",
        message: messagesFor(locale).invite.errors.linkInvalid,
      });
    }
    const seated = !accepted.waitingForPartner && !accepted.waitlisted;
    if (seated && (args.football || args.preferredSide)) {
      await tx
        .update(gamePlayers)
        .set({
          ...(args.football
            ? {
                footballRole: args.football.role,
                footballPosition: args.football.position,
              }
            : {}),
          ...(args.preferredSide ? { preferredSide: args.preferredSide } : {}),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(gamePlayers.gameId, game.id),
            eq(gamePlayers.userId, args.userId),
          ),
        );
    }
    return { accepted, joinedGroup: group.joined };
  });
  if (accepted.waitingForPartner) {
    return {
      gameId: game.id,
      outcome: "waiting_for_partner" as const,
      waitlisted: false as const,
      joinedGroup,
    };
  }
  return {
    gameId: game.id,
    outcome: accepted.waitlisted
      ? ("waitlisted" as const)
      : ("registered" as const),
    waitlisted: accepted.waitlisted ?? false,
    joinedGroup,
  };
}

export const acceptInviteLinkProcedure = protectedProcedure
  .input(
    z.object({
      token: z.string().min(1).max(64),
      sideIndex: z.number().int().min(1).optional(),
      position: z.enum(["left", "right", "either"]).optional(),
      football: z
        .object({
          role: footballRoleSchema,
          position: footballPositionSchema,
        })
        .optional(),
      preferredSide: z.enum(["left", "right"]).optional(),
      joinGroup: z.boolean().optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return acceptInviteLink(ctx.db, {
      token: input.token,
      userId: appUser.id,
      sideIndex: input.sideIndex,
      position: input.position,
      football: input.football,
      preferredSide: input.preferredSide,
      joinGroup: input.joinGroup,
      locale: ctx.locale,
    });
  });
