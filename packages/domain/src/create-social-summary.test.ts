import { isolate } from "@repo/i18n/bidi";
import { describe, expect, it } from "vitest";

import { bahrainDate } from "./bahrain-date.test-support";
import type { CreateTournamentShape } from "./create-game-flow";
import { friendlyTournamentPlan } from "./create-game-submit";
import {
  createSocialEstimate,
  createSocialHeaderUnit,
  createSocialMatchCount,
  createSocialReviewPlay,
  createSocialSummary,
} from "./create-social-summary";

const WINDOW = {
  windowStart: bahrainDate(2026, 10, 29, 15, 30, 0),
  windowEnd: bahrainDate(2026, 10, 29, 19, 0, 0),
};

function social(
  tournamentShape: CreateTournamentShape,
  overrides: {
    teamCount?: number;
    poolCount?: number;
    qualifiersPerPool?: number;
    venueCourtCount?: number;
    matchMinutes?: number | null;
    window?: typeof WINDOW | null;
  } = {},
) {
  const teamCount = overrides.teamCount ?? 12;
  return {
    plan: friendlyTournamentPlan({
      teamCount,
      poolCount: overrides.poolCount ?? 2,
      qualifiersPerPool: overrides.qualifiersPerPool ?? 2,
      tournamentShape,
    }),
    tournamentShape,
    teamCount,
    venueCourtCount: overrides.venueCourtCount ?? 8,
    matchMinutes: overrides.matchMinutes ?? null,
    window: overrides.window === undefined ? WINDOW : overrides.window,
  };
}

describe("createSocialSummary, Groups only", () => {
  it("counts the Matches and Rounds of one Pass, with no estimate until a Game length is set", () => {
    expect(createSocialSummary(social("groups_only"), "en")).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate: null,
      runsPast: false,
    });
  });

  it("says when the play is done, with a Game length", () => {
    expect(
      createSocialSummary(social("groups_only", { matchMinutes: 30 }), "en"),
    ).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate:
        "At 30 min a game, about 2 h 30 of play. Done around 6:00 PM, before your 7:00 PM finish.",
      runsPast: false,
    });
  });

  it("says how far past the finish it runs, and still gives the card", () => {
    expect(
      createSocialSummary(social("groups_only", { matchMinutes: 45 }), "en"),
    ).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate:
        "At 45 min a game, about 3 h 45 of play. Done around 7:15 PM, 15 min past your 7:00 PM finish.",
      runsPast: true,
    });
  });

  it("speaks of one table when there is one group", () => {
    expect(
      createSocialSummary(social("groups_only", { poolCount: 1 }), "en"),
    ).toMatchObject({
      title: "66 matches in 11 rounds",
      line: "Everyone meets once. One table.",
    });
  });

  it("estimates on the Court count the Venue caps", () => {
    expect(
      createSocialSummary(
        social("groups_only", { matchMinutes: 30, venueCourtCount: 4 }),
        "en",
      ),
    ).toMatchObject({
      estimate:
        "At 30 min a game, about 5 h of play. Done around 8:30 PM, 1 h 30 past your 7:00 PM finish.",
      runsPast: true,
    });
    expect(
      createSocialSummary(
        social("groups_only", { teamCount: 18, matchMinutes: 30 }),
        "en",
      ),
    ).toMatchObject({
      title: "72 matches in 9 rounds",
      estimate:
        "At 30 min a game, about 4 h 30 of play. Done around 8:00 PM, 1 h past your 7:00 PM finish.",
      runsPast: true,
    });
  });

  it("has no estimate until step 2 gives a window", () => {
    expect(
      createSocialSummary(
        social("groups_only", { matchMinutes: 30, window: null }),
        "en",
      ),
    ).toEqual({
      title: "30 matches in 5 rounds",
      line: "Everyone in a group meets once. One table for each group.",
      estimate: null,
      runsPast: false,
    });
  });
});

describe("createSocialSummary, Rounds", () => {
  it("counts the Matches of a Round, since the Rounds are added on the day", () => {
    expect(createSocialSummary(social("rounds"), "en")).toEqual({
      title: "6 matches a round",
      line: "One table. Add rounds for as long as you play.",
      estimate: null,
      runsPast: false,
    });
  });

  it("says how many Rounds fit before the finish, with a Game length", () => {
    expect(
      createSocialSummary(social("rounds", { matchMinutes: 30 }), "en"),
    ).toEqual({
      title: "6 matches a round",
      line: "One table. Add rounds for as long as you play.",
      estimate: "At 30 min a game, 7 rounds fit before your 7:00 PM finish.",
      runsPast: false,
    });
    expect(
      createSocialSummary(social("rounds", { matchMinutes: 45 }), "en")
        ?.estimate,
    ).toBe("At 45 min a game, 4 rounds fit before your 7:00 PM finish.");
  });

  it("never runs past: an open shape plays what fits", () => {
    expect(
      createSocialSummary(
        social("rounds", { matchMinutes: 120, venueCourtCount: 1 }),
        "en",
      ),
    ).toMatchObject({
      estimate:
        "At 120 min a game, not one round fits before your 7:00 PM finish.",
      runsPast: false,
    });
  });
});

