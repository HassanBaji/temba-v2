import { and, asc, eq, inArray } from "drizzle-orm";

import { matches, matchSets, type DbClient } from "@repo/db";

/** The completed score of each Game's Matches as one line, such as `6–3 4–6`. */
export async function matchScores(
  database: DbClient,
  gameIds: string[],
): Promise<Map<string, string>> {
  if (gameIds.length === 0) {
    return new Map();
  }
  const sets = await database
    .select({
      gameId: matches.gameId,
      slot1: matchSets.slot1GamesWon,
      slot2: matchSets.slot2GamesWon,
    })
    .from(matchSets)
    .innerJoin(matches, eq(matches.id, matchSets.matchId))
    .where(
      and(inArray(matches.gameId, gameIds), eq(matches.status, "completed")),
    )
    .orderBy(asc(matches.createdAt), asc(matchSets.setNumber));
  const lines = new Map<string, string>();
  for (const set of sets) {
    if (set.slot1 === null || set.slot2 === null) {
      continue;
    }
    const before = lines.get(set.gameId);
    const score = `${set.slot1}–${set.slot2}`;
    lines.set(set.gameId, before ? `${before} ${score}` : score);
  }
  return lines;
}
