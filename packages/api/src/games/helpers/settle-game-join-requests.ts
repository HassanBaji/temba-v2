import type { DbClient, DbTx } from "@repo/db";
import { and, eq, inArray } from "drizzle-orm";

import { gameJoinRequests, GameJoinRequestStatusEnum } from "@repo/db";

/** A pending Game join request is answered once its User is on the Game, by any door. */
export async function settleGameJoinRequests(
  database: DbClient | DbTx,
  gameId: string,
  userIds: readonly string[],
) {
  if (userIds.length === 0) {
    return;
  }
  await database
    .update(gameJoinRequests)
    .set({
      status: GameJoinRequestStatusEnum.APPROVED,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(gameJoinRequests.gameId, gameId),
        inArray(gameJoinRequests.userId, [...userIds]),
        eq(gameJoinRequests.status, GameJoinRequestStatusEnum.PENDING),
      ),
    );
}
