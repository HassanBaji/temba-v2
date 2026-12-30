import { describe, expect, it } from "vitest";

import type { MaidanHubInput } from "./maidan";
import { maidanModesView, maidanPlayActions } from "./maidan-play";

function hub(
  overrides: {
    sport?: MaidanHubInput["sport"];
    teams?: number;
    acting?: number;
    versusOpen?: number;
    rushOpen?: number;
  } = {},
): MaidanHubInput {
  return {
    sport: overrides.sport ?? "football",
    team: {
      count: overrides.teams ?? 1,
      primary: null,
      actingCount: overrides.acting ?? 1,
      askingCount: overrides.acting ?? 1,
      pendingInvites: 0,
    },
    play: {
      versusOpen: overrides.versusOpen ?? 5,
      rushOpen: overrides.rushOpen ?? 3,
      nextRush: null,
    },
    requests: { live: 0, needsAnswer: 0, suggestion: null },
    operator: null,
  };
}

describe("maidanModesView", () => {
  it("reads Versus then Rush for football", () => {
    expect(maidanModesView(hub(), "en")).toEqual([
      {
        mode: "versus",
        title: "Versus",
        tagline: "Team against team",
        line: "5 challenges open",
        target: { kind: "versus" },
        pictureLabel: "Two teams facing each other on a pitch",
        accessibilityLabel: "Versus, Team against team, 5 challenges open",
      },
      {
        mode: "rush",
        title: "Rush",
        tagline: "Join on your own",
        line: "3 games open",
        target: { kind: "rush" },
        pictureLabel: "Single players filling the seats of one game",
        accessibilityLabel: "Rush, Join on your own, 3 games open",
      },
    ]);
  });

  it("says pair on padel", () => {
    const cards = maidanModesView(hub({ sport: "padel" }), "en");
    expect(cards.map((card) => card.tagline)).toEqual([
      "Pair against pair",
      "Join alone, get a partner",
    ]);
    expect(cards.map((card) => card.pictureLabel)).toEqual([
      "Two pairs facing each other on a court",
      "Single players filling a court",
    ]);
  });

  it("counts one, and reads zero as words", () => {
    expect(
      maidanModesView(hub({ versusOpen: 1, rushOpen: 1 }), "en").map(
        (card) => card.line,
      ),
    ).toEqual(["1 challenge open", "1 game open"]);
    expect(
      maidanModesView(hub({ versusOpen: 0, rushOpen: 0 }), "en").map(
        (card) => card.line,
      ),
    ).toEqual(["None open yet", "None open yet"]);
  });

  it("reads in Arabic", () => {
    expect(
      maidanModesView(hub(), "ar").map((card) => [card.title, card.line]),
    ).toEqual([
      ["فيرسس", "5 تحديات مفتوحة"],
      ["راش", "3 مباريات مفتوحة"],
    ]);
  });
});

describe("maidanPlayActions", () => {
  it("offers Join a game and Request a challenge to someone who acts for a Team", () => {
    expect(maidanPlayActions(hub(), "en")).toEqual([
      {
        key: "join",
        label: "Join a game",
        target: { kind: "versus" },
        solid: true,
      },
      {
        key: "request",
        label: "Request a challenge",
        target: { kind: "request_new" },
        solid: false,
      },
    ]);
  });

  it("keeps Request a challenge from a member who acts for no Team", () => {
    expect(
      maidanPlayActions(hub({ acting: 0 }), "en").map((action) => action.key),
    ).toEqual(["join"]);
  });

  it("sends a player with no Team to Rush", () => {
    expect(maidanPlayActions(hub({ teams: 0, acting: 0 }), "en")).toEqual([
      {
        key: "join",
        label: "Join a game",
        target: { kind: "rush" },
        solid: true,
      },
    ]);
  });

  it("sends a Team to Rush only when Versus has nothing open and Rush does", () => {
    expect(
      maidanPlayActions(hub({ versusOpen: 0, rushOpen: 2 }), "en")[0]?.target,
    ).toEqual({ kind: "rush" });
    expect(
      maidanPlayActions(hub({ versusOpen: 0, rushOpen: 0 }), "en")[0]?.target,
    ).toEqual({ kind: "versus" });
  });
});
