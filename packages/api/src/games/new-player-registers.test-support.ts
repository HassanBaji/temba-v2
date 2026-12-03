import { eq } from "drizzle-orm";

import { groupMembers, teamMembers } from "@repo/db";

import { requireGame } from "#src/games/access";
import { register as registerDoor } from "#src/routers/games/register";
import { registerSeat as registerSeatDoor } from "#src/routers/games/registerSeat";
import { registerTeam as registerTeamDoor } from "#src/routers/games/registerTeam";
import { registerWithPartner as registerWithPartnerDoor } from "#src/routers/games/registerWithPartner";

type Database = Parameters<typeof registerDoor>[0];

/**
 * The Register doors as a fixture uses them on a Group's Game shown in
 * Public: a new player joins the Group first, since the doors are for its
 * members (ADR-0122). For tests that seat whoever they need and are not about
 * how a new player gets in, which `joinGroupFromPublicGame.test.ts` covers.
 * On any other Game these are the doors themselves.
 */
async function joinGroupOfGameShownInPublic(
  database: Database,
  gameId: string,
  userIds: string[],
) {
  const game = await requireGame(database, gameId);
  if (!game.isPublic || !game.groupId) {
    return;
  }
  const members = await database.query.groupMembers.findMany({
    where: eq(groupMembers.groupId, game.groupId),
    columns: { userId: true },
  });
  const joined = new Set(members.map((member) => member.userId));
  for (const userId of new Set(userIds)) {
    if (!joined.has(userId)) {
      await database
        .insert(groupMembers)
        .values({ groupId: game.groupId, userId });
    }
  }
}

export async function register(
  database: Database,
  args: Parameters<typeof registerDoor>[1],
) {
  await joinGroupOfGameShownInPublic(database, args.gameId, [args.userId]);
  return registerDoor(database, args);
}

export async function registerSeat(
  database: Database,
  args: Parameters<typeof registerSeatDoor>[1],
) {
  await joinGroupOfGameShownInPublic(database, args.gameId, [args.userId]);
  return registerSeatDoor(database, args);
}

export async function registerWithPartner(
  database: Database,
  args: Parameters<typeof registerWithPartnerDoor>[1],
) {
  await joinGroupOfGameShownInPublic(database, args.gameId, [
    args.userId,
    args.partnerUserId,
  ]);
  return registerWithPartnerDoor(database, args);
}

export async function registerTeam(
  database: Database,
  args: Parameters<typeof registerTeamDoor>[1],
) {
  const members = await database.query.teamMembers.findMany({
    where: eq(teamMembers.teamId, args.teamId),
    columns: { userId: true },
  });
  await joinGroupOfGameShownInPublic(database, args.gameId, [
    args.userId,
    ...members.map((member) => member.userId),
  ]);
  return registerTeamDoor(database, args);
}
