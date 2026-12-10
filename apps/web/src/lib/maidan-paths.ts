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

export const MAIDAN_NEW_REQUEST_HREF = `${MAIDAN_REQUESTS_HREF}/new`;

export function maidanChallengeHref(challengeId: string) {
  return `${MAIDAN_HREF}/challenges/${challengeId}`;
}

/** The Operator's queue of Challenge requests. */
export const OPERATOR_REQUESTS_HREF = "/dashboard/operator/requests";
