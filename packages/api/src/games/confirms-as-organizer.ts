import type { DbClient, DbTx } from "@repo/db";

import { isPublicGame } from "@repo/domain/game-rating-scope";
import { isFootballGame } from "@repo/domain/game-shape";

import { isGameOrganizer, type GameRow } from "#src/games/access";

/**
 * Whether the User confirms a score as an Organizer (ADR-0044) rather than
 * as a player of one side. One confirmation of either kind completes a
 * pending Match (ADR-0123); this decides what it is recorded as. Every
 * member of a padel Team acts for it, which makes each player of a padel
 * Challenge Game an organizer of it; they are the players, so they confirm
 * as players. On a football Challenge Game that counts for Temba Level,
 * whoever acts for a Team confirms for its side (ADR-0069). An older, Unrated
 * football Challenge Game keeps its Organizer's word. A Public Game's creator
 * confirms as a player (ADR-0071).
 */
export async function confirmsAsOrganizer(
  database: DbClient | DbTx,
  game: Pick<
    GameRow,
    "createdBy" | "groupId" | "challengeId" | "sport" | "rated" | "isPublic"
  >,
  userId: string,
) {
  if (isPublicGame(game)) {
    return false;
  }
  if (game.challengeId != null && (!isFootballGame(game) || game.rated)) {
    return false;
  }
  return isGameOrganizer(database, game, userId);
}
