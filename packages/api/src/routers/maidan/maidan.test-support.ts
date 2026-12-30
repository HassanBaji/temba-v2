import { games } from "@repo/db/schema";
import type { TestDatabase } from "@repo/db/testing";

type GameInsert = typeof games.$inferInsert;

const WINDOW_MS = 90 * 60 * 1000;

/**
 * A Rush game written straight to the table: a Public Game with no Group, as
 * an Operator creates one, over a 90 minute window. The overrides make the
 * Games a Rush list has to leave out.
 */
export async function addRushGame(
  database: TestDatabase,
  args: {
    createdBy: string;
    venueId: string;
    sport: "padel" | "football";
    startsAt: Date;
  } & Partial<
    Pick<
      GameInsert,
      | "groupId"
      | "isPublic"
      | "isHidden"
      | "cancelledAt"
      | "registrationClosedAt"
      | "playersAllowed"
    >
  >,
) {
  const { startsAt, ...columns } = args;
  const football = args.sport === "football";
  const [game] = await database
    .insert(games)
    .values({
      isPublic: true,
      sideSize: football ? 5 : null,
      playersAllowed: football ? 10 : 4,
      windowStart: startsAt,
      windowEnd: new Date(startsAt.getTime() + WINDOW_MS),
      ...columns,
    })
    .returning({ id: games.id });
  if (!game) {
    throw new Error("Rush game missing");
  }
  return { id: game.id, startsAt };
}
