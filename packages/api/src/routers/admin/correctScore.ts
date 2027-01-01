import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import {
  matches,
  matchEvents,
  matchGoals,
  matchSets,
  MatchStatusEnum,
} from "@repo/db";
import { FOOTBALL_GOALS_MAX } from "@repo/domain/football-lineup";
import { FRIENDLY_SET_GAMES_MAX } from "@repo/domain/friendly-game-results";
import { matchOutcome } from "@repo/domain/match-outcome";

import { recordAdminAction } from "#src/admin/audit";
import { adminReason, type AdminActor } from "#src/admin/reason";
import { type db } from "#src/db";
import { requireGame } from "#src/games/access";
import { knockoutMatchIsLevel } from "#src/games/knockout-advance";
import { lockMatch } from "#src/games/lock-rows";
import { clearMatchResultConfirmations } from "#src/games/match-result-confirmations";
import { recordScoreEntry } from "#src/games/record-score-entry";
import { requireMatchOnGame } from "#src/games/require-match-on-game";
import { runMatchCompletionEffect } from "#src/games/run-match-completion-effect";
import { removeJob } from "#src/jobs/enqueue";
import { scoreStandsJobKey } from "#src/jobs/specs";
import { reportWrongScore } from "#src/routers/games/reportWrongScore";
import { systemAdminProcedure } from "#src/trpc";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
type Score = [number, number][];

/**
 * Keeps each side's named scorers while they still fit its new goals, and
 * drops them all for a side they no longer fit: who scored fewer is not
 * something an Admin can know from a score.
 */
async function goalsThatStillFit(
  database: DbClient,
  match: typeof matches.$inferSelect,
  score: [number, number],
) {
  const [goals, teams] = await Promise.all([
    database.query.matchGoals.findMany({
      where: eq(matchGoals.matchId, match.id),
      columns: { userId: true, goals: true },
    }),
    database.query.gameTeams.findMany({
      where: (team, { inArray }) =>
        inArray(
          team.id,
          [match.slot1GameTeamId, match.slot2GameTeamId].filter(
            (id) => id !== null,
          ),
        ),
      columns: { id: true },
      with: {
        players: { with: { gamePlayer: { columns: { userId: true } } } },
      },
    }),
  ]);
  return [match.slot1GameTeamId, match.slot2GameTeamId].flatMap(
    (teamId, side) => {
      const users = new Set(
        teams
          .find((team) => team.id === teamId)
          ?.players.map((link) => link.gamePlayer.userId),
      );
      const named = goals.filter((goal) => users.has(goal.userId));
      const total = named.reduce((sum, goal) => sum + goal.goals, 0);
      return total <= (score[side] ?? 0) ? named : [];
    },
  );
}

/**
 * Corrects the score of a Match that has one. A completed Match is reopened
 * the way an Organizer's wrong score report reopens it, which takes its rating
 * moves back, and completed again with the new score, all in one transaction.
 * It is refused wherever that reversal is: a later padel Rated Match, or a
 * next Knockout Match that has begun. A Match that had stood unconfirmed
 * still moves no Level.
 */
export async function correctMatchScore(
  database: DbClient,
  args: {
    actor: AdminActor;
    gameId: string;
    matchId: string;
    sets: Score;
    reason: string;
  },
) {
  const game = await requireGame(database, args.gameId);
  const match = await requireMatchOnGame(database, game.id, args.matchId);
  const football = game.sport === "football";
  const most = football ? FOOTBALL_GOALS_MAX : FRIENDLY_SET_GAMES_MAX;
  if (
    (football && args.sets.length !== 1) ||
    args.sets.some((set) => set.some((value) => value > most))
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: football
        ? `A football score is one result of up to ${most} goals a side`
        : `A set holds up to ${most} games a side`,
    });
  }
  if (game.cancelledAt) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "This Game was cancelled",
    });
  }

  await database.transaction(async (tx) => {
    const wasCompleted = match.status === MatchStatusEnum.COMPLETED;
    const stored = await tx.query.matchSets.findMany({
      where: eq(matchSets.matchId, match.id),
      orderBy: asc(matchSets.setNumber),
    });
    const before = stored.flatMap(
      (set): Score =>
        set.slot1GamesWon === null || set.slot2GamesWon === null
          ? []
          : [[set.slot1GamesWon, set.slot2GamesWon]],
    );
    if (before.length === 0 || match.status === MatchStatusEnum.CANCELLED) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This Match has no score to correct",
      });
    }
    if (wasCompleted && JSON.stringify(before) === JSON.stringify(args.sets)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "That is the score it already has",
      });
    }
    const outcome = matchOutcome(
      args.sets.map(([slot1GamesWon, slot2GamesWon]) => ({
        slot1GamesWon,
        slot2GamesWon,
      })),
    );
    if (
      outcome.result === "none" ||
      knockoutMatchIsLevel(match, outcome.result)
    ) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "A Knockout Match needs a winner",
      });
    }
    const goals = football
      ? await goalsThatStillFit(tx, match, args.sets[0] ?? [0, 0])
      : [];
    if (wasCompleted) {
      await reportWrongScore(tx, {
        gameId: game.id,
        matchId: match.id,
        userId: args.actor.userId,
        asAdmin: true,
      });
    }
    await lockMatch(tx, match.id);

    await tx.delete(matchSets).where(eq(matchSets.matchId, match.id));
    await tx.insert(matchSets).values(
      args.sets.map(([slot1GamesWon, slot2GamesWon], index) => ({
        matchId: match.id,
        setNumber: index + 1,
        slot1GamesWon,
        slot2GamesWon,
      })),
    );
    await recordScoreEntry(tx, {
      matchId: match.id,
      userId: args.actor.userId,
      source: "admin",
    });
    if (football) {
      await tx.delete(matchEvents).where(eq(matchEvents.matchId, match.id));
      await tx.delete(matchGoals).where(eq(matchGoals.matchId, match.id));
      if (goals.length > 0) {
        await tx
          .insert(matchGoals)
          .values(goals.map((goal) => ({ ...goal, matchId: match.id })));
      }
    }
    await tx
      .update(matches)
      .set({ notFinishedAt: null, updatedAt: new Date() })
      .where(eq(matches.id, match.id));
    await clearMatchResultConfirmations(tx, match.id);
    await removeJob(tx, scoreStandsJobKey(match.id));
    await runMatchCompletionEffect(tx, game, match.id, {
      stoodUnconfirmed: match.stoodUnconfirmedAt !== null,
    });
    await recordAdminAction(tx, {
      actor: args.actor,
      action: "score_corrected",
      target: { type: "game", id: game.id },
      before: { matchId: match.id, score: before },
      after: { matchId: match.id, score: args.sets },
      reason: args.reason,
    });
  });
  return { ok: true as const };
}

const setValue = z.number().int().min(0).max(FOOTBALL_GOALS_MAX);

export const correctScore = systemAdminProcedure
  .input(
    z.object({
      gameId: z.string().uuid(),
      matchId: z.string().uuid(),
      sets: z
        .array(z.tuple([setValue, setValue]))
        .min(1)
        .max(5),
      reason: adminReason,
    }),
  )
  .mutation(({ ctx, input }) =>
    correctMatchScore(ctx.db, { ...input, actor: ctx.admin }),
  );
