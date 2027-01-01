import { TRPCError } from "@trpc/server";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { z } from "zod";

import { games, matches, matchSets, type DbClient } from "@repo/db";

import { recordAdminAction } from "#src/admin/audit";
import { adminReason, type AdminActor } from "#src/admin/reason";
import { gameStatus } from "#src/admin/sql";
import { systemAdminProcedure } from "#src/trpc";

/**
 * Closes an ended Game as Played without a score, or takes that back
 * (ADR-0130). A Game with a score still waiting for an answer is not closed:
 * the score is there to correct or confirm. A score entered later wins.
 */
export async function setGameClosedWithoutScore(
  database: DbClient,
  args: {
    actor: AdminActor;
    id: string;
    closed: boolean;
    reason: string;
    now?: Date;
  },
) {
  const now = args.now ?? new Date();
  return database.transaction(async (tx) => {
    await tx
      .select({ id: games.id })
      .from(games)
      .where(eq(games.id, args.id))
      .for("update");
    const [game] = await tx
      .select({ id: games.id, status: gameStatus(now) })
      .from(games)
      .where(eq(games.id, args.id));
    if (!game) {
      throw new TRPCError({ code: "NOT_FOUND", message: "No such Game" });
    }
    const expected = args.closed ? "needs_score" : "played_without_score";
    if (game.status !== expected) {
      throw new TRPCError({
        code: "CONFLICT",
        message: args.closed
          ? "Only a Game that has ended and still needs a score can be closed"
          : "This Game is not closed as played without a score",
      });
    }
    if (args.closed) {
      const [entered] = await tx
        .select({ id: matchSets.id })
        .from(matchSets)
        .innerJoin(matches, eq(matches.id, matchSets.matchId))
        .where(
          and(
            eq(matches.gameId, game.id),
            isNotNull(matchSets.slot1GamesWon),
            isNotNull(matchSets.slot2GamesWon),
            sql`${matches.status} <> 'cancelled'`,
          ),
        )
        .limit(1);
      if (entered) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "A score was entered and is waiting to be confirmed. Correct it instead of closing the Game.",
        });
      }
    }
    await tx
      .update(games)
      .set({ playedWithoutScoreAt: args.closed ? now : null, updatedAt: now })
      .where(eq(games.id, game.id));
    await recordAdminAction(tx, {
      actor: args.actor,
      action: args.closed ? "game_closed_without_score" : "game_close_undone",
      target: { type: "game", id: game.id },
      before: { playedWithoutScore: !args.closed },
      after: { playedWithoutScore: args.closed },
      reason: args.reason,
    });
    return { closed: args.closed };
  });
}

export const setClosedWithoutScore = systemAdminProcedure
  .input(
    z.object({
      id: z.string().uuid(),
      closed: z.boolean(),
      reason: adminReason,
    }),
  )
  .mutation(({ ctx, input }) =>
    setGameClosedWithoutScore(ctx.db, { ...input, actor: ctx.admin }),
  );