describe("createSocialSummary, Knockout only", () => {
  it("counts every Match and Round of the tree", () => {
    expect(createSocialSummary(social("knockout_only"), "en")).toEqual({
      title: "11 matches in 4 rounds",
      line: "Lose once and you are done for the day.",
      estimate: null,
      runsPast: false,
    });
    expect(
      createSocialSummary(social("knockout_only", { teamCount: 8 }), "en")
        ?.title,
    ).toBe("7 matches in 3 rounds");
  });

  it("estimates one Game length a Knockout round, with a Game length", () => {
    expect(
      createSocialSummary(social("knockout_only", { matchMinutes: 30 }), "en"),
    ).toEqual({
      title: "11 matches in 4 rounds",
      line: "Lose once and you are done for the day.",
      estimate:
        "At 30 min a game, about 2 h of play. Done around 5:30 PM, before your 7:00 PM finish.",
      runsPast: false,
    });
  });
});

describe("createSocialSummary, Groups then knockout", () => {
  it("counts the group Matches, then the knockout ones", () => {
    expect(createSocialSummary(social("groups_then_knockout"), "en")).toEqual({
      title: "30 group matches, then 3 knockout",
      line: "The best in each group carry on.",
      estimate: null,
      runsPast: false,
    });
  });

  it("estimates the Pool Rounds and the Knockout rounds together", () => {
    expect(
      createSocialSummary(
        social("groups_then_knockout", { matchMinutes: 30 }),
        "en",
      ),
    ).toEqual({
      title: "30 group matches, then 3 knockout",
      line: "The best in each group carry on.",
      estimate:
        "At 30 min a game, about 3 h 30 of play. Done at your 7:00 PM finish.",
      runsPast: false,
    });
    expect(
      createSocialSummary(
        social("groups_then_knockout", { matchMinutes: 45 }),
        "en",
      ),
    ).toMatchObject({
      estimate:
        "At 45 min a game, about 5 h 15 of play. Done around 8:45 PM, 1 h 45 past your 7:00 PM finish.",
      runsPast: true,
    });
  });
});

describe("createSocialSummary, King of the court", () => {
  it("counts the Courts and runs until the finish", () => {
    expect(createSocialSummary(social("king_of_the_court"), "en")).toEqual({
      title: "6 courts, winners move up",
      line: "Runs until your 7:00 PM finish. Nothing is scored.",
      estimate: null,
      runsPast: false,
    });
  });

  it("has no estimate even when a Game length was left on the draft", () => {
    expect(
      createSocialSummary(
        social("king_of_the_court", { matchMinutes: 30 }),
        "en",
      ),
    ).toEqual({
      title: "6 courts, winners move up",
      line: "Runs until your 7:00 PM finish. Nothing is scored.",
      estimate: null,
      runsPast: false,
    });
  });

  it("is never capped by the Venue's Courts", () => {
    expect(
      createSocialSummary(
        social("king_of_the_court", { venueCourtCount: 2 }),
        "en",
      )?.title,
    ).toBe("6 courts, winners move up");
  });

  it("describes the format until step 2 gives a finish", () => {
    expect(
      createSocialSummary(social("king_of_the_court", { window: null }), "en")
        ?.line,
    ).toBe("Winners move up a court, losers move down");
  });
});

describe("createSocialSummary, Americano", () => {
  it("counts the Matches of a Round and the Rounds for everyone with everyone", () => {
    expect(createSocialSummary(social("americano"), "en")).toEqual({
      title: "6 matches a round",
      line: "A new partner every round. 23 rounds would be everyone with everyone.",
      estimate: null,
      runsPast: false,
    });
  });

  it("says how many Rounds fit before the finish, with a Game length", () => {
    expect(
      createSocialSummary(social("americano", { matchMinutes: 30 }), "en"),
    ).toEqual({
      title: "6 matches a round",
      line: "A new partner every round. 23 rounds would be everyone with everyone.",
      estimate: "At 30 min a game, 7 rounds fit before your 7:00 PM finish.",
      runsPast: false,
    });
  });

  it("never says more Rounds fit than everyone with everyone", () => {
    expect(
      createSocialSummary(
        social("americano", { teamCount: 4, matchMinutes: 10 }),
        "en",
      ),
    ).toMatchObject({
      title: "2 matches a round",
      line: "A new partner every round. 7 rounds would be everyone with everyone.",
      estimate: "At 10 min a game, 7 rounds fit before your 7:00 PM finish.",
    });
  });
});

describe("createSocialSummary in Arabic", () => {
  it("writes the card in Arabic", () => {
    expect(createSocialSummary(social("groups_only"), "ar")).toEqual({
      title: "30 مباراة في 5 جولات",
      line: "كل فريقين في المجموعة يلتقيان مرة. جدول لكل مجموعة.",
      estimate: null,
      runsPast: false,
    });
    expect(
      createSocialSummary(social("americano", { matchMinutes: 30 }), "ar")
        ?.estimate,
    ).toBe(
      `بمباراة مدتها ${isolate("30 د")}، تكفي 7 جولات قبل انتهائك عند ${isolate("7:00 م")}.`,
    );
  });
});

