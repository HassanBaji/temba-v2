import { describe, expect, it } from "vitest";

import {
  plannedSocialRoundMatches,
  poolKnockoutRoundMatches,
  socialCourtCountOf,
} from "./social-estimate-line";

const SOCIAL = {
  format: "friendly_tournament",
  tournamentShape: "groups_only",
  teamsAllowed: 12,
  poolCount: 2,
  qualifiersPerPool: null,
  roundCount: null,
};

describe("plannedSocialRoundMatches", () => {
  it("plans one Pass of the groups: two groups of six play five Rounds of six", () => {
    expect(plannedSocialRoundMatches(SOCIAL)).toEqual([6, 6, 6, 6, 6]);
  });

  it("follows the Round count the Organizer picked", () => {
    expect(plannedSocialRoundMatches({ ...SOCIAL, roundCount: 3 })).toEqual([
      6, 6, 6,
    ]);
  });

  it("adds the Knockout rounds after the groups", () => {
    const game = {
      ...SOCIAL,
      tournamentShape: "groups_then_knockout",
      qualifiersPerPool: 2,
    };
    expect(poolKnockoutRoundMatches(game)).toEqual([2, 1]);
    expect(plannedSocialRoundMatches(game)).toEqual([6, 6, 6, 6, 6, 2, 1]);
  });

  it("counts a Knockout only Social by its tree", () => {
    expect(
      plannedSocialRoundMatches({
        ...SOCIAL,
        tournamentShape: "knockout_only",
        teamsAllowed: 8,
        poolCount: null,
      }),
    ).toEqual([4, 2, 1]);
  });

  it("has nothing to estimate for a shape with no fixed draw", () => {
    expect(
      plannedSocialRoundMatches({
        ...SOCIAL,
        tournamentShape: "king_of_the_court",
        poolCount: null,
      }),
    ).toBeNull();
    expect(poolKnockoutRoundMatches(SOCIAL)).toEqual([]);
  });
});

describe("socialCourtCountOf", () => {
  it("reads the stored Court count", () => {
    expect(
      socialCourtCountOf({
        courtCount: 6,
        teamsAllowed: 16,
        recordedCourts: [],
      }),
    ).toBe(6);
  });

  it("falls back on a Social from before the count was stored", () => {
    expect(
      socialCourtCountOf({
        courtCount: null,
        teamsAllowed: 12,
        recordedCourts: [{}, {}, {}],
      }),
    ).toBe(3);
    expect(socialCourtCountOf({ teamsAllowed: 12, recordedCourts: [] })).toBe(
      6,
    );
  });
});
