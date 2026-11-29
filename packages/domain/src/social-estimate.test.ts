import { describe, expect, it } from "vitest";

import { bahrainDate } from "./bahrain-date.test-support";
import {
  americanoPlannedRounds,
  gameLengthLabel,
  socialDurationLabel,
  socialEstimate,
  socialEstimateLine,
  socialPlayedEstimateLine,
  socialPlayMinutes,
  socialRoundsFitLine,
  socialRoundsThatFit,
  windowMinutesBetween,
} from "./social-estimate";

const at = (hour: number, minute = 0) =>
  bahrainDate(2026, 10, 29, hour, minute, 0);

const START = at(15, 30);
const FINISH = at(19, 0);

/** The design's example: 12 teams in 2 groups of 6 play 5 Rounds of 6 Matches on 6 Courts. */
const GROUPS_OF_SIX = { roundMatches: [6, 6, 6, 6, 6], courtCount: 6 };

describe("socialPlayMinutes", () => {
  it("is one Game length a Round when every Match has a Court", () => {
    expect(socialPlayMinutes({ ...GROUPS_OF_SIX, matchMinutes: 30 })).toBe(150);
    expect(socialPlayMinutes({ ...GROUPS_OF_SIX, matchMinutes: 45 })).toBe(225);
  });

  it("turns the Courts over again for the Matches past the Court count", () => {
    expect(
      socialPlayMinutes({
        roundMatches: [6, 6, 6, 6, 6],
        courtCount: 4,
        matchMinutes: 30,
      }),
    ).toBe(300);
    expect(
      socialPlayMinutes({
        roundMatches: [9, 9],
        courtCount: 4,
        matchMinutes: 20,
      }),
    ).toBe(120);
  });

  it("counts the waves of each Round on its own", () => {
    expect(
      socialPlayMinutes({
        roundMatches: [8, 4, 2, 1],
        courtCount: 4,
        matchMinutes: 30,
      }),
    ).toBe(150);
    expect(
      socialPlayMinutes({
        roundMatches: [6, 6, 6, 2, 1],
        courtCount: 3,
        matchMinutes: 10,
      }),
    ).toBe(80);
  });

  it("is unknown with no Game length", () => {
    expect(socialPlayMinutes({ ...GROUPS_OF_SIX, matchMinutes: null })).toBe(
      null,
    );
    expect(
      socialPlayMinutes({ ...GROUPS_OF_SIX, matchMinutes: undefined }),
    ).toBe(null);
  });

  it("is unknown with no Court or no Match", () => {
    expect(
      socialPlayMinutes({
        roundMatches: [6, 6],
        courtCount: 0,
        matchMinutes: 30,
      }),
    ).toBe(null);
    expect(
      socialPlayMinutes({ roundMatches: [], courtCount: 6, matchMinutes: 30 }),
    ).toBe(null);
  });
});

describe("socialRoundsThatFit", () => {
  it("is the whole Rounds a window holds at the Game length", () => {
    expect(
      socialRoundsThatFit({
        windowMinutes: 210,
        matchesPerRound: 6,
        courtCount: 6,
        matchMinutes: 30,
      }),
    ).toBe(7);
    expect(
      socialRoundsThatFit({
        windowMinutes: 210,
        matchesPerRound: 6,
        courtCount: 6,
        matchMinutes: 45,
      }),
    ).toBe(4);
  });

  it("fits fewer Rounds when a Round needs the Courts twice", () => {
    expect(
      socialRoundsThatFit({
        windowMinutes: 210,
        matchesPerRound: 6,
        courtCount: 3,
        matchMinutes: 30,
      }),
    ).toBe(3);
  });

  it("fits none in a window shorter than one Round, or with no Court", () => {
    expect(
      socialRoundsThatFit({
        windowMinutes: 20,
        matchesPerRound: 6,
        courtCount: 6,
        matchMinutes: 30,
      }),
    ).toBe(0);
    expect(
      socialRoundsThatFit({
        windowMinutes: 210,
        matchesPerRound: 6,
        courtCount: 0,
        matchMinutes: 30,
      }),
    ).toBe(0);
  });
});

describe("windowMinutesBetween", () => {
  it("is the minutes from start to finish, never below zero", () => {
    expect(windowMinutesBetween(START, FINISH)).toBe(210);
    expect(windowMinutesBetween(FINISH, START)).toBe(0);
  });
});

describe("socialEstimate", () => {
  const window = { windowStart: START, windowEnd: FINISH };

  it("fits: 30 matches in 5 rounds at 30 min are done an hour before the finish", () => {
    expect(
      socialEstimate({ ...GROUPS_OF_SIX, matchMinutes: 30, ...window }),
    ).toEqual({ playMinutes: 150, done: at(18, 0), overMinutes: -60 });
  });

  it("ends exactly at the finish", () => {
    expect(
      socialEstimate({
        ...GROUPS_OF_SIX,
        matchMinutes: 30,
        windowStart: START,
        windowEnd: at(18, 0),
      }),
    ).toEqual({ playMinutes: 150, done: at(18, 0), overMinutes: 0 });
  });

  it("runs past: at 45 min the same draw ends 15 minutes after the finish", () => {
    expect(
      socialEstimate({ ...GROUPS_OF_SIX, matchMinutes: 45, ...window }),
    ).toEqual({ playMinutes: 225, done: at(19, 15), overMinutes: 15 });
  });

  it("has nothing to say with no Game length", () => {
    expect(
      socialEstimate({ ...GROUPS_OF_SIX, matchMinutes: null, ...window }),
    ).toBeNull();
  });
});

