import { TRPCError } from "@trpc/server";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { games, matches } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  assertGameOrganizer,
  gameFrozenReason,
  requireGame,
  type GameRow,
} from "#src/games/access";
import { resolveGameSeasonLink } from "#src/games/season-link";
import { scheduleSquadDue } from "#src/jobs/handlers/challenge.squad-due";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Only a Friendly game without a custom name is named after its window. */
function keepsItsName(game: GameRow) {
  return game.hasCustomName || game.format !== "friendly_game";
}

async function updateGameWindowOnGame(
  database: Tx,
  game: GameRow,
  windowStart: Date,
  windowEnd: Date,
  name: string,
  seasonId: string | null,
  locale: Locale,
  now: Date,
) {
  if (game.cancelledAt) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.editCancelled,
    });
  }
  if ((await gameFrozenReason(database, game, now)) === "played") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.played,
    });
  }
  if (windowEnd.getTime() < windowStart.getTime()) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).createGame.validation.finishAfterStart,
    });
  }

  const linked = game.groupId
    ? await resolveGameSeasonLink(database, {
        game,
        locale,
        seasonId,
        windowStart,
        now,
      })
    : null;
  await database
    .update(games)
    .set({
      windowStart,
      windowEnd,
      name: keepsItsName(game) ? game.name : name,
      seasonId: linked?.id ?? null,
      updatedAt: now,
    })
    .where(eq(games.id, game.id));

  if (game.format === "friendly_game") {
    const durationInMinutes = Math.max(
      0,
      Math.round((windowEnd.getTime() - windowStart.getTime()) / 60000),
    );
    await database
      .update(matches)
      .set({
        startTime: windowStart,
        endTime: windowEnd,
        durationInMinutes,
        updatedAt: now,
        // Moved to a later time, a Game marked as not played is on again.
        ...(windowEnd > now ? { notFinishedAt: null } : {}),
      })
      .where(eq(matches.gameId, game.id));
  }

  if (game.challengeId && game.sport === "football") {
    await scheduleSquadDue(database, game.id, windowStart, now);
  }
}

export async function updateGameWindow(
  database: typeof db,
  args: {
    gameId: string;
    userId: string;
    windowStart: Date;
    windowEnd: Date;
    name: string;
    /** Omitted keeps the Game's Season; `null` unlinks it. */
    seasonId?: string | null;
    locale?: Locale;
    now?: Date;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const game = await requireGame(database, args.gameId, locale);
  await assertGameOrganizer(database, game, args.userId, locale);
  await database.transaction(async (tx) => {
    await updateGameWindowOnGame(
      tx,
      game,
      args.windowStart,
      args.windowEnd,
      args.name,
      args.seasonId === undefined ? game.seasonId : args.seasonId,
      args.locale ?? DEFAULT_LOCALE,
      args.now ?? new Date(),
    );
  });
  return { ok: true as const };
}

export const updateWindow = protectedProcedure
  .input(
    z
      .object({
        gameId: z.string().uuid(),
        name: z.string().trim().min(1).max(255),
        windowStart: z.coerce.date(),
        windowEnd: z.coerce.date(),
        seasonId: z.string().uuid().nullable().optional(),
      })
      .refine(
        (value) => value.windowEnd.getTime() >= value.windowStart.getTime(),
        {
          message: "Finish time must be at or after start time",
          path: ["windowEnd"],
        },
      ),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return updateGameWindow(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      name: input.name,
      seasonId: input.seasonId,
      locale: ctx.locale,
    });
  });
