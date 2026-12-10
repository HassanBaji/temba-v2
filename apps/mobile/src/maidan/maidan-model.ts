/** The Maidan tab's root: the hub. Its sections, Teams and Challenges nest under it. */
export const MAIDAN_PATH = "/maidan";

/** My team (padel: My pair). */
export const MAIDAN_TEAM_PATH = `${MAIDAN_PATH}/team`;

/** Play: the Game modes. */
export const MAIDAN_PLAY_PATH = `${MAIDAN_PATH}/play`;

/** Versus: the posted Challenges, Open and Mine. */
export const MAIDAN_VERSUS_PATH = `${MAIDAN_PLAY_PATH}/versus`;

/** Rush: the games a player joins on their own. */
export const MAIDAN_RUSH_PATH = `${MAIDAN_PLAY_PATH}/rush`;

/** The Challenge requests of the Teams the viewer acts for. */
export const MAIDAN_REQUESTS_PATH = `${MAIDAN_PATH}/requests`;

/** Requests, opened for one request: the screen moves to that request's sport. */
export function requestsPath(requestId?: string | null) {
  return requestId
    ? `${MAIDAN_REQUESTS_PATH}?request=${encodeURIComponent(requestId)}`
    : MAIDAN_REQUESTS_PATH;
}

export const MAIDAN_NEW_REQUEST_PATH = `${MAIDAN_REQUESTS_PATH}/new`;

/** The request form, with the Team chosen and, for a Rematch, the Team it played. */
export function newRequestPath({
  teamId,
  rematchTeamId,
}: {
  teamId?: string | null;
  rematchTeamId?: string | null;
} = {}) {
  const query = new URLSearchParams();
  if (teamId) {
    query.set("team", teamId);
  }
  if (rematchTeamId) {
    query.set("rematch", rematchTeamId);
  }
  const search = query.toString();
  return search
    ? `${MAIDAN_NEW_REQUEST_PATH}?${search}`
    : MAIDAN_NEW_REQUEST_PATH;
}
