/** The Maidan hub: what needs the player, its sections and its actions. */
export const MAIDAN_HREF = "/dashboard/maidan";

/** My team (padel: My pair). */
export const MAIDAN_TEAM_HREF = `${MAIDAN_HREF}/team`;

/** Play: the Game modes. */
export const MAIDAN_PLAY_HREF = `${MAIDAN_HREF}/play`;

/** Versus: the posted Challenges, Open and Mine. */
export const MAIDAN_VERSUS_HREF = `${MAIDAN_PLAY_HREF}/versus`;

/** Rush: the games a player joins on their own. */
export const MAIDAN_RUSH_HREF = `${MAIDAN_PLAY_HREF}/rush`;

/** The Challenge requests of the Teams the viewer acts for. */
export const MAIDAN_REQUESTS_HREF = `${MAIDAN_HREF}/requests`;

/** Requests, opened for one request: the page moves to that request's sport. */
export function maidanRequestsHref(requestId?: string | null) {
  return requestId
    ? `${MAIDAN_REQUESTS_HREF}?request=${encodeURIComponent(requestId)}`
    : MAIDAN_REQUESTS_HREF;
}

export const MAIDAN_NEW_REQUEST_HREF = `${MAIDAN_REQUESTS_HREF}/new`;

/** The request form, with the Team chosen and, for a Rematch, the Team it played. */
export function newRequestHref({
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
    ? `${MAIDAN_NEW_REQUEST_HREF}?${search}`
    : MAIDAN_NEW_REQUEST_HREF;
}

export function maidanChallengeHref(challengeId: string) {
  return `${MAIDAN_HREF}/challenges/${challengeId}`;
}

export function teamHref(teamId: string) {
  return `/dashboard/teams/${teamId}`;
}

/** The Team's own page with its invite dialog already open. */
export function teamInviteHref(teamId: string) {
  return `${teamHref(teamId)}?invite=1`;
}

export const NEW_TEAM_HREF = "/dashboard/teams/new";

/** The Operator's queue of Challenge requests. */
export const OPERATOR_REQUESTS_HREF = "/dashboard/operator/requests";
