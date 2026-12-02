import type { DbClient, DbTx } from "@repo/db";
import { and, count, eq } from "drizzle-orm";

import { groupMembers, user } from "@repo/db";

import type { PublicGameDoor } from "@repo/domain/game-audience";
import { isSeatHoldLive, seatHoldExpiry } from "@repo/domain/invites";

import type { GameRow } from "#src/games/access";
import {
  gameInviteGroupJoinMode,
  loadGameInviteLinkGroup,
  type GameInviteLinkGroupRow,
} from "#src/games/invite-link-group";

type DbOrTx = DbClient | DbTx;

type PublicDoorGame = Pick<
  GameRow,
  "id" | "groupId" | "isPublic" | "isHidden" | "newPlayersAsk" | "windowStart"
>;

/** A Group's Game that is listed in Public, where a new player joins through the Group (ADR-0122). */
export function isGroupGameShownInPublic(
  game: Pick<GameRow, "groupId" | "isPublic" | "isHidden">,
): game is typeof game & { groupId: string } {
  return game.isPublic && game.groupId != null && !game.isHidden;
}

/**
 * A seat asked for from Public is kept until the Game starts, since the
 * design promises it until the Organizers answer; a Game with no start, or
 * one already under way, keeps the Invite link's 24 hours.
 */
export function publicSeatHoldExpiry(
  game: Pick<GameRow, "windowStart">,
  now: Date,
) {
  return game.windowStart && game.windowStart.getTime() > now.getTime()
    ? game.windowStart
    : seatHoldExpiry(now);
}

export async function loadPublicDoorGroup(
  database: DbOrTx,
  game: PublicDoorGame,
): Promise<GameInviteLinkGroupRow | null> {
  if (!isGroupGameShownInPublic(game)) {
    return null;
  }
  return loadGameInviteLinkGroup(database, game.groupId);
}

/**
 * The Group door of a Group's Game shown in Public as the viewer stands to
 * it. Null for a member, who registers as on any Game of their Group.
 */
export async function publicGameDoor(
  database: DbOrTx,
  game: PublicDoorGame,
  userId: string,
  now: Date,
): Promise<PublicGameDoor | null> {
  const group = await loadPublicDoorGroup(database, game);
  if (!group) {
    return null;
  }
  const { mode, pending } = await gameInviteGroupJoinMode(
    database,
    group,
    userId,
  );
  if (mode === "member") {
    return null;
  }
  const [members] = await database
    .select({ total: count() })
    .from(groupMembers)
    .where(eq(groupMembers.groupId, group.id));
  const owner = await database.query.user.findFirst({
    where: and(eq(user.id, group.createdBy)),
    columns: { name: true },
  });
  const holdsSeat =
    pending?.heldGameId === game.id &&
    isSeatHoldLive(pending.seatHeldUntil, now);
  return {
    group: {
      id: group.id,
      name: group.name,
      imageUrl: group.imageUrl,
      memberCount: Number(members?.total ?? 0),
    },
    asks: game.newPlayersAsk,
    approverName: owner?.name ?? null,
    status:
      mode === "blocked"
        ? "blocked"
        : mode === "requested"
          ? "requested"
          : "open",
    request: pending ? { id: pending.id, holdsSeat } : null,
  };
}
