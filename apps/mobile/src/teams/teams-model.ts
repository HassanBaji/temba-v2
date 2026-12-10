import { MAIDAN_PATH, MAIDAN_TEAM_PATH } from "../maidan/maidan-model";

/**
 * The viewer's Teams are listed on My team; a Team's own screens nest under
 * the Maidan tab.
 */
export const TEAMS_PATH = MAIDAN_TEAM_PATH;
export const NEW_TEAM_PATH = `${MAIDAN_PATH}/teams/new`;

export function teamPath(teamId: string) {
  return `${MAIDAN_PATH}/teams/${teamId}`;
}

/** The Team's own page with its invite sheet already up. */
export function teamInvitePath(teamId: string) {
  return `${teamPath(teamId)}?invite=1`;
}

/** Create team, tagged to `groupId` when given. */
export function newTeamPath(groupId?: string | null) {
  return groupId
    ? `${NEW_TEAM_PATH}?groupId=${encodeURIComponent(groupId)}`
    : NEW_TEAM_PATH;
}
