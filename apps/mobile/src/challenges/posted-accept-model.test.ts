import {
  postedAcceptView,
  type PostedAcceptInput,
  type PostedAcceptView,
} from "@repo/domain/challenge-accept";
import { describe, expect, it } from "vitest";

import {
  postedAcceptEnd,
  postedAcceptLeads,
  postedAcceptRows,
} from "./posted-accept-model";

const hidd = { id: "hidd", displayName: "Hidd United" };
const budaiya = { id: "budaiya", displayName: "Budaiya Boys" };

function challenge(
  viewer: PostedAcceptInput["viewer"],
  overrides: Partial<PostedAcceptInput> = {},
): PostedAcceptInput {
  return {
    sport: "football",
    sideSize: 7,
    team: { displayName: "Gooz FC" },
    posted: {
      venue: { id: "arad", name: "Arad Fort Pitch", city: "Arad" },
      court: { id: "p2", name: "Pitch 2" },
      startsAt: new Date("2026-11-13T18:00:00Z"),
      pricePerPlayerFils: 1500,
    },
    viewer,
    ...overrides,
  };
}

function view(
  viewer: PostedAcceptInput["viewer"],
  overrides: Partial<PostedAcceptInput> = {},
): PostedAcceptView {
  const result = postedAcceptView(challenge(viewer, overrides), "en");
  if (!result) {
    throw new Error("expected a posted Challenge");
  }
  return result;
}

describe("postedAcceptEnd", () => {
  it("confirms with the viewer's one Team", () => {
    expect(postedAcceptEnd(view({ eligibleTeams: [hidd] }), null)).toEqual({
      kind: "confirm",
      teamId: "hidd",
    });
  });

  it("confirms with the picked Team, starting on the first", () => {
    const two = view({ eligibleTeams: [hidd, budaiya] });
    expect(postedAcceptEnd(two, null)).toEqual({
      kind: "confirm",
      teamId: "hidd",
    });
    expect(postedAcceptEnd(two, "budaiya")).toEqual({
      kind: "confirm",
      teamId: "budaiya",
    });
  });

  it("falls back to the first Team when the pick may no longer accept", () => {
    expect(postedAcceptEnd(view({ eligibleTeams: [hidd] }), "budaiya")).toEqual(
      { kind: "confirm", teamId: "hidd" },
    );
  });

  it("says why when the viewer's Team may not accept, with nothing to press", () => {
    expect(
      postedAcceptEnd(
        view({ eligibleTeams: [], ineligibleReason: "roster_short" }),
        "hidd",
      ),
    ).toEqual({ kind: "blocked", line: "Your Roster is short for 7-a-side" });
    expect(
      postedAcceptEnd(
        view({ eligibleTeams: [], ineligibleReason: "own" }),
        null,
      ),
    ).toEqual({ kind: "blocked", line: "Your Team's challenge" });
  });

  it("leads a viewer with no Team of the sport to create one", () => {
    expect(
      postedAcceptEnd(
        view({ eligibleTeams: [], ineligibleReason: "no_team" }),
        null,
      ),
    ).toEqual({
      kind: "no_team",
      line: "You need a football team to accept",
      actionLabel: "Create a team",
      path: "/maidan/teams/new",
    });
    expect(
      postedAcceptEnd(
        view(
          { eligibleTeams: [], ineligibleReason: "no_team" },
          { sport: "padel", sideSize: null },
        ),
        null,
      ),
    ).toMatchObject({
      kind: "no_team",
      line: "You need a padel pair to accept",
      actionLabel: "Create a pair",
    });
  });
});

describe("postedAcceptRows", () => {
  it("closes the terms with the one Team that accepts", () => {
    expect(postedAcceptRows(view({ eligibleTeams: [hidd] }))).toEqual([
      { key: "when", label: "When", value: "Fri 13 Nov, 9:00 PM" },
      { key: "venue", label: "Venue", value: "Arad Fort Pitch, Pitch 2" },
      { key: "format", label: "Format", value: "7-a-side" },
      { key: "price", label: "Price", value: "1.500 BD each" },
      { key: "team", label: "Your team", value: "Hidd United" },
    ]);
  });

  it("lists the terms alone when the Team is picked below, or none may accept", () => {
    const keys = (rows: readonly { key: string }[]) =>
      rows.map((row) => row.key);
    expect(
      keys(postedAcceptRows(view({ eligibleTeams: [hidd, budaiya] }))),
    ).toEqual(["when", "venue", "format", "price"]);
    expect(
      keys(
        postedAcceptRows(
          view({ eligibleTeams: [], ineligibleReason: "level_outside" }),
        ),
      ),
    ).toEqual(["when", "venue", "format", "price"]);
    expect(keys(postedAcceptRows(view({ eligibleTeams: [] })))).toEqual([
      "when",
      "venue",
      "format",
      "price",
    ]);
  });
});

describe("postedAcceptLeads", () => {
  it("leads to the sheet with a Team that may accept, or with none of the sport yet", () => {
    expect(postedAcceptLeads(view({ eligibleTeams: [hidd] }))).toBe(true);
    expect(
      postedAcceptLeads(
        view({ eligibleTeams: [], ineligibleReason: "no_team" }),
      ),
    ).toBe(true);
  });

  it("leads nowhere when the viewer's Team may not accept, or the Challenge takes Proposals", () => {
    expect(
      postedAcceptLeads(
        view({ eligibleTeams: [], ineligibleReason: "shares_member" }),
      ),
    ).toBe(false);
    expect(
      postedAcceptLeads(
        postedAcceptView(
          challenge({ eligibleTeams: [hidd] }, { posted: null }),
          "en",
        ),
      ),
    ).toBe(false);
  });
});
