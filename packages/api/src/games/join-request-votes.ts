import type { DbClient, DbTx } from "@repo/db";
import { and, asc, eq, isNull } from "drizzle-orm";

import {
  gameJoinRequests,
  gameJoinRequestVotes,
  gamePlayers,
  user,
} from "@repo/db";
import type { JoinRequestVote } from "@repo/domain/join-request-vote";

import {
  isGameOrganizer,
  isGroupMember,
  type GameRow,
} from "#src/games/access";
import {
  groupDecidesJoins,
  loadGameInviteLinkGroup,
} from "#src/games/invite-link-group";
import { notUnclaimedUserSql } from "#src/unclaimed-players/is-unclaimed";

type DbOrTx = DbClient | DbTx;

type RequestForVote = Pick<
  typeof gameJoinRequests.$inferSelect,
  "id" | "userId" | "inviteLinkId" | "joinGroup"
>;

export type JoinRequestVoter = { id: string; name: string | null };

export type JoinRequestTally = {
  voters: JoinRequestVoter[];
  approvedIds: ReadonlySet<string>;
  declinedIds: ReadonlySet<string>;
  /** The last of the current voters to approve. */
  lastApproverId: string | null;
};

/**
 * Who votes on a Game's join requests (ADR-0127): its registered players with
 * an account. An Organizer who plays has no vote, since they decide alone.
 */
export async function gameJoinVoters(
  database: DbOrTx,
  game: GameRow,
): Promise<JoinRequestVoter[]> {
  const players = await database
    .select({ id: user.id, name: user.name })
    .from(gamePlayers)
    .innerJoin(user, eq(user.id, gamePlayers.userId))
    .where(
      and(
        eq(gamePlayers.gameId, game.id),
        isNull(user.deletedAt),
        notUnclaimedUserSql,
      ),
    )
    .orderBy(asc(gamePlayers.createdAt), asc(gamePlayers.id));
  const organizes = await Promise.all(
    players.map((player) => isGameOrganizer(database, game, player.id)),
  );
  return players.filter((_, index) => !organizes[index]);
}

/**
 * Whether the players may let this requester in. Where approving would also
 * bring them into a Group whose Organizers approve new members, only an
 * Organizer decides.
 */
async function playersMayDecide(
  database: DbOrTx,
  game: GameRow,
  request: Omit<RequestForVote, "id">,
) {
  if (!game.groupId || !request.inviteLinkId) {
    return true;
  }
  if (request.joinGroup === false && game.isPublic) {
    return true;
  }
  if (await isGroupMember(database, game.groupId, request.userId)) {
    return true;
  }
  const group = await loadGameInviteLinkGroup(database, game.groupId);
  return group != null && !groupDecidesJoins(group);
}

/** Who is asked to vote on this request; empty when only an Organizer decides it. */
export async function votersOnJoinRequest(
  database: DbOrTx,
  game: GameRow,
  request: Omit<RequestForVote, "id">,
) {
  return (await playersMayDecide(database, game, request))
    ? gameJoinVoters(database, game)
    : [];
}

/** The votes of the players registered now; null when only an Organizer decides. */
export async function joinRequestTally(
  database: DbOrTx,
  game: GameRow,
  request: RequestForVote,
): Promise<JoinRequestTally | null> {
  const voters = await votersOnJoinRequest(database, game, request);
  if (voters.length === 0) {
    return null;
  }
  const voterIds = new Set(voters.map((voter) => voter.id));
  const votes = (
    await database.query.gameJoinRequestVotes.findMany({
      where: eq(gameJoinRequestVotes.requestId, request.id),
      orderBy: (table) => [asc(table.updatedAt), asc(table.id)],
    })
  ).filter((vote) => voterIds.has(vote.userId));
  const approvals = votes.filter((vote) => vote.approved);
  return {
    voters,
    approvedIds: new Set(approvals.map((vote) => vote.userId)),
    declinedIds: new Set(
      votes.filter((vote) => !vote.approved).map((vote) => vote.userId),
    ),
    lastApproverId: approvals.at(-1)?.userId ?? null,
  };
}

export function joinVotePassed(tally: JoinRequestTally) {
  return tally.approvedIds.size === tally.voters.length;
}

export function joinRequestVoteFor(
  tally: JoinRequestTally | null,
  viewerUserId: string,
): JoinRequestVote | null {
  if (!tally) {
    return null;
  }
  const { voters, approvedIds, declinedIds } = tally;
  const answered = (id: string) => approvedIds.has(id) || declinedIds.has(id);
  return {
    approvedCount: approvedIds.size,
    voterCount: voters.length,
    declined: declinedIds.size > 0,
    waitingFor: voters
      .filter((voter) => voter.id !== viewerUserId && !answered(voter.id))
      .map((voter) => voter.name),
    viewerVote: !voters.some((voter) => voter.id === viewerUserId)
      ? null
      : approvedIds.has(viewerUserId)
        ? "approved"
        : declinedIds.has(viewerUserId)
          ? "declined"
          : "waiting",
  };
}

export async function castJoinRequestVote(
  database: DbOrTx,
  args: { requestId: string; userId: string; approved: boolean; now: Date },
) {
  await database
    .insert(gameJoinRequestVotes)
    .values({
      requestId: args.requestId,
      userId: args.userId,
      approved: args.approved,
      createdAt: args.now,
      updatedAt: args.now,
    })
    .onConflictDoUpdate({
      target: [gameJoinRequestVotes.requestId, gameJoinRequestVotes.userId],
      set: { approved: args.approved, updatedAt: args.now },
    });
}

export async function clearJoinRequestVotes(
  database: DbOrTx,
  requestId: string,
) {
  await database
    .delete(gameJoinRequestVotes)
    .where(eq(gameJoinRequestVotes.requestId, requestId));
}
