import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { maidanTargetHref } from "./maidan-target-href";

describe("maidanTargetHref", () => {
  it("opens the hub's sections", () => {
    assert.equal(maidanTargetHref({ kind: "team" }), "/dashboard/maidan/team");
    assert.equal(maidanTargetHref({ kind: "play" }), "/dashboard/maidan/play");
    assert.equal(
      maidanTargetHref({ kind: "requests" }),
      "/dashboard/maidan/requests",
    );
  });

  it("opens a Game mode", () => {
    assert.equal(
      maidanTargetHref({ kind: "versus" }),
      "/dashboard/maidan/play/versus",
    );
    assert.equal(
      maidanTargetHref({ kind: "rush" }),
      "/dashboard/maidan/play/rush",
    );
  });

  it("opens a Team's own page, with its invite dialog open when asked", () => {
    assert.equal(
      maidanTargetHref({ kind: "team_home", teamId: "t1" }),
      "/dashboard/teams/t1",
    );
    assert.equal(
      maidanTargetHref({ kind: "team_invite", teamId: "t1" }),
      "/dashboard/teams/t1?invite=1",
    );
    assert.equal(
      maidanTargetHref({ kind: "team_new" }),
      "/dashboard/teams/new",
    );
  });

  it("opens a Game's own page", () => {
    assert.equal(
      maidanTargetHref({ kind: "game", gameId: "g1" }),
      "/dashboard/games/g1",
    );
  });

  it("opens the request form", () => {
    assert.equal(
      maidanTargetHref({ kind: "request_new" }),
      "/dashboard/maidan/requests/new",
    );
  });

  it("sends an Operator to the queue", () => {
    assert.equal(
      maidanTargetHref({ kind: "operator_queue" }),
      "/dashboard/operator/requests",
    );
  });
});
