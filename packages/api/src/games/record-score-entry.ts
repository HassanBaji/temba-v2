import { asc, desc, eq } from "drizzle-orm";

import {
  matchScoreEntries,
  matchSets,
  type DbClient,
  type DbTx,
} from "@repo/db";

/**
 * Appends the Match's score as it now stands to its score history
 * (ADR-0131). Call it in the transaction of every door that writes Sets,
 * after the last write. A score that reads the same as the last entry, and a
 * Match that never had one, add nothing.
 */
export async function recordScoreEntry(
  tx: DbClient | DbTx,
  args: {
    matchId: string;
    userId: string | null;
    source?: "player" | "admin";
  },
) {
  const [sets, last] = await Promise.all([
    tx.query.matchSets.findMany({
      where: eq(matchSets.matchId, args.matchId),
      columns: { slot1GamesWon: true, slot2GamesWon: true },
      orderBy: asc(matchSets.setNumber),
    }),
    tx.query.matchScoreEntries.findFirst({
      where: eq(matchScoreEntries.matchId, args.matchId),
      columns: { sets: true },
      orderBy: [desc(matchScoreEntries.createdAt), desc(matchScoreEntries.id)],
    }),
  ]);
  const score = sets.flatMap((set): [number, number][] =>
    set.slot1GamesWon === null || set.slot2GamesWon === null
      ? []
      : [[set.slot1GamesWon, set.slot2GamesWon]],
  );
  if (JSON.stringify(score) === JSON.stringify(last?.sets ?? [])) {
    return;
  }
  await tx.insert(matchScoreEntries).values({
    matchId: args.matchId,
    sets: score,
    enteredByUserId: args.userId,
    source: args.source ?? "player",
    createdAt: new Date(),
  });
}
