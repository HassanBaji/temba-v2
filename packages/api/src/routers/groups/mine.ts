import type { DbClient } from "@repo/db";
import { eq, inArray } from "drizzle-orm";

import { games, groupMembers, type GroupSportEnum } from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import {
  groupFormMarks,
  formMatchTime,
  type GroupFormMatch,
} from "@repo/domain/member-form-marks";
import { nextGameStartTimeByGroup } from "#src/groups/next-game";
import { seasonStandingPosition } from "@repo/domain/season-standing";
import { loadGroupStandings } from "#src/standing/load-group-standing";

type SlotTeam = {
  players: readonly {
    gamePlayer: { userId: string | null } | null;
  }[];
} | null;

function slotUserIds(team: SlotTeam): string[] {
  const userIds: string[] = [];
  for (const link of team?.players ?? []) {
    const userId = link.gamePlayer?.userId;
    if (userId) {
      userIds.push(userId);
    }
  }
  return userIds;
}

/**
 * Groups the caller is a member of (Loose Groups and Club Groups),
 * carrying the facts the Groups list leads with: how many members, where the
 * viewer stands, when the Group next plays, and how the viewer has been going
 * (`.scratch/groups-redesign/spec.md` §1.1 and §6).
 *
 * Reads are constant whatever the number of Groups: the caller's memberships,
 * the Standing members of those Groups, and the Games of those Groups with
 * their Matches. The Games read is batched across every Group id — one read per
 * Group would make a hot list query N+1 (spec Risk 2).
 */
export async function mine(
  database: DbClient,
  args: { userId: string; now?: Date },
) {
  const now = args.now ?? new Date();

  const memberships = (
    await database.query.groupMembers.findMany({
      where: eq(groupMembers.userId, args.userId),
      with: {
        group: {
          with: {
            venue: { columns: { id: true, name: true } },
          },
        },
      },
    })
  ).filter((membership) => membership.group.deletedAt === null);

  if (memberships.length === 0) {
    return [];
  }

  const groupIds = memberships.map((membership) => membership.groupId);
  const groupIdSet = new Set(groupIds);

  const standingByGroup = await loadGroupStandings(database, groupIds, now);

  const gameRows = await database.query.games.findMany({
    where: inArray(games.groupId, groupIds),
    columns: {
      id: true,
      groupId: true,
      cancelledAt: true,
      windowStart: true,
      windowEnd: true,
      createdAt: true,
      format: true,
      isHidden: true,
      createdBy: true,
    },
    with: {
      players: { columns: { userId: true } },
      waitlist: { columns: { userId: true } },
      matches: {
        columns: {
          startTime: true,
          completedAt: true,
          status: true,
          createdAt: true,
        },
        with: {
          sets: {
            columns: { slot1GamesWon: true, slot2GamesWon: true },
            orderBy: (table, { asc }) => [asc(table.setNumber)],
          },
          slot1GameTeam: {
            columns: { id: true },
            with: {
              players: {
                columns: { id: true },
                with: {
                  gamePlayer: { columns: { userId: true } },
                },
              },
            },
          },
          slot2GameTeam: {
            columns: { id: true },
            with: {
              players: {
                columns: { id: true },
                with: {
                  gamePlayer: { columns: { userId: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const organizedGroupIds = new Set(
    memberships
      .filter(
        (membership) =>
          membership.role === "organizer" ||
          membership.group.createdBy === args.userId,
      )
      .map((membership) => membership.groupId),
  );
  // A Hidden Game is a Group's next Game only for its Organizers and whoever holds a seat or Waitlist place on it.
  const listedGameRows = gameRows.filter(
    (game) =>
      !game.isHidden ||
      game.createdBy === args.userId ||
      (game.groupId != null && organizedGroupIds.has(game.groupId)) ||
      game.players.some((player) => player.userId === args.userId) ||
      game.waitlist.some((entry) => entry.userId === args.userId),
  );
  const nextGameByGroup = nextGameStartTimeByGroup(
    listedGameRows,
    groupIdSet,
    now,
  );

  // Cancelled Games never become form, so they are dropped before the
  // derivation sees them.
  const formMatchesByGroup = new Map<string, GroupFormMatch[]>();
  for (const game of gameRows) {
    if (game.groupId === null || game.cancelledAt !== null) {
      continue;
    }
    const list = formMatchesByGroup.get(game.groupId) ?? [];
    for (const match of game.matches) {
      list.push({
        slot1UserIds: slotUserIds(match.slot1GameTeam),
        slot2UserIds: slotUserIds(match.slot2GameTeam),
        status: match.status,
        startTime: formMatchTime(match, game),
        createdAt: match.createdAt,
        sets: match.sets,
      });
    }
    formMatchesByGroup.set(game.groupId, list);
  }

  return memberships.map((membership) => {
    const group = membership.group;
    const standing = standingByGroup.get(group.id);
    const members = standing?.rows ?? [];

    return {
      id: group.id,
      name: group.name,
      description: group.description,
      type: group.type,
      sport: group.sport as GroupSportEnum | null,
      imageUrl: group.imageUrl ?? null,
      venue: group.venue
        ? { id: group.venue.id, name: group.venue.name }
        : null,
      memberCount: members.length,
      // Unranked until the member has played enough in the lens: no rank
      // worth reading before then.
      standingPosition: seasonStandingPosition(members, args.userId),
      nextGameStartTime: nextGameByGroup.get(group.id) ?? null,
      formMarks: groupFormMarks(
        formMatchesByGroup.get(group.id) ?? [],
        args.userId,
        now,
      ),
    };
  });
}

export const mineProcedure = protectedProcedure.query(async ({ ctx }) => {
  const appUser = await resolveAppUser(ctx.userId);
  return mine(ctx.db, { userId: appUser.id });
});