describe("socialEstimateLine", () => {
  const line = (
    matchMinutes: number,
    windowEnd: Date,
    locale: "en" | "ar" = "en",
  ) => {
    const estimate = socialEstimate({
      ...GROUPS_OF_SIX,
      matchMinutes,
      windowStart: START,
      windowEnd,
    });
    return estimate
      ? socialEstimateLine(estimate, { matchMinutes, windowEnd }, locale)
      : null;
  };

  it("says when the play is done before the finish", () => {
    expect(line(30, FINISH)).toBe(
      "At 30 min a game, about 2 h 30 of play. Done around 6:00 PM, before your 7:00 PM finish.",
    );
    expect(line(20, FINISH)).toBe(
      "At 20 min a game, about 1 h 40 of play. Done around 5:10 PM, before your 7:00 PM finish.",
    );
  });

  it("says when the play ends at the finish", () => {
    expect(line(30, at(18, 0))).toBe(
      "At 30 min a game, about 2 h 30 of play. Done at your 6:00 PM finish.",
    );
  });

  it("says how far past the finish the play runs", () => {
    expect(line(45, FINISH)).toBe(
      "At 45 min a game, about 3 h 45 of play. Done around 7:15 PM, 15 min past your 7:00 PM finish.",
    );
    expect(line(30, at(17, 30))).toBe(
      "At 30 min a game, about 2 h 30 of play. Done around 6:00 PM, 30 min past your 5:30 PM finish.",
    );
    expect(line(60, at(17, 30))).toBe(
      "At 60 min a game, about 5 h of play. Done around 8:30 PM, 3 h past your 5:30 PM finish.",
    );
  });

  it("reads in Arabic", () => {
    expect(line(30, FINISH, "ar")).toContain("ينتهي قرابة");
    expect(line(30, FINISH, "ar")).toContain("2 س 30 د");
    expect(line(30, FINISH, "ar")).toContain("6:00 م");
    expect(line(45, FINISH, "ar")).toContain("بعد انتهائك عند");
    expect(line(30, at(18, 0), "ar")).toContain("ينتهي مع انتهائك عند");
  });
});

describe("socialRoundsFitLine", () => {
  const americano = {
    matchesPerRound: 6,
    courtCount: 6,
    matchMinutes: 30,
    windowStart: START,
    windowEnd: FINISH,
  };

  it("says how many Rounds of an open shape fit before the finish", () => {
    expect(socialRoundsFitLine(americano, "en")).toBe(
      "At 30 min a game, 7 rounds fit before your 7:00 PM finish.",
    );
    expect(socialRoundsFitLine({ ...americano, matchMinutes: 45 }, "en")).toBe(
      "At 45 min a game, 4 rounds fit before your 7:00 PM finish.",
    );
  });

  it("never counts more Rounds than the shape can play", () => {
    expect(
      socialRoundsFitLine(
        { ...americano, matchMinutes: 10, roundMax: 7 },
        "en",
      ),
    ).toBe("At 10 min a game, 7 rounds fit before your 7:00 PM finish.");
    expect(socialRoundsFitLine({ ...americano, matchMinutes: 10 }, "en")).toBe(
      "At 10 min a game, 21 rounds fit before your 7:00 PM finish.",
    );
  });

  it("counts a Round that needs the Courts twice as two Game lengths", () => {
    expect(socialRoundsFitLine({ ...americano, courtCount: 3 }, "en")).toBe(
      "At 30 min a game, 3 rounds fit before your 7:00 PM finish.",
    );
  });

  it("says when one Round fits, and when none does", () => {
    expect(
      socialRoundsFitLine({ ...americano, windowEnd: at(16, 0) }, "en"),
    ).toBe("At 30 min a game, 1 round fits before your 4:00 PM finish.");
    expect(
      socialRoundsFitLine(
        { ...americano, matchMinutes: 45, windowEnd: at(16, 0) },
        "en",
      ),
    ).toBe("At 45 min a game, not one round fits before your 4:00 PM finish.");
  });

  it("reads in Arabic", () => {
    expect(socialRoundsFitLine(americano, "ar")).toContain("تكفي 7 جولات");
  });
});

