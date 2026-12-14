import type { DbClient, DbTx } from "@repo/db";
import { eq, inArray } from "drizzle-orm";

import { teamMembers } from "@repo/db";
import type { ChallengeIneligibleReason } from "@repo/domain/challenge-card";
import type { TeamLevel } from "@repo/domain/team-level";
import { teamRosterRule } from "@repo/domain/team-roster";

import { teamsUserActsFor } from "#src/teams/acts-for-team";
import { teamDisplayName } from "#src/teams/helpers/team-display-name";
import { loadTeamLevels, teamLevelInRange } from "#src/teams/team-level";

type DbOrTx = DbClient | DbTx;

/** A Team the viewer acts for, with what proposing asks of it. */
export type ViewerTeam = {
  id: string;
  displayName: string;
  sport: "padel" | "football";
  rosterCount: number;
  memberUserIds: string[];
  teamLevel: TeamLevel | null;
};

export type ChallengeForEligibility = {
  teamId: string;
  sport: "padel" | "football";
  sideSize: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
};

/** Most specific first, so the card says the reason a Team is closest to fixing. */
const REASON_ORDER: readonly ChallengeIneligibleReason[] = [
  "own",
  "roster_short",
  "padel_incomplete",
  "level_outside",
  "no_level",
  "shares_member",
];

export async function loadViewerTeams(
  database: DbOrTx,
  userId: string,
): Promise<ViewerTeam[]> {
  const teams = await teamsUserActsFor(database, userId);
  if (teams.length === 0) {
    return [];
  }
  const members = await database.query.teamMembers.findMany({
    where: inArray(
      teamMembers.teamId,
      teams.map((team) => team.id),
    ),
    columns: { teamId: true, userId: true },
    with: { user: { columns: { name: true } } },
    orderBy: (table, { asc }) => [asc(table.createdAt)],
  });
  const levels = await loadTeamLevels(database, teams);
  return teams.map((team) => {
    const roster = members.filter((member) => member.teamId === team.id);
    return {
      id: team.id,
      displayName: teamDisplayName(
        team.name,
        roster.map((member) => member.user.name),
      ),
      sport: team.sport,
      rosterCount: roster.length,
      memberUserIds: roster.map((member) => member.userId),
      teamLevel: levels.get(team.id) ?? null,
    };
  });
}

/** The viewer and the sports they are on a Team of, whether or not they act for it. */
export type ViewerMembership = {
  userId: string;
  sports: ReadonlySet<ViewerTeam["sport"]>;
};

export async function loadViewerMembership(
  database: DbOrTx,
  userId: string,
): Promise<ViewerMembership> {
  const rows = await database.query.teamMembers.findMany({
    where: eq(teamMembers.userId, userId),
    columns: { teamId: true },
    with: { team: { columns: { sport: true } } },
  });
  return { userId, sports: new Set(rows.map((row) => row.team.sport)) };
}

/** Why one of the viewer's Teams of the Challenge's sport may not propose, or null when it may. */
export function teamIneligibleReason(
  challenge: ChallengeForEligibility,
  posterMemberUserIds: ReadonlySet<string>,
  team: ViewerTeam,
): ChallengeIneligibleReason | null {
  if (team.id === challenge.teamId) {
    return "own";
  }
  if (team.memberUserIds.some((userId) => posterMemberUserIds.has(userId))) {
    return "shares_member";
  }
  if (challenge.sport === "padel") {
    if (team.rosterCount < teamRosterRule("padel").max) {
      return "padel_incomplete";
    }
  } else if (
    team.rosterCount <
    (challenge.sideSize ?? teamRosterRule("football").completeAt)
  ) {
    return "roster_short";
  }
  if (!teamLevelInRange(team.teamLevel, challenge)) {
    return team.teamLevel ? "level_outside" : "no_level";
  }
  return null;
}

/**
 * Which of the viewer's Teams may propose on a Challenge: same sport, not the
 * poster and sharing no member with it, Roster at least the Format's side
 * (padel: both players), Team Level inside the Level wanted. With none, the
 * reason the card greys. A football player who acts for no Team of theirs is
 * told so, and reads their own Team's Challenge as theirs, rather than being
 * sent to create a Team.
 */
export function viewerEligibility(
  challenge: ChallengeForEligibility,
  posterMemberUserIds: readonly string[],
  viewerTeams: readonly ViewerTeam[],
  membership: ViewerMembership,
) {
  const posterMembers = new Set(posterMemberUserIds);
  const ofSport = viewerTeams.filter((team) => team.sport === challenge.sport);
  const eligibleTeams: { id: string; displayName: string }[] = [];
  const reasons = new Set<ChallengeIneligibleReason>();
  for (const team of ofSport) {
    const reason = teamIneligibleReason(challenge, posterMembers, team);
    if (reason) {
      reasons.add(reason);
    } else {
      eligibleTeams.push({ id: team.id, displayName: team.displayName });
    }
  }
  const withNoTeamToActFor: ChallengeIneligibleReason = posterMembers.has(
    membership.userId,
  )
    ? "own"
    : membership.sports.has(challenge.sport)
      ? "not_acting"
      : "no_team";
  const reason: ChallengeIneligibleReason | null =
    eligibleTeams.length > 0
      ? null
      : (REASON_ORDER.find((candidate) => reasons.has(candidate)) ??
        withNoTeamToActFor);
  return {
    eligibleTeams,
    ineligibleReason: reason,
    actsForPoster: viewerTeams.some((team) => team.id === challenge.teamId),
  };
}
