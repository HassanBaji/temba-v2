import { gamesHubTabQuery } from "@repo/domain/games-hub-tab";
import { isSport } from "@repo/domain/sport";

import { challengePath, MINE_PATH } from "../challenges/challenges-model";
import {
  footballPickRoomPath,
  gamePath,
  gamePaymentsPath,
  gameRatePath,
} from "../games/games-model";
import { groupTierHistoryPath } from "../groups/groups-model";
import { requestsPath } from "../maidan/maidan-model";
import { ratingHistoryPath, ratingsPath } from "../profile/ratings-path";
import { TEAMS_PATH } from "../teams/teams-model";

const GROUP_TYPES = new Set(["group_member_joined", "tier_band_changed"]);

const LEVEL_TYPES = new Set(["level_set", "level_dispute_decided"]);

const GROUP_JOIN_TYPES = new Set([
  "group_join_requested",
  "group_join_approved",
  "group_join_declined",
]);

const GAME_TYPES = new Set([
  "game_player_joined",
  "game_player_left",
  "game_seated_by_organizer",
  "game_side_changed",
  "game_payment_reminder",
  "game_payment_not_received",
  "game_moved_to_waitlist",
  "game_team_changed",
  "king_courts_posted",
  "game_teams_posted",
  "king_final_order_posted",
  "king_place_awarded",
  "match_score_to_confirm",
  "score_added",
  "match_not_played",
  "game_finished",
  "mark_received",
  "mvp_decided",
  "mvp_tie_break",
  "performance_ratings_closed",
  "match_dispute_raised",
  "match_dispute_decided",
  "group_join_requested",
  "group_join_approved",
  "group_join_declined",
  "game_level_range_requested",
  "game_level_range_approved",
  "game_level_range_declined",
  "game_join_requested",
  "game_join_approved",
  "game_join_declined",
  "challenge_proposal_confirmed",
  "challenge_squad_due",
  "challenge_squad_named",
  "football_draft_shared",
  "football_draft_changed",
  "football_draft_approved",
  "football_draft_change_asked",
  "football_pick_done",
]);

const PICK_ROOM_TYPES = new Set([
  "football_pick_room_opened",
  "football_pick_reminder",
]);

const CHALLENGE_TYPES = new Set([
  "challenge_proposal_received",
  "challenge_proposal_declined",
  "challenge_proposal_expired",
  "challenge_proposal_passed_over",
  "challenge_rematch_nudge",
]);

const REQUEST_TYPES = new Set([
  "challenge_request_agreed",
  "challenge_request_suggested",
  "challenge_request_declined",
  "challenge_request_expired",
]);

/**
 * Where a Notification opens in the App; the web mapping, on mobile routes.
 * What an Operator is told about a Challenge request opens nothing here: the
 * queue is on the web.
 */
export function notificationPath(item: {
  type: string;
  group: { id: string } | null;
  game?: { id: string; sport?: string | null } | null;
  challenge?: { id: string } | null;
  challengeRequest?: { id: string } | null;
  levelSet?: { sport?: string | null } | null;
}): string | null {
  const levelSport = item.levelSet?.sport;
  if (LEVEL_TYPES.has(item.type) && isSport(levelSport)) {
    return ratingHistoryPath(levelSport);
  }
  const sport = item.game?.sport;
  if (item.type === "level_confirmed" && isSport(sport)) {
    return ratingsPath(sport);
  }
  if (item.type === "level_recalculated") {
    return ratingsPath("padel");
  }
  if (item.game && item.type === "performance_ratings_open") {
    return gameRatePath(item.game.id);
  }
  if (item.game && item.type === "game_payment_claimed") {
    return gamePaymentsPath(item.game.id);
  }
  if (item.game && PICK_ROOM_TYPES.has(item.type)) {
    return footballPickRoomPath(item.game.id);
  }
  if (item.group && item.type === "tier_points_adjusted") {
    return groupTierHistoryPath(item.group.id);
  }
  if (
    item.group &&
    (GROUP_TYPES.has(item.type) ||
      (GROUP_JOIN_TYPES.has(item.type) && !item.game))
  ) {
    return `/groups/${item.group.id}`;
  }
  if (item.game && GAME_TYPES.has(item.type)) {
    return gamePath(item.game.id);
  }
  if (item.type === "team_invite_received") {
    return TEAMS_PATH;
  }
  if (item.challenge && CHALLENGE_TYPES.has(item.type)) {
    return challengePath(item.challenge.id);
  }
  if (item.type === "challenge_expired") {
    return MINE_PATH;
  }
  if (REQUEST_TYPES.has(item.type)) {
    return requestsPath(item.challengeRequest?.id);
  }
  if (item.type === "challenge_request_posted") {
    return item.challenge
      ? challengePath(item.challenge.id)
      : requestsPath(item.challengeRequest?.id);
  }
  if (item.type === "history_linked") {
    return `/games${gamesHubTabQuery("history")}`;
  }
  return null;
}
