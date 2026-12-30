import type { DbClient, DbTx } from "@repo/db";
import { and, eq, gte, inArray, or } from "drizzle-orm";

import {
  challengeProposals,
  challengeRequests,
  challenges,
  courts,
  user,
  venues,
} from "@repo/db";
import { isChallengeOpen } from "@repo/domain/challenge-clock";
import {
  challengeRequestDeadline,
  challengeRequestState,
  challengeRequestTerms,
  isRequestWithTemba,
  type ChallengeRequestRowInput,
} from "@repo/domain/challenge-request";

import { WITH_TEMBA_STATUSES } from "#src/challenge-requests/live-requests";
import type { ChallengeState } from "#src/challenges/challenge-cards";
import { loadTeamDisplayNames } from "#src/challenges/challenge-proposals";
import { teamDisplayName } from "#src/teams/helpers/team-display-name";

type DbOrTx = DbClient | DbTx;

type RequestRow = typeof challengeRequests.$inferSelect;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function distinct(ids: readonly (string | null)[]) {
  return [...new Set(ids.filter((id): id is string => id != null))];
}

/**
 * One request as every list returns it: read-time state, the Team, what was
 * asked, the Operator's suggestion, the terms that stand, and, once posted,
 * the Challenge with its own read-time state, its Court and the Team that
 * accepted it.
 */
export async function loadChallengeRequestRows(
  database: DbOrTx,
  rows: readonly RequestRow[],
  args: { now: Date },
) {
  if (rows.length === 0) {
    return [];
  }
  const challengeIds = distinct(rows.map((row) => row.challengeId));
  const [venueRows, requesters, challengeRows] = await Promise.all([
    database.query.venues.findMany({
      where: inArray(
        venues.id,
        distinct(rows.flatMap((row) => [row.venueId, row.suggestedVenueId])),
      ),
      columns: { id: true, name: true, city: true },
    }),
    database.query.user.findMany({
      where: inArray(user.id, distinct(rows.map((row) => row.requestedBy))),
      columns: { id: true, name: true },
    }),
    challengeIds.length === 0
      ? []
      : database.query.challenges.findMany({
          where: inArray(challenges.id, challengeIds),
          columns: {
            id: true,
            status: true,
            expiresAt: true,
            gameId: true,
            pricePerPlayerFils: true,
            courtId: true,
            confirmedProposalId: true,
          },
        }),
  ]);
  const courtIds = distinct(challengeRows.map((row) => row.courtId));
  const proposalIds = distinct(
    challengeRows.map((row) => row.confirmedProposalId),
  );
  const [courtRows, confirmedProposals] = await Promise.all([
    courtIds.length === 0
      ? []
      : database.query.courts.findMany({
          where: inArray(courts.id, courtIds),
          columns: { id: true, name: true },
        }),
    proposalIds.length === 0
      ? []
      : database.query.challengeProposals.findMany({
          where: inArray(challengeProposals.id, proposalIds),
          columns: { id: true, teamId: true },
        }),
  ]);
  const teamNames = await loadTeamDisplayNames(database, [
    ...rows.map((row) => row.teamId),
    ...distinct(rows.map((row) => row.nudgeTeamId)),
    ...confirmedProposals.map((proposal) => proposal.teamId),
  ]);

  const namedTeam = (teamId: string) => ({
    id: teamId,
    displayName: teamNames.get(teamId) ?? teamDisplayName(null, []),
  });
  const namedVenue = (venueId: string) => {
    const venue = venueRows.find((candidate) => candidate.id === venueId);
    return { id: venueId, name: venue?.name ?? "", city: venue?.city ?? null };
  };
  const postedChallenge = (challengeId: string | null) => {
    const challenge = challengeRows.find(
      (candidate) => candidate.id === challengeId,
    );
    if (!challenge) {
      return null;
    }
    const state: ChallengeState =
      challenge.status === "open" && !isChallengeOpen(challenge, args.now)
        ? "expired"
        : challenge.status;
    const court = courtRows.find(
      (candidate) => candidate.id === challenge.courtId,
    );
    const accepted = confirmedProposals.find(
      (candidate) => candidate.id === challenge.confirmedProposalId,
    );
    return {
      id: challenge.id,
      state,
      gameId: challenge.gameId,
      pricePerPlayerFils: challenge.pricePerPlayerFils,
      court: court ? { id: court.id, name: court.name } : null,
      opponent: accepted ? namedTeam(accepted.teamId) : null,
    };
  };

  return rows.map((row) => {
    const state = challengeRequestState(row, args.now);
    // Read as its job will stamp it, so a suggestion nobody answered in time
    // gives way to the ask on both sides of the stamp.
    const terms = challengeRequestTerms({ ...row, status: state });
    return {
      id: row.id,
      sport: row.sport,
      state,
      team: namedTeam(row.teamId),
      requestedBy: {
        id: row.requestedBy,
        name:
          requesters.find((candidate) => candidate.id === row.requestedBy)
            ?.name ?? null,
      },
      sideSize: row.sideSize,
      levelMinTenths: row.levelMinTenths,
      levelMaxTenths: row.levelMaxTenths,
      durationMinutes: row.durationMinutes,
      note: row.note,
      asked: { venue: namedVenue(row.venueId), startsAt: row.startsAt },
      suggestion:
        row.suggestedVenueId && row.suggestedStartsAt
          ? {
              venue: namedVenue(row.suggestedVenueId),
              startsAt: row.suggestedStartsAt,
              accepted: row.suggestionAcceptedAt != null,
            }
          : null,
      terms: { venue: namedVenue(terms.venueId), startsAt: terms.startsAt },
      declineReason: row.declineReason,
      rematchTeam:
        row.nudgeTeamId && teamNames.has(row.nudgeTeamId)
          ? namedTeam(row.nudgeTeamId)
          : null,
      challenge: postedChallenge(row.challengeId),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    } satisfies ChallengeRequestRowInput;
  });
}

