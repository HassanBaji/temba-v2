import { describe, expect, it } from "vitest";

import { maidanTargetPath } from "./maidan-target-path";

describe("maidanTargetPath", () => {
  it("opens the hub's sections", () => {
    expect(maidanTargetPath({ kind: "team" })).toBe("/maidan/team");
    expect(maidanTargetPath({ kind: "play" })).toBe("/maidan/play");
    expect(maidanTargetPath({ kind: "requests" })).toBe("/maidan/requests");
  });

  it("opens a Game mode", () => {
    expect(maidanTargetPath({ kind: "versus" })).toBe("/maidan/play/versus");
    expect(maidanTargetPath({ kind: "rush" })).toBe("/maidan/play/rush");
  });

  it("opens a Team's own page, with its invite sheet up when asked", () => {
    expect(maidanTargetPath({ kind: "team_home", teamId: "t1" })).toBe(
      "/maidan/teams/t1",
    );
    expect(maidanTargetPath({ kind: "team_invite", teamId: "t1" })).toBe(
      "/maidan/teams/t1?invite=1",
    );
    expect(maidanTargetPath({ kind: "team_new" })).toBe("/maidan/teams/new");
  });

  it("opens a Game in the Games tab", () => {
    expect(maidanTargetPath({ kind: "game", gameId: "g1" })).toBe("/games/g1");
  });

  it("opens the request form", () => {
    expect(maidanTargetPath({ kind: "request_new" })).toBe(
      "/maidan/requests/new",
    );
  });

  it("has nowhere to send an Operator: the queue is on the web", () => {
    expect(maidanTargetPath({ kind: "operator_queue" })).toBeNull();
  });
});
