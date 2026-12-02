import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { games } from "@repo/db";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  assertGameOrganizer,
  requireGame,
  requireNotChallengeGame,
} from "#src/games/access";
import { assertJoinSettingsAllowed } from "#src/games/join-settings";

/**
 * Require approval and Hidden, changed after create. Neither moves a seat:
 * turning approval off admits no request still waiting, and hiding a Game
 * keeps everyone already on it.
 */
export async function updateGameJoinSettings(
  database: typeof db,
  args: {
    gameId: string;
    userId: string;
    requiresApproval?: boolean;
    isHidden?: boolean;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  await assertGameOrganizer(database, game, args.userId, locale);
  requireNotChallengeGame(game, locale);
  if (game.cancelledAt) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.editCancelled,
    });
  }
  const requiresApproval = args.requiresApproval ?? game.requiresApproval;
  const isHidden = args.isHidden ?? game.isHidden;
  assertJoinSettingsAllowed(game, { requiresApproval, isHidden }, locale);
  await database
    .update(games)
    .set({ requiresApproval, isHidden, updatedAt: new Date() })
    .where(eq(games.id, game.id));
  return { ok: true as const };
}

export const updateJoinSettings = protectedProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      requiresApproval: z.boolean().optional(),
      isHidden: z.boolean().optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return updateGameJoinSettings(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      requiresApproval: input.requiresApproval,
      isHidden: input.isHidden,
      locale: ctx.locale,
    });
  });
