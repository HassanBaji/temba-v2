import { and, eq, inArray } from "drizzle-orm";

import type { DbClient } from "@repo/db";
import { ratings } from "@repo/db";

import type { HubListRow, HubListSideOccupant } from "#src/games/utils";

/** Puts each seated player's padel Level band beside their name on a Game card. */
export async function withSeatLevels(
  database: DbClient,
  rows: HubListRow[],
): Promise<HubListRow[]> {
  const userIds = new Set(
    rows.flatMap((row) =>
      row.sides.flatMap((side) =>
        [side.left, side.right].flatMap((occupant) =>
          occupant ? [occupant.userId] : [],
        ),
      ),
    ),
  );
  if (userIds.size === 0) {
    return rows;
  }
  const ratingRows = await database.query.ratings.findMany({
    where: and(
      inArray(ratings.userId, [...userIds]),
      eq(ratings.sport, "padel"),
    ),
    columns: { userId: true, levelBand: true },
  });
  const bandByUserId = new Map(
    ratingRows.map((row) => [row.userId, row.levelBand]),
  );
  const withLevel = (occupant: HubListSideOccupant | null) =>
    occupant && {
      ...occupant,
      levelBand: bandByUserId.get(occupant.userId) ?? null,
    };
  return rows.map((row) => ({
    ...row,
    sides: row.sides.map((side) => ({
      ...side,
      left: withLevel(side.left),
      right: withLevel(side.right),
    })),
  }));
}
