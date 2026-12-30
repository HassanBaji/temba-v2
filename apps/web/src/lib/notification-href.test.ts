import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { notificationHref } from "./notification-href";

describe("notificationHref", () => {
  it("opens the Group a Group join is about", () => {
    assert.equal(
      notificationHref({ type: "group_member_joined", group: { id: "g1" } }),
      "/dashboard/groups/g1",
    );
  });

  it("opens the member's own Points and history for a Tier adjustment", () => {
    assert.equal(
      notificationHref({ type: "tier_points_adjusted", group: { id: "g1" } }),
      "/dashboard/groups/g1/points",
    );
    assert.equal(
      notificationHref({ type: "tier_band_changed", group: { id: "g1" } }),
      "/dashboard/groups/g1",
    );
  });

  it("opens the Game a Game join is about", () => {
    assert.equal(
      notificationHref({
        type: "game_player_joined",
        group: { id: "g1" },
        game: { id: "x1" },
      }),
      "/dashboard/games/x1",
    );
    assert.equal(
      notificationHref({ type: "game_player_joined", group: null, game: null }),
      null,
    );
  });

  it("opens the Game a Game join request is about, asked or answered", () => {
    for (const type of [
      "game_join_requested",
      "game_join_approved",
      "game_join_declined",
    ]) {
      assert.equal(
        notificationHref({ type, group: null, game: { id: "x1" } }),
        "/dashboard/games/x1",
      );
    }
  });

  it("opens the King of the court Game a Place award came from", () => {
    assert.equal(
      notificationHref({
        type: "king_place_awarded",
        group: { id: "g1" },
        game: { id: "x1", sport: "padel" },
      }),
      "/dashboard/games/x1",
    );
  });

  it("opens the Game a Game leave is about", () => {
    assert.equal(
      notificationHref({
        type: "game_player_left",
        group: null,
        game: { id: "x2" },
      }),
      "/dashboard/games/x2",
    );
  });

  it("opens the Game an Organizer seated the player on", () => {
    assert.equal(
      notificationHref({
        type: "game_seated_by_organizer",
        group: null,
        game: { id: "x4" },
      }),
      "/dashboard/games/x4",
    );
  });

  it("opens the Game a Finished Game is about", () => {
    assert.equal(
      notificationHref({
        type: "game_finished",
        group: { id: "g1" },
        game: { id: "x3" },
      }),
      "/dashboard/games/x3",
    );
    assert.equal(
      notificationHref({ type: "game_finished", group: null, game: null }),
      null,
    );
  });

  it("opens the Game a received mark came from", () => {
    assert.equal(
      notificationHref({
        type: "mark_received",
        group: null,
        game: { id: "x5" },
      }),
      "/dashboard/games/x5",
    );
  });

  it("opens the Game an MVP notification is about", () => {
    for (const type of ["mvp_decided", "mvp_tie_break"]) {
      assert.equal(
        notificationHref({ type, group: null, game: { id: "x6" } }),
        "/dashboard/games/x6",
      );
    }
  });

  it("opens Match history for a claimed history", () => {
    assert.equal(
      notificationHref({ type: "history_linked", group: null, game: null }),
      "/dashboard/games?tab=history",
    );
  });

  it("opens My team for a Team invite, where the invite is accepted", () => {
    assert.equal(
      notificationHref({ type: "team_invite_received", group: null }),
      "/dashboard/maidan/team",
    );
  });

  it("opens Versus, Mine for an expired Challenge", () => {
    assert.equal(
      notificationHref({ type: "challenge_expired", group: null }),
      "/dashboard/maidan/play/versus?tab=mine",
    );
  });

  it("opens the Operator queue for what a Team did with its Challenge request", () => {
    for (const type of [
      "challenge_request_received",
      "challenge_request_suggestion_accepted",
      "challenge_request_withdrawn",
    ]) {
      assert.equal(
        notificationHref({ type, group: null }),
        "/dashboard/operator/requests",
      );
    }
  });

  it("opens Requests for what Temba did with a Challenge request", () => {
    for (const type of [
      "challenge_request_agreed",
      "challenge_request_suggested",
      "challenge_request_declined",
      "challenge_request_expired",
    ]) {
      assert.equal(
        notificationHref({ type, group: null }),
        "/dashboard/maidan/requests",
      );
      assert.equal(
        notificationHref({
          type,
          group: null,
          challengeRequest: { id: "r1" },
        }),
        "/dashboard/maidan/requests?request=r1",
      );
    }
  });

  it("opens the posted Challenge of a Challenge request, and Requests when it is gone", () => {
    assert.equal(
      notificationHref({
        type: "challenge_request_posted",
        group: null,
        challenge: { id: "c1" },
      }),
      "/dashboard/maidan/challenges/c1",
    );
    assert.equal(
      notificationHref({
        type: "challenge_request_posted",
        group: null,
        challenge: null,
      }),
      "/dashboard/maidan/requests",
    );
  });

  it("opens the Challenge a Proposal was received, declined, expired or passed over on, or a Rematch nudged, and the Game a confirm or squad reminder is about", () => {
    for (const type of [
      "challenge_proposal_received",
      "challenge_proposal_declined",
      "challenge_proposal_expired",
      "challenge_proposal_passed_over",
      "challenge_rematch_nudge",
    ]) {
      assert.equal(
        notificationHref({ type, group: null, challenge: { id: "c1" } }),
        "/dashboard/maidan/challenges/c1",
      );
    }
    for (const type of [
      "challenge_proposal_confirmed",
      "challenge_squad_due",
      "challenge_squad_named",
      "football_draft_shared",
      "football_draft_changed",
      "football_draft_approved",
      "football_draft_change_asked",
      "football_pick_done",
    ]) {
      assert.equal(
        notificationHref({
          type,
          group: null,
          game: { id: "g1" },
          challenge: { id: "c1" },
        }),
        "/dashboard/games/g1",
      );
    }
    for (const type of [
      "football_pick_room_opened",
      "football_pick_reminder",
    ]) {
      assert.equal(
        notificationHref({ type, group: null, game: { id: "g1" } }),
        "/dashboard/games/g1/pick",
      );
    }
    assert.equal(
      notificationHref({ type: "challenge_proposal_received", group: null }),
      null,
    );
  });

  it("opens Rate the game when ratings open for the Organizer", () => {
    assert.equal(
      notificationHref({
        type: "performance_ratings_open",
        group: { id: "g2" },
        game: { id: "g1" },
      }),
      "/dashboard/games/g1/rate",
    );
  });

  it("opens the payments list when a player says they paid, and the Game for the player's own notices", () => {
    assert.equal(
      notificationHref({
        type: "game_payment_claimed",
        group: { id: "g2" },
        game: { id: "g1" },
      }),
      "/dashboard/games/g1/payments",
    );
    for (const type of ["game_payment_reminder", "game_payment_not_received"]) {
      assert.equal(
        notificationHref({ type, group: { id: "g2" }, game: { id: "g1" } }),
        "/dashboard/games/g1",
      );
    }
  });

  it("opens the Operator Disputes page for a raised dispute, and the Game once decided", () => {
    assert.equal(
      notificationHref({
        type: "match_dispute_raised",
        group: null,
        game: { id: "g1" },
      }),
      "/dashboard/operator/disputes",
    );
    assert.equal(
      notificationHref({
        type: "match_dispute_decided",
        group: null,
        game: { id: "g1" },
      }),
      "/dashboard/games/g1",
    );
  });

  it("opens the Game when ratings close, on a Group's Game or one with no Group", () => {
    assert.equal(
      notificationHref({
        type: "performance_ratings_closed",
        group: { id: "g2" },
        game: { id: "g1" },
      }),
      "/dashboard/games/g1",
    );
    assert.equal(
      notificationHref({
        type: "performance_ratings_closed",
        group: null,
        game: { id: "g1" },
      }),
      "/dashboard/games/g1",
    );
  });

  it("opens Rating history on the sport whose Level was adjusted, where it can be disputed", () => {
    for (const type of ["level_set", "level_dispute_decided"]) {
      assert.equal(
        notificationHref({
          type,
          group: { id: "g2" },
          levelSet: { sport: "padel" },
        }),
        "/dashboard/you/ratings/history?sport=padel",
      );
    }
    assert.equal(notificationHref({ type: "level_set", group: null }), null);
  });

  it("opens Operator disputes for a raised Level dispute", () => {
    assert.equal(
      notificationHref({
        type: "level_dispute_raised",
        group: null,
        levelSet: { sport: "football" },
      }),
      "/dashboard/operator/disputes",
    );
  });

  it("opens Ratings on the sport whose Level was confirmed", () => {
    assert.equal(
      notificationHref({
        type: "level_confirmed",
        group: null,
        game: { id: "g1", sport: "padel" },
      }),
      "/dashboard/you/ratings?sport=padel",
    );
    assert.equal(
      notificationHref({
        type: "level_confirmed",
        group: null,
        game: { id: "g1", sport: null },
      }),
      null,
    );
  });

  it("opens padel Ratings when the Level recalculation changed the Level", () => {
    assert.equal(
      notificationHref({ type: "level_recalculated", group: null, game: null }),
      "/dashboard/you/ratings?sport=padel",
    );
  });

  it("has no target without a Group or for a type it does not know", () => {
    assert.equal(
      notificationHref({ type: "group_member_joined", group: null }),
      null,
    );
    assert.equal(
      notificationHref({ type: "something_new", group: { id: "g1" } }),
      null,
    );
  });
});
