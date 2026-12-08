import { bahrainDate } from "@repo/domain/bahrain-date.test-support";
import { createCreateGameFixtures } from "@repo/domain/create-game-fixtures";
import { createSocialSummary } from "@repo/domain/create-social-summary";
import { describe, expect, it } from "vitest";

import {
  createSocialInput,
  levelRangeEntryValue,
  levelRangeSummary,
  priceEntryValue,
  socialReviewRows,
  socialWhenValue,
} from "./create-summary";

const NOW = bahrainDate(2026, 9, 4, 12, 0, 0);
const fixtures = createCreateGameFixtures(NOW);

/** The design's Social: 12 teams in 2 groups, 3:30 to 7:00 PM, at a Venue with 8 Courts. */
const social = {
  ...fixtures.drafts.tournamentGroupsOnly,
  day: "2026-10-09",
  startTime: "15:30",
  finishTime: "19:00",
  teamCount: 12,
  poolCount: 2,
  courtIds: [],
  matchMinutes: "30",
};
const VENUE_COURTS = 8;

function summaryOf(draft: typeof social, venueCourtCount = VENUE_COURTS) {
  return createSocialSummary(
    createSocialInput(draft, venueCourtCount, "en"),
    "en",
  );
}

describe("levelRangeSummary", () => {
  it("reads Any for both bounds and is open when neither is set", () => {
    expect(levelRangeSummary("none", "none", "en")).toEqual({
      minimum: "Any",
      maximum: "Any",
      open: true,
    });
  });

  it("shows the minimum alone", () => {
    expect(levelRangeSummary("C", "none", "en")).toEqual({
      minimum: "C",
      maximum: "Any",
      open: false,
    });
  });

  it("shows the maximum alone", () => {
    expect(levelRangeSummary("none", "B+", "en")).toEqual({
      minimum: "Any",
      maximum: "B+",
      open: false,
    });
  });

  it("shows both bounds", () => {
    expect(levelRangeSummary("D+", "B", "en")).toEqual({
      minimum: "D+",
      maximum: "B",
      open: false,
    });
  });

  it("reads Arabic", () => {
    expect(levelRangeSummary("none", "B", "ar").minimum).toBe("أي");
  });

  it("reads football bounds in OVR while still storing bands", () => {
    expect(levelRangeSummary("C", "B", "en", "football")).toEqual({
      minimum: "OVR 64",
      maximum: "OVR 86",
      open: false,
    });
    expect(levelRangeSummary("none", "B", "en", "football").minimum).toBe(
      "Any",
    );
  });
});

describe("the step 3 summary card", () => {
  it("says what the format gives and, with a Game length, that it fits before the finish", () => {
    expect(summaryOf(social)).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate:
        "At 30 min a game, about 2 h 30 of play. Done around 6:00 PM, before your 7:00 PM finish.",
      runsPast: false,
    });
  });

  it("has no estimate while the Game length is not set", () => {
    expect(summaryOf({ ...social, matchMinutes: "" })).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate: null,
      runsPast: false,
    });
  });

  it("says how far past the finish a longer game runs, without refusing it", () => {
    expect(summaryOf({ ...social, matchMinutes: "45" })).toMatchObject({
      estimate:
        "At 45 min a game, about 3 h 45 of play. Done around 7:15 PM, 15 min past your 7:00 PM finish.",
      runsPast: true,
    });
  });

  it("reads a Game length that is not valid yet as not set", () => {
    expect(summaryOf({ ...social, matchMinutes: "7" })?.estimate).toBeNull();
  });

  it("takes longer on the fewer Courts a small Venue has", () => {
    expect(summaryOf(social, 3)?.estimate).toBe(
      "At 30 min a game, about 5 h of play. Done around 8:30 PM, 1 h 30 past your 7:00 PM finish.",
    );
  });

  it("counts the knockout after the groups", () => {
    expect(
      summaryOf({
        ...social,
        tournamentShape: "groups_then_knockout",
        poolCount: 3,
        matchMinutes: "",
      }),
    ).toMatchObject({
      title: "18 group matches, then 5 knockout",
      line: "The best in each group carry on.",
    });
  });

  it("says how many Rounds of the open Rounds shape fit", () => {
    expect(summaryOf({ ...social, tournamentShape: "rounds" })).toMatchObject({
      title: "6 matches a round",
      line: "One table. Add rounds for as long as you play.",
      estimate: "At 30 min a game, 7 rounds fit before your 7:00 PM finish.",
      runsPast: false,
    });
  });
});

describe("socialWhenValue", () => {
  it("reads the day with start to finish", () => {
    expect(socialWhenValue(social, "en")).toBe("Fri 9 Oct, 3:30 PM to 7:00 PM");
  });

  it("is nothing until both times are picked", () => {
    expect(socialWhenValue({ ...social, finishTime: "" }, "en")).toBeNull();
  });
});

describe("entry row values", () => {
  it("reads the Level range on Who can enter", () => {
    expect(levelRangeEntryValue("none", "none", "en")).toBe("Anyone");
    expect(levelRangeEntryValue("C", "B", "en")).toBe("C to B");
    expect(levelRangeEntryValue("C", "none", "en")).toBe("C and up");
    expect(levelRangeEntryValue("none", "B", "en")).toBe("Up to B");
  });

  it("reads the price as not set, free or the amount", () => {
    expect(priceEntryValue("", "en")).toBe("Not set");
    expect(priceEntryValue("0", "en")).toBe("Free");
    expect(priceEntryValue("5.25", "en")).toBe("5.250 BD");
    expect(priceEntryValue("4,5 BD", "en")).toBe("4,5 BD");
  });
});

describe("socialReviewRows", () => {
  const input = {
    draft: social,
    groupName: "Tuesday Night Padel",
    venueName: "World Padel Academy",
    venueCourtCount: VENUE_COURTS,
  };

  it("lists the place, the window, the format, its size, the Courts and the play", () => {
    expect(socialReviewRows(input, "en")).toEqual([
      { label: "Group", value: "Tuesday Night Padel" },
      { label: "Venue", value: "World Padel Academy" },
      { label: "When", value: "Fri 9 Oct, 3:30 PM to 7:00 PM" },
      { label: "Format", value: "Groups only, 2 groups" },
      { label: "Teams", value: "12, in pairs" },
      { label: "Courts", value: "6, worked out" },
      { label: "Game length", value: "30 min" },
      {
        label: "Play",
        value: "30 matches, about 2 h 30, done around 6:00 PM",
      },
    ]);
  });

  it("reads Not set and the Match count alone without a Game length", () => {
    const rows = socialReviewRows(
      { ...input, draft: { ...social, matchMinutes: "" } },
      "en",
    );
    expect(rows.slice(-2)).toEqual([
      { label: "Game length", value: "Not set" },
      { label: "Play", value: "30 matches" },
    ]);
  });

  it("says how many of the Courts are named, and that players sign up alone", () => {
    const rows = socialReviewRows(
      {
        ...input,
        draft: {
          ...social,
          courtIds: ["court-1", "court-2", "court-3"],
          organizerMakesTeams: true,
        },
      },
      "en",
    );
    expect(rows).toContainEqual({ label: "Courts", value: "6, 3 named" });
    expect(rows).toContainEqual({
      label: "Teams",
      value: "12, signing up alone",
    });
  });

  it("leaves the group count off a format without Groups", () => {
    const rows = socialReviewRows(
      { ...input, draft: { ...social, tournamentShape: "knockout_only" } },
      "en",
    );
    expect(rows).toContainEqual({ label: "Format", value: "Knockout only" });
  });
});
