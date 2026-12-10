import { challengesTabQuery } from "@repo/domain/challenges-tab";

import { MAIDAN_PATH } from "../maidan/maidan-model";

/**
 * Teams are listed on the Teams segment of the Maidan tab's root; a Team's own
 * screens nest under the tab.
 */
export const TEAMS_PATH = `${MAIDAN_PATH}${challengesTabQuery("teams")}`;
export const NEW_TEAM_PATH = `${MAIDAN_PATH}/teams/new`;

export function teamPath(teamId: string) {
  return `${MAIDAN_PATH}/teams/${teamId}`;
}

/** The post form with this Team chosen. */
export function postChallengePath(teamId: string) {
  return `${MAIDAN_PATH}/new?${new URLSearchParams({ team: teamId }).toString()}`;
}

/** Create team, tagged to `groupId` when given. */
export function newTeamPath(groupId?: string | null) {
  return groupId
    ? `${NEW_TEAM_PATH}?groupId=${encodeURIComponent(groupId)}`
    : NEW_TEAM_PATH;
}
