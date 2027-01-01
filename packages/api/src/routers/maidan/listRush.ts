import type { DbClient } from "@repo/db";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { games } from "@repo/db";
import type { Sport } from "@repo/domain/sport";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { sportSchema } from "@repo/validators/sport";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import {
  applyViewerLevelRangeToHubRows,
  queryHubGames,
  toHubListRow,
  viewerHubContext,
  type HubQueryRow,
} from "#src/games/helpers/hub-list";
import { hubGameMayBeLive } from "#src/games/helpers/hub-may-be-live";
import { withSeatLevels } from "#src/games/helpers/hub-seat-levels";
import type { HubListRow } from "#src/games/utils";
import { gameListTime, isGameLive } from "#src/home/upcoming-games";
import { protectedProcedure } from "#src/trpc";

/**
 * Rush games of one sport: the Public Games with no Group, which only an
 * Operator creates (ADR-0122), that are not hidden, cancelled or over,
 * soonest first, as Games hub rows. The ones the viewer already joined stay
 * listed, unlike on the Games hub's Public tab.
 */
export async function listRush(
  database: DbClient,
  args: { userId: string; sport: Sport; now?: Date; locale?: Locale },
): Promise<HubListRow[]> {
  const now = args.now ?? new Date();
  const viewer = await viewerHubContext(
    database,
    args.userId,
    args.locale ?? DEFAULT_LOCALE,
  );
  const rows = await queryHubGames(
    database,
    and(
      eq(games.isPublic, true),
      isNull(games.groupId),
      eq(games.sport, args.sport),
      eq(games.isHidden, false),
      isNull(games.cancelledAt),
      hubGameMayBeLive(database, now),
    ),
  );
  const live = (rows as HubQueryRow[])
    .filter((row) => isGameLive(row, now))
    .sort((a, b) => gameListTime(a).getTime() - gameListTime(b).getTime());
  const hubRows = await applyViewerLevelRangeToHubRows(
    database,
    live.map((row) => toHubListRow(row, viewer, now)),
    live,
    args.userId,
  );
  return withSeatLevels(database, hubRows);
}

export const listRushProcedure = protectedProcedure
  .input(z.object({ sport: sportSchema }))
  .query(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return listRush(ctx.db, {
      userId: appUser.id,
      sport: input.sport,
      locale: ctx.locale,
    });
  });
