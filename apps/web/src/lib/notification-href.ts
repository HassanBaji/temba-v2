import { challengesTabQuery } from "@repo/domain/challenges-tab";
import { gamesHubTabQuery } from "@repo/domain/games-hub-tab";
import { isSport } from "@repo/domain/sport";

import {
  gamePaymentsHref,
  gamePickRoomHref,
  gameRateHref,
  groupTierHistoryHref,
  OPERATOR_DISPUTES_HREF,
  youRatingHistoryHref,
  youRatingsHref,
} from "~/lib/dashboard-paths";
import {
  maidanRequestsHref,
  MAIDAN_TEAM_HREF,
  MAIDAN_VERSUS_HREF,
  maidanChallengeHref,
  OPERATOR_REQUESTS_HREF,
} from "~/lib/maidan-paths";

export function notificationHref(item: {
  type: string;
  group: { id: string } | null;
  game?: { id: string; sport?: string | null } | null;
  challenge?: { id: string } | null;
  challengeRequest?: { id: string } | null;
  levelSet?: { sport?: string | null } | null;
}): string | null {
  if (
    item.type === "match_dispute_raised" ||
    item.type === "level_dispute_raised"
  ) {
    return OPERATOR_DISPUTES_HREF;
  }
  const levelSport = item.levelSet?.sport;
  if (
    (item.type === "level_set" || item.type === "level_dispute_decided") &&
    isSport(levelSport)
  ) {
    return youRatingHistoryHref(levelSport);
  }
  const sport = item.game?.sport;
  if (item.type === "level_confirmed" && isSport(sport)) {
    return youRatingsHref(sport);
  }
  if (item.type === "level_recalculated") {
    return youRatingsHref("padel");
  }
  if (item.type === "performance_ratings_open" && item.game) {
    return gameRateHref(item.game.id);
  }
  if (item.type === "game_payment_claimed" && item.game) {
    return gamePaymentsHref(item.game.id);
  }
  if (
    (item.type === "football_pick_room_opened" ||
      item.type === "football_pick_reminder") &&
    item.game
  ) {
    return gamePickRoomHref(item.game.id);
  }
  if (item.type === "tier_points_adjusted" && item.group) {
    return groupTierHistoryHref(item.group.id);
  }
  if (
    (item.type === "group_member_joined" ||
      item.type === "tier_band_changed" ||
      ((item.type === "group_join_requested" ||
        item.type === "group_join_approved" ||
        item.type === "group_join_declined") &&
        !item.game)) &&
    item.group
  ) {
    return `/dashboard/groups/${item.group.id}`;
  }
  if (
    (item.type === "game_player_joined" ||
      item.type === "game_player_left" ||
      item.type === "game_seated_by_organizer" ||
      item.type === "game_side_changed" ||
      item.type === "game_payment_reminder" ||
      item.type === "game_payment_not_received" ||
      item.type === "game_moved_to_waitlist" ||
      item.type === "game_team_changed" ||
      item.type === "king_courts_posted" ||
      item.type === "game_teams_posted" ||
      item.type === "king_final_order_posted" ||
      item.type === "king_place_awarded" ||
      item.type === "match_score_to_confirm" ||
      item.type === "score_added" ||
      item.type === "match_not_played" ||
      item.type === "game_finished" ||
      item.type === "mark_received" ||
      item.type === "mvp_decided" ||
      item.type === "mvp_tie_break" ||
      item.type === "performance_ratings_closed" ||
      item.type === "match_dispute_decided" ||
      item.type === "group_join_requested" ||
      item.type === "group_join_approved" ||
      item.type === "group_join_declined" ||
      item.type === "game_level_range_requested" ||
      item.type === "game_level_range_approved" ||
      item.type === "game_level_range_declined" ||
      item.type === "game_join_requested" ||
      item.type === "game_join_approved" ||
      item.type === "game_join_declined" ||
      item.type === "challenge_proposal_confirmed" ||
      item.type === "challenge_squad_due" ||
      item.type === "challenge_squad_named" ||
      item.type === "football_draft_shared" ||
      item.type === "football_draft_changed" ||
      item.type === "football_draft_approved" ||
      item.type === "football_draft_change_asked" ||
      item.type === "football_pick_done") &&
    item.game
  ) {
    return `/dashboard/games/${item.game.id}`;
  }
  if (item.type === "team_invite_received") {
    return MAIDAN_TEAM_HREF;
  }
  if (
    (item.type === "challenge_proposal_received" ||
      item.type === "challenge_proposal_declined" ||
      item.type === "challenge_proposal_expired" ||
      item.type === "challenge_proposal_passed_over" ||
      item.type === "challenge_rematch_nudge") &&
    item.challenge
  ) {
    return maidanChallengeHref(item.challenge.id);
  }
  if (item.type === "challenge_expired") {
    return `${MAIDAN_VERSUS_HREF}${challengesTabQuery("mine")}`;
  }
  if (
    item.type === "challenge_request_received" ||
    item.type === "challenge_request_suggestion_accepted" ||
    item.type === "challenge_request_withdrawn"
  ) {
    return OPERATOR_REQUESTS_HREF;
  }
  if (
    item.type === "challenge_request_agreed" ||
    item.type === "challenge_request_suggested" ||
    item.type === "challenge_request_declined" ||
    item.type === "challenge_request_expired"
  ) {
    return maidanRequestsHref(item.challengeRequest?.id);
  }
  if (item.type === "challenge_request_posted") {
    return item.challenge
      ? maidanChallengeHref(item.challenge.id)
      : maidanRequestsHref(item.challengeRequest?.id);
  }
  if (item.type === "history_linked") {
    return `/dashboard/games${gamesHubTabQuery("history")}`;
  }
  return null;
}
