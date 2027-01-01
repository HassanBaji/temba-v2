import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { activityEvents, games, type DbClient } from "@repo/db";
import type { Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";

import { ratingNumber, ratingText } from "#src/admin/rating-view";
import { adminProcedure } from "#src/trpc";

const CHANGES_SHOWN = 200;

/** Every change of one sport's Temba Level, oldest first, the latest 200. Never both sports at once. */
export async function loadPlayerRatingHistory(
  database: DbClient,
  args: { id: string; sport: Sport },
) {
  const rows = await database
    .select({
      id: activityEvents.id,
      createdAt: activityEvents.createdAt,
      data: activityEvents.data,
      gameId: games.id,
      gameName: games.name,
      gameStart: games.windowStart,
    })
    .from(activityEvents)
    .leftJoin(games, eq(games.id, activityEvents.gameId))
    .where(
      and(
        eq(activityEvents.userId, args.id),
        eq(activityEvents.type, "rating_changed"),
        eq(activityEvents.sport, args.sport),
      ),
    )
    .orderBy(desc(activityEvents.createdAt), desc(activityEvents.id))
    .limit(CHANGES_SHOWN);
  return rows.reverse().flatMap(({ data, ...row }) =>
    data.muAfter == null
      ? []
      : [
          {
            ...row,
            source: data.source ?? "match",
            before:
              data.muBefore == null
                ? null
                : ratingText(args.sport, data.muBefore),
            after: ratingText(args.sport, data.muAfter),
            value: ratingNumber(args.sport, data.muAfter),
          },
        ],
  );
}

export const playerRatingHistory = adminProcedure
  .input(z.object({ id: z.string().uuid(), sport: sportSchema }))
  .query(({ ctx, input }) => loadPlayerRatingHistory(ctx.db, input));
