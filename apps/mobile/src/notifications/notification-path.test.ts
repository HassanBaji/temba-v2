import { describe, expect, it } from "vitest";

import { notificationPath } from "./notification-path";

const group = { id: "g1" };
const game = { id: "x1" };
const challenge = { id: "c1" };

describe("notificationPath", () => {
  it("opens the Group for Group notifications", () => {
    expect(notificationPath({ type: "group_member_joined", group })).toBe(
      "/groups/g1",
    );
    expect(notificationPath({ type: "tier_band_changed", group })).toBe(
      "/groups/g1",
    );
  });

  it("opens Rating history on the sport whose Level was adjusted", () => {
    for (const type of ["level_set", "level_dispute_decided"]) {
      expect(
        notificationPath({ type, group, levelSet: { sport: "football" } }),
      ).toBe("/profile/rating-history?sport=football");
    }
    expect(notificationPath({ type: "level_set", group })).toBeNull();
  });

  it("opens the member's own Points and history for a Tier adjustment", () => {
    expect(notificationPath({ type: "tier_points_adjusted", group })).toBe(
      "/groups/tier-history?groupId=g1",
    );
    expect(
      notificationPath({ type: "group_join_approved", group, game: null }),
    ).toBe("/groups/g1");
  });

  it("opens the Game when a join request came through a Game", () => {
    expect(
      notificationPath({ type: "group_join_requested", group, game }),
    ).toBe("/games/x1");
  });

  it("opens the Game for Game notifications", () => {
    for (const type of [
      "game_player_joined",
      "match_score_to_confirm",
      "mvp_decided",
      "challenge_squad_due",
      "king_place_awarded",
      "football_draft_shared",
      "football_draft_changed",
      "football_draft_approved",
      "football_draft_change_asked",
      "football_pick_done",
    ]) {
      expect(notificationPath({ type, group: null, game })).toBe("/games/x1");
    }
  });

  it("opens the Pick room when it opens and on a reminder", () => {
    for (const type of [
      "football_pick_room_opened",
      "football_pick_reminder",
    ]) {
      expect(notificationPath({ type, group: null, game })).toBe(
        "/games/x1/pick",
      );
    }
  });

  it("opens Maidan for Challenge and Team notifications", () => {
    expect(
      notificationPath({
        type: "challenge_proposal_received",
        group: null,
        challenge,
      }),
    ).toBe("/maidan/challenges/c1");
    expect(
      notificationPath({ type: "team_invite_received", group: null }),
    ).toBe("/maidan/team");
    expect(notificationPath({ type: "challenge_expired", group: null })).toBe(
      "/maidan/play/versus?tab=mine",
    );
  });

  it("opens Requests when Temba answers a Challenge request", () => {
    for (const type of [
      "challenge_request_agreed",
      "challenge_request_suggested",
      "challenge_request_declined",
      "challenge_request_expired",
    ]) {
      expect(notificationPath({ type, group: null })).toBe("/maidan/requests");
      expect(notificationPath({ type, group: null, challenge })).toBe(
        "/maidan/requests",
      );
      expect(
        notificationPath({
          type,
          group: null,
          challengeRequest: { id: "r1" },
        }),
      ).toBe("/maidan/requests?request=r1");
    }
  });

  it("opens the Challenge once a request is posted, and Requests when the item carries none", () => {
    expect(
      notificationPath({
        type: "challenge_request_posted",
        group: null,
        challenge,
      }),
    ).toBe("/maidan/challenges/c1");
    expect(
      notificationPath({
        type: "challenge_request_posted",
        group: null,
        challenge: null,
      }),
    ).toBe("/maidan/requests");
  });

  it("has no screen for what an Operator is told about a Challenge request", () => {
    for (const type of [
      "challenge_request_received",
      "challenge_request_suggestion_accepted",
      "challenge_request_withdrawn",
    ]) {
      expect(notificationPath({ type, group: null, challenge })).toBeNull();
    }
  });

  it("opens Rate the game when ratings open for the Organizer", () => {
    expect(
      notificationPath({ type: "performance_ratings_open", group, game }),
    ).toBe("/games/x1/rate");
  });

  it("opens the payments list when a player says they paid, and the Game for the player's own notices", () => {
    expect(
      notificationPath({ type: "game_payment_claimed", group, game }),
    ).toBe("/games/x1/payments");
    for (const type of ["game_payment_reminder", "game_payment_not_received"]) {
      expect(notificationPath({ type, group, game })).toBe("/games/x1");
    }
  });

  it("opens the Game for a Match dispute, raised or decided", () => {
    for (const type of ["match_dispute_raised", "match_dispute_decided"]) {
      expect(notificationPath({ type, group: null, game })).toBe("/games/x1");
    }
  });

  it("opens the Game when ratings close, on a Group's Game or one with no Group", () => {
    expect(
      notificationPath({ type: "performance_ratings_closed", group, game }),
    ).toBe("/games/x1");
    expect(
      notificationPath({
        type: "performance_ratings_closed",
        group: null,
        game,
      }),
    ).toBe("/games/x1");
  });

  it("opens the Games history for linked history", () => {
    expect(notificationPath({ type: "history_linked", group: null })).toBe(
      "/games?tab=history",
    );
  });

  it("opens Ratings on the sport whose Level was confirmed", () => {
    expect(
      notificationPath({
        type: "level_confirmed",
        group: null,
        game: { id: "x1", sport: "football" },
      }),
    ).toBe("/profile/ratings?sport=football");
    expect(
      notificationPath({ type: "level_confirmed", group: null, game: null }),
    ).toBeNull();
  });

  it("opens padel Ratings when the Level recalculation changed the Level", () => {
    expect(
      notificationPath({ type: "level_recalculated", group: null, game: null }),
    ).toBe("/profile/ratings?sport=padel");
  });

  it("has no target when the subject is missing or the type is unknown", () => {
    expect(notificationPath({ type: "game_finished", group: null })).toBeNull();
    expect(
      notificationPath({ type: "challenge_proposal_received", group: null }),
    ).toBeNull();
    expect(notificationPath({ type: "something_new", group })).toBeNull();
  });
});
