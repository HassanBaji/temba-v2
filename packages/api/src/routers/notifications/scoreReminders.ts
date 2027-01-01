import type { DbClient } from "@repo/db";
import { and, eq, exists, inArray, isNull, lte, ne } from "drizzle-orm";

import { gamePlayers, games, matches, MatchStatusEnum } from "@repo/db";
import type { ScoreReminder } from "@repo/domain/score-reminders";
import { sportOrDefault } from "@repo/domain/sport";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { queryHubGames, type HubQueryRow } from "#src/games/helpers/hub-list";
import { loadMatchSides, matchScoreStep } from "#src/games/match-score-step";

/**
 * The Matches the viewer played whose Game has ended with no score, newest
 * Game first (ADR-0129). Read from the Games rather than kept as rows, so a
 * score entered or a Match marked as not played clears it for every player,
 * and nothing else does.
 */
export async function listScoreReminders(
  database: DbClient,
  args: { userId: string; now?: Date },
): Promise<ScoreReminder[]> {
  const now = args.now ?? new Date();
  const rows = (await queryHubGames(
    database,
    and(
      isNull(games.cancelledAt),
      isNull(games.playedWithoutScoreAt),
      ne(games.format, "americano"),
      lte(games.windowEnd, now),
      inArray(
        games.id,
        database
          .select({ id: gamePlayers.gameId })
          .from(gamePlayers)
          .where(eq(gamePlayers.userId, args.userId)),
      ),
      exists(
        database
          .select({ id: matches.id })
          .from(matches)
          .where(
            and(
              eq(matches.gameId, games.id),
              eq(matches.status, MatchStatusEnum.PENDING),
              isNull(matches.notFinishedAt),
            ),
          ),
      ),
    ),
  )) as HubQueryRow[];
  const sidesOf = await loadMatchSides(database, rows);

  return rows
    .flatMap((row) =>
      row.matches.flatMap((match): (ScoreReminder & { order: number })[] => {
        const sides = sidesOf(row, match);
        if (
          !row.windowEnd ||
          matchScoreStep(row, match, sides, args.userId) !== "enter"
        ) {
          return [];
        }
        const isViewer = (player: { userId: string }) =>
          player.userId === args.userId;
        const [viewerSide, otherSide] = sides[0].some(isViewer)
          ? sides
          : [sides[1], sides[0]];
        return [
          {
            matchId: match.id,
            gameId: row.id,
            sport: sportOrDefault(row.sport),
            startsAt: row.windowStart ?? row.windowEnd,
            endedAt: row.windowEnd,
            venueName: row.venue?.name ?? null,
            partners: viewerSide
              .filter((player) => !isViewer(player))
              .map((player) => player.name),
            opponents: otherSide.map((player) => player.name),
            order: match.roundNumber ?? 0,
          },
        ];
      }),
    )
    .sort(
      (a, b) =>
        new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime() ||
        b.order - a.order,
    )
    .map(({ order: _order, ...reminder }) => reminder);
}

export const scoreReminders = protectedProcedure.query(async ({ ctx }) => {
  const appUser = await resolveAppUser(ctx.userId);
  return listScoreReminders(ctx.db, { userId: appUser.id });
});