export type ChallengeRequestRow = Awaited<
  ReturnType<typeof loadChallengeRequestRows>
>[number];

/**
 * The moment a request that has left Temba's hands is dated by: the start of
 * its Challenge once posted, when it ran out of time (the job's stamp, or the
 * deadline it has yet to stamp), and otherwise when it was declined or
 * withdrawn.
 */
function settledAt(row: RequestRow, now: Date) {
  const state = challengeRequestState(row, now);
  if (state === "posted") {
    return challengeRequestTerms(row).startsAt;
  }
  if (state === "expired") {
    return row.expiredAt ?? challengeRequestDeadline(row);
  }
  return row.updatedAt;
}

/**
 * The requests a list shows, in no order: every one still with Temba, and
 * the others until `settledWithinDays` after they settled. Narrowed to
 * `teamIds` when given.
 */
export async function loadListedChallengeRequests(
  database: DbOrTx,
  args: { now: Date; settledWithinDays: number; teamIds?: readonly string[] },
) {
  if (args.teamIds?.length === 0) {
    return [];
  }
  const since = new Date(
    args.now.getTime() - args.settledWithinDays * MS_PER_DAY,
  );
  const candidates = await database
    .select()
    .from(challengeRequests)
    .where(
      and(
        args.teamIds
          ? inArray(challengeRequests.teamId, [...args.teamIds])
          : undefined,
        or(
          inArray(challengeRequests.status, WITH_TEMBA_STATUSES),
          gte(challengeRequests.updatedAt, since),
          and(
            eq(challengeRequests.status, "posted"),
            or(
              gte(challengeRequests.startsAt, since),
              gte(challengeRequests.suggestedStartsAt, since),
            ),
          ),
        ),
      ),
    );
  return loadChallengeRequestRows(
    database,
    candidates.filter(
      (row) =>
        isRequestWithTemba(challengeRequestState(row, args.now)) ||
        settledAt(row, args.now).getTime() >= since.getTime(),
    ),
    { now: args.now },
  );
}