describe("socialPlayedEstimateLine", () => {
  const played = {
    ...GROUPS_OF_SIX,
    matchMinutes: 30,
    windowStart: START,
    windowEnd: FINISH,
  };

  it("is the one estimate line on a Social's own screen", () => {
    expect(socialPlayedEstimateLine(played, "en")).toBe(
      "About 2 h 30 of play at 30 min a game, done around 6:00 PM.",
    );
  });

  it("reads a window that arrives as text", () => {
    expect(
      socialPlayedEstimateLine(
        {
          ...played,
          windowStart: START.toISOString(),
          windowEnd: FINISH.toISOString(),
        },
        "en",
      ),
    ).toBe("About 2 h 30 of play at 30 min a game, done around 6:00 PM.");
  });

  it("is nothing with no Game length, no window or no Rounds", () => {
    expect(
      socialPlayedEstimateLine({ ...played, matchMinutes: null }, "en"),
    ).toBeNull();
    expect(
      socialPlayedEstimateLine({ ...played, windowStart: null }, "en"),
    ).toBeNull();
    expect(
      socialPlayedEstimateLine({ ...played, windowEnd: undefined }, "en"),
    ).toBeNull();
    expect(
      socialPlayedEstimateLine({ ...played, roundMatches: [] }, "en"),
    ).toBeNull();
  });
});

describe("socialDurationLabel", () => {
  it("reads minutes under an hour, whole hours, and hours with minutes", () => {
    expect(socialDurationLabel(45, "en")).toBe("45 min");
    expect(socialDurationLabel(60, "en")).toBe("1 h");
    expect(socialDurationLabel(120, "en")).toBe("2 h");
    expect(socialDurationLabel(150, "en")).toBe("2 h 30");
    expect(socialDurationLabel(225, "en")).toBe("3 h 45");
    expect(socialDurationLabel(5, "en")).toBe("5 min");
  });

  it("reads in Arabic", () => {
    expect(socialDurationLabel(45, "ar")).toBe("45 د");
    expect(socialDurationLabel(120, "ar")).toBe("2 س");
    expect(socialDurationLabel(150, "ar")).toBe("2 س 30 د");
  });
});

describe("gameLengthLabel", () => {
  it('reads "Not set" with no Game length, and the minutes with one', () => {
    expect(gameLengthLabel(null, "en")).toBe("Not set");
    expect(gameLengthLabel(undefined, "en")).toBe("Not set");
    expect(gameLengthLabel(30, "en")).toBe("30 min");
    expect(gameLengthLabel(null, "ar")).toBe("غير محددة");
  });
});

describe("americanoPlannedRounds", () => {
  const americano = {
    roundCount: null,
    players: 24,
    courtCount: 6,
    matchMinutes: 20,
    windowStart: START,
    windowEnd: FINISH,
  };

  it("takes the Organizer's own count over the Rounds that fit", () => {
    expect(americanoPlannedRounds({ ...americano, roundCount: 5 })).toBe(5);
    expect(americanoPlannedRounds({ ...americano, roundCount: 12 })).toBe(12);
    expect(
      americanoPlannedRounds({
        ...americano,
        roundCount: 3,
        matchMinutes: null,
      }),
    ).toBe(3);
  });

  it("keeps a picked count to at most the players minus one", () => {
    expect(
      americanoPlannedRounds({ ...americano, players: 16, roundCount: 40 }),
    ).toBe(15);
  });

  it("takes the Rounds that fit the window when it has a Game length", () => {
    expect(americanoPlannedRounds(americano)).toBe(10);
    expect(americanoPlannedRounds({ ...americano, matchMinutes: 30 })).toBe(7);
    expect(americanoPlannedRounds({ ...americano, matchMinutes: 45 })).toBe(4);
    expect(americanoPlannedRounds({ ...americano, matchMinutes: 60 })).toBe(3);
  });

  it("fits fewer Rounds when the Venue has fewer Courts than the players need", () => {
    expect(americanoPlannedRounds({ ...americano, courtCount: 3 })).toBe(5);
  });

  it("plays at least one Round, however short the window", () => {
    expect(
      americanoPlannedRounds({
        ...americano,
        matchMinutes: 45,
        windowEnd: at(16, 0),
      }),
    ).toBe(1);
  });

  it("plays at most the players minus one Rounds, however long the window", () => {
    expect(
      americanoPlannedRounds({ ...americano, players: 8, courtCount: 2 }),
    ).toBe(7);
    expect(
      americanoPlannedRounds({
        ...americano,
        matchMinutes: 10,
        windowEnd: at(23, 30),
      }),
    ).toBe(23);
  });

  it("takes seven Rounds with no Game length", () => {
    expect(americanoPlannedRounds({ ...americano, matchMinutes: null })).toBe(
      7,
    );
    expect(
      americanoPlannedRounds({
        ...americano,
        players: 8,
        courtCount: 2,
        matchMinutes: undefined,
      }),
    ).toBe(7);
  });

  it("takes seven Rounds when the window is missing", () => {
    expect(americanoPlannedRounds({ ...americano, windowStart: null })).toBe(7);
    expect(americanoPlannedRounds({ ...americano, windowEnd: undefined })).toBe(
      7,
    );
  });

  it("reads a window that arrives as text", () => {
    expect(
      americanoPlannedRounds({
        ...americano,
        windowStart: START.toISOString(),
        windowEnd: FINISH.toISOString(),
      }),
    ).toBe(10);
  });
});
