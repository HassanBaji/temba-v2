import {
  gamePlayers,
  games,
  gameTeamPlayers,
  gameTeams,
  matches,
  matchSets,
  user,
  venues,
} from "@repo/db/schema";
import { type TestDatabase } from "@repo/db/testing";

let count = 0;

export async function insertAccount(
  db: TestDatabase,
  values: Partial<typeof user.$inferInsert> = {},
) {
  count += 1;
  const [row] = await db
    .insert(user)
    .values({
      name: `Player ${count}`,
      email: `player${count}@example.com`,
      clerkId: `clerk_${count}`,
      ...values,
    })
    .returning();
  return row!;
}

export async function insertVenue(db: TestDatabase) {
  const [row] = await db
    .insert(venues)
    .values({ name: "Court Club", city: "Manama", country: "BH" })
    .returning();
  return row!;
}

/** A Friendly game with its Sides and one Match; `score` completes the Match. */
export async function insertGame(
  db: TestDatabase,
  args: {
    venueId: string;
    createdBy: string;
    players?: string[];
    score?: [number, number][];
    matchStatus?: "pending" | "completed" | "cancelled";
  } & Partial<typeof games.$inferInsert>,
) {
  const { players = [], score, matchStatus, ...values } = args;
  const [game] = await db
    .insert(games)
    .values({ playersAllowed: 4, ...values })
    .returning();
  const sides = await db
    .insert(gameTeams)
    .values([
      { gameId: game!.id, sideIndex: 1 },
      { gameId: game!.id, sideIndex: 2 },
    ])
    .returning();
  for (const [index, userId] of players.entries()) {
    const [seat] = await db
      .insert(gamePlayers)
      .values({ gameId: game!.id, userId })
      .returning();
    await db.insert(gameTeamPlayers).values({
      gameTeamId: sides[index < players.length / 2 ? 0 : 1]!.id,
      gamePlayerId: seat!.id,
      position: index % 2 === 0 ? "left" : "right",
    });
  }
  const status = matchStatus ?? (score ? "completed" : "pending");
  const [match] = await db
    .insert(matches)
    .values({
      gameId: game!.id,
      slot1GameTeamId: sides[0]!.id,
      slot2GameTeamId: sides[1]!.id,
      status,
      completedAt: status === "completed" ? game!.windowEnd : null,
    })
    .returning();
  if (score) {
    await db.insert(matchSets).values(
      score.map(([slot1GamesWon, slot2GamesWon], index) => ({
        matchId: match!.id,
        setNumber: index + 1,
        slot1GamesWon,
        slot2GamesWon,
      })),
    );
  }
  return { game: game!, match: match! };
}