describe("createSocialEstimate", () => {
  it("estimates a fixed draw with a Game length and a window", () => {
    expect(
      createSocialEstimate(social("groups_only", { matchMinutes: 30 })),
    ).toEqual({
      playMinutes: 150,
      done: bahrainDate(2026, 10, 29, 18, 0, 0),
      overMinutes: -60,
    });
  });

  it("has none with no Game length or no window", () => {
    expect(createSocialEstimate(social("groups_only"))).toBeNull();
    expect(
      createSocialEstimate(
        social("groups_only", { matchMinutes: 30, window: null }),
      ),
    ).toBeNull();
  });

  it("has none for an open shape", () => {
    for (const shape of ["rounds", "king_of_the_court", "americano"] as const) {
      expect(
        createSocialEstimate(social(shape, { matchMinutes: 30 })),
      ).toBeNull();
    }
  });
});

describe("createSocialMatchCount", () => {
  it("counts every Match of a fixed draw", () => {
    expect(createSocialMatchCount(social("groups_only").plan)).toBe(30);
    expect(createSocialMatchCount(social("knockout_only").plan)).toBe(11);
    expect(createSocialMatchCount(social("groups_then_knockout").plan)).toBe(
      33,
    );
  });

  it("has no count for an open shape", () => {
    expect(createSocialMatchCount(social("rounds").plan)).toBeNull();
    expect(createSocialMatchCount(social("king_of_the_court").plan)).toBeNull();
    expect(createSocialMatchCount(social("americano").plan)).toBeNull();
  });
});

describe("createSocialHeaderUnit", () => {
  it('reads "teams, 6 courts" beside the Game team count', () => {
    expect(createSocialHeaderUnit(social("groups_only"), "en")).toBe(
      "teams, 6 courts",
    );
    expect(createSocialHeaderUnit(social("king_of_the_court"), "en")).toBe(
      "teams, 6 courts",
    );
  });

  it('reads "players, 6 courts" for an Americano', () => {
    expect(createSocialHeaderUnit(social("americano"), "en")).toBe(
      "players, 6 courts",
    );
  });

  it("follows the Court count the Venue caps, and no cap with none on record", () => {
    expect(
      createSocialHeaderUnit(social("groups_only", { teamCount: 18 }), "en"),
    ).toBe("teams, 8 courts");
    expect(
      createSocialHeaderUnit(
        social("groups_only", { teamCount: 18, venueCourtCount: 0 }),
        "en",
      ),
    ).toBe("teams, 9 courts");
    expect(
      createSocialHeaderUnit(
        social("groups_only", { teamCount: 4, venueCourtCount: 1 }),
        "en",
      ),
    ).toBe("teams, 1 court");
  });

  it("reads in Arabic", () => {
    expect(createSocialHeaderUnit(social("groups_only"), "ar")).toBe(
      "فريقًا، 6 ملاعب",
    );
  });
});

describe("createSocialReviewPlay", () => {
  it("counts the Matches of a fixed draw with no Game length", () => {
    expect(createSocialReviewPlay(social("groups_only"), "en")).toEqual({
      gameLength: "Not set",
      play: "30 matches",
    });
    expect(createSocialReviewPlay(social("knockout_only"), "en")).toEqual({
      gameLength: "Not set",
      play: "11 matches",
    });
    expect(
      createSocialReviewPlay(social("groups_then_knockout"), "en"),
    ).toEqual({ gameLength: "Not set", play: "33 matches" });
  });

  it("adds the play time and when it is done, with a Game length", () => {
    expect(
      createSocialReviewPlay(social("groups_only", { matchMinutes: 30 }), "en"),
    ).toEqual({
      gameLength: "30 min",
      play: "30 matches, about 2 h 30, done around 6:00 PM",
    });
    expect(
      createSocialReviewPlay(
        social("knockout_only", { matchMinutes: 45 }),
        "en",
      ),
    ).toEqual({
      gameLength: "45 min",
      play: "11 matches, about 3 h, done around 6:30 PM",
    });
  });

  it("says how many Matches a Round of an open shape has, not when it ends", () => {
    expect(createSocialReviewPlay(social("rounds"), "en")).toEqual({
      gameLength: "Not set",
      play: "6 matches a round",
    });
    expect(
      createSocialReviewPlay(social("americano", { matchMinutes: 20 }), "en"),
    ).toEqual({ gameLength: "20 min", play: "6 matches a round" });
  });

  it("has no Game length row for King of the court", () => {
    expect(
      createSocialReviewPlay(
        social("king_of_the_court", { matchMinutes: 30 }),
        "en",
      ),
    ).toEqual({ gameLength: null, play: "6 courts, winners move up" });
  });

  it("reads in Arabic", () => {
    expect(createSocialReviewPlay(social("groups_only"), "ar")).toEqual({
      gameLength: "غير محددة",
      play: "30 مباراة",
    });
  });
});
