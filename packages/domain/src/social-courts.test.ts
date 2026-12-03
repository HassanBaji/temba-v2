import { describe, expect, it } from "vitest";

import {
  compareCourtNumbers,
  namedCourtsNote,
  namedCourtsValue,
  resolveSocialCourtCount,
  reviewCourtsValue,
  roundCourtNumbers,
  roundWaves,
  socialCourtCount,
  socialCourtsCard,
  socialCourtsNeeded,
  socialMatchCourtLabel,
  socialTeamsWaiting,
  toggleNamedCourt,
  trimNamedCourts,
} from "./social-courts";

describe("socialCourtsNeeded", () => {
  it("is two Game teams a Court, rounded up", () => {
    expect(socialCourtsNeeded(12)).toBe(6);
    expect(socialCourtsNeeded(4)).toBe(2);
    expect(socialCourtsNeeded(13)).toBe(7);
    expect(socialCourtsNeeded(1)).toBe(1);
  });

  it("is none for a Social with no size", () => {
    expect(socialCourtsNeeded(null)).toBe(0);
    expect(socialCourtsNeeded(undefined)).toBe(0);
    expect(socialCourtsNeeded(0)).toBe(0);
    expect(socialCourtsNeeded(Number.NaN)).toBe(0);
  });
});

describe("socialCourtCount", () => {
  it("is what the size needs when the Venue has the Courts", () => {
    expect(
      socialCourtCount({
        tournamentShape: "groups_only",
        teamCount: 12,
        venueCourtCount: 8,
      }),
    ).toBe(6);
    expect(
      socialCourtCount({
        tournamentShape: "rounds",
        teamCount: 12,
        venueCourtCount: 6,
      }),
    ).toBe(6);
    expect(
      socialCourtCount({
        tournamentShape: "knockout_only",
        teamCount: 13,
        venueCourtCount: 8,
      }),
    ).toBe(7);
  });

  it("is capped by the Courts the Venue has on record", () => {
    expect(
      socialCourtCount({
        tournamentShape: "groups_only",
        teamCount: 18,
        venueCourtCount: 8,
      }),
    ).toBe(8);
    expect(
      socialCourtCount({
        tournamentShape: "groups_then_knockout",
        teamCount: 32,
        venueCourtCount: 1,
      }),
    ).toBe(1);
  });

  it("is not capped by a Venue with no Court on record", () => {
    expect(
      socialCourtCount({
        tournamentShape: "groups_only",
        teamCount: 12,
        venueCourtCount: 0,
      }),
    ).toBe(6);
    expect(
      socialCourtCount({
        tournamentShape: "groups_only",
        teamCount: 32,
        venueCourtCount: 0,
      }),
    ).toBe(16);
  });

  it("never caps King of the court: two Game teams start on every Court", () => {
    expect(
      socialCourtCount({
        tournamentShape: "king_of_the_court",
        teamCount: 12,
        venueCourtCount: 2,
      }),
    ).toBe(6);
    expect(
      socialCourtCount({
        tournamentShape: "king_of_the_court",
        teamCount: 8,
        venueCourtCount: 0,
      }),
    ).toBe(4);
  });

  it("seats four players a Court for an Americano, whose size is its pairs", () => {
    expect(
      socialCourtCount({
        tournamentShape: "americano",
        teamCount: 12,
        venueCourtCount: 8,
      }),
    ).toBe(6);
    expect(
      socialCourtCount({
        tournamentShape: "americano",
        teamCount: 12,
        venueCourtCount: 4,
      }),
    ).toBe(4);
  });

  it("is none without a size, whatever the shape", () => {
    expect(
      socialCourtCount({
        tournamentShape: null,
        teamCount: null,
        venueCourtCount: 8,
      }),
    ).toBe(0);
  });
});

describe("resolveSocialCourtCount", () => {
  it("reads the stored count, whatever the Social recorded", () => {
    expect(
      resolveSocialCourtCount({
        courtCount: 6,
        teamsAllowed: 12,
        recordedCourtCount: 3,
      }),
    ).toBe(6);
    expect(
      resolveSocialCourtCount({
        courtCount: 8,
        teamsAllowed: 18,
        recordedCourtCount: 0,
      }),
    ).toBe(8);
  });

  it("reads the Courts an older Social recorded", () => {
    expect(
      resolveSocialCourtCount({
        courtCount: null,
        teamsAllowed: 12,
        recordedCourtCount: 2,
      }),
    ).toBe(2);
    expect(
      resolveSocialCourtCount({
        courtCount: undefined,
        teamsAllowed: 12,
        recordedCourtCount: 9,
      }),
    ).toBe(9);
  });

  it("reads what an older Social's size needs when it recorded no Court", () => {
    expect(
      resolveSocialCourtCount({
        courtCount: null,
        teamsAllowed: 12,
        recordedCourtCount: 0,
      }),
    ).toBe(6);
    expect(
      resolveSocialCourtCount({
        courtCount: null,
        teamsAllowed: null,
        recordedCourtCount: 0,
      }),
    ).toBe(0);
  });
});

describe("socialTeamsWaiting", () => {
  it("is the Game teams past two a Court", () => {
    expect(socialTeamsWaiting(18, 8)).toBe(2);
    expect(socialTeamsWaiting(12, 4)).toBe(4);
    expect(socialTeamsWaiting(13, 6)).toBe(1);
  });

  it("is nobody when every Game team has a Court", () => {
    expect(socialTeamsWaiting(12, 6)).toBe(0);
    expect(socialTeamsWaiting(8, 6)).toBe(0);
  });
});

describe("roundCourtNumbers", () => {
  it("gives position i of a Round Court i + 1", () => {
    expect(roundCourtNumbers(6, 6)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(roundCourtNumbers(2, 6)).toEqual([1, 2]);
  });

  it("gives no Court to a position past the Court count: that Match waits", () => {
    expect(roundCourtNumbers(9, 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, null]);
    expect(roundCourtNumbers(3, 1)).toEqual([1, null, null]);
    expect(roundCourtNumbers(2, 0)).toEqual([null, null]);
  });

  it("is empty for a Round with no Match", () => {
    expect(roundCourtNumbers(0, 6)).toEqual([]);
    expect(roundCourtNumbers(-1, 6)).toEqual([]);
  });
});

describe("roundWaves", () => {
  it("turns the Courts over once for every Court count of Matches, rounded up", () => {
    expect(roundWaves(6, 6)).toBe(1);
    expect(roundWaves(7, 6)).toBe(2);
    expect(roundWaves(9, 4)).toBe(3);
    expect(roundWaves(1, 6)).toBe(1);
  });

  it("is none with no Match or no Court", () => {
    expect(roundWaves(0, 6)).toBe(0);
    expect(roundWaves(6, 0)).toBe(0);
  });
});

describe("compareCourtNumbers", () => {
  it("orders a Round by Court number, then the Matches waiting for a Court", () => {
    expect([null, 3, 1, undefined, 2].sort(compareCourtNumbers)).toEqual([
      1,
      2,
      3,
      null,
      undefined,
    ]);
  });
});

describe("toggleNamedCourt", () => {
  it("names a Court and takes a named one back off", () => {
    expect(toggleNamedCourt(["a"], "b", 6)).toEqual(["a", "b"]);
    expect(toggleNamedCourt(["a", "b"], "a", 6)).toEqual(["b"]);
    expect(toggleNamedCourt([], "a", 1)).toEqual(["a"]);
  });

  it("never names more Courts than the Court count", () => {
    expect(toggleNamedCourt(["a", "b"], "c", 2)).toEqual(["a", "b"]);
    expect(toggleNamedCourt([], "a", 0)).toEqual([]);
  });

  it("still takes a Court off when the count is reached", () => {
    expect(toggleNamedCourt(["a", "b"], "b", 2)).toEqual(["a"]);
  });

  it("leaves the list it was given alone", () => {
    const named = ["a", "b"];
    expect(toggleNamedCourt(named, "c", 2)).not.toBe(named);
    toggleNamedCourt(named, "c", 6);
    expect(named).toEqual(["a", "b"]);
  });
});

describe("trimNamedCourts", () => {
  it("drops the Courts named past the Court count, first picked first kept", () => {
    expect(trimNamedCourts(["c", "a", "b"], 2)).toEqual(["c", "a"]);
    expect(trimNamedCourts(["a", "b"], 0)).toEqual([]);
    expect(trimNamedCourts(["a", "b"], -1)).toEqual([]);
  });

  it("keeps every named Court the count still holds", () => {
    expect(trimNamedCourts(["a", "b"], 2)).toEqual(["a", "b"]);
    expect(trimNamedCourts(["a"], 6)).toEqual(["a"]);
  });
});

describe("socialMatchCourtLabel", () => {
  const noneNamed = { namedCourtCount: 0, numbersCourts: true };
  const someNamed = { namedCourtCount: 3, numbersCourts: true };
  const older = { namedCourtCount: 0, numbersCourts: false };

  it("reads the named Court's name", () => {
    expect(
      socialMatchCourtLabel(
        { courtName: "Centre court", courtNumber: 1 },
        someNamed,
        "en",
      ),
    ).toBe("Centre court");
    expect(
      socialMatchCourtLabel(
        { courtName: "Court 2", courtNumber: null },
        older,
        "en",
      ),
    ).toBe("Court 2");
  });

  it('reads "Court 3" by number when the Social names no Court', () => {
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: 3 },
        noneNamed,
        "en",
      ),
    ).toBe("Court 3");
  });

  it('reads "Court set on the day" when the Social names some Courts but not this one', () => {
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: 5 },
        someNamed,
        "en",
      ),
    ).toBe("Court set on the day");
  });

  it('reads "Next free court" for a Match with no Court number', () => {
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: null },
        noneNamed,
        "en",
      ),
    ).toBe("Next free court");
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: null },
        someNamed,
        "en",
      ),
    ).toBe("Next free court");
  });

  it("reads nothing on a Social from before Court numbers", () => {
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: null },
        older,
        "en",
      ),
    ).toBeNull();
  });

  it("reads in Arabic", () => {
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: 3 },
        noneNamed,
        "ar",
      ),
    ).toBe("ملعب 3");
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: 5 },
        someNamed,
        "ar",
      ),
    ).toBe("يُحدَّد الملعب يوم اللعب");
    expect(
      socialMatchCourtLabel(
        { courtName: null, courtNumber: null },
        noneNamed,
        "ar",
      ),
    ).toBe("أول ملعب يفرغ");
  });
});

describe("socialCourtsCard", () => {
  it("3a: works the Courts out at a Venue with none on record, and offers no naming", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "groups_only", teamCount: 12, venueCourtCount: 0 },
        "en",
      ),
    ).toEqual({
      title: "6 courts",
      from: "from 12 teams",
      note: "Two teams a court. Nobody waits. The venue has none on record, so they are settled there.",
      courtCount: 6,
      waiting: 0,
      canName: false,
    });
  });

  it("3b: uses every Court of a Venue with too few, and says who waits", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "groups_only", teamCount: 18, venueCourtCount: 8 },
        "en",
      ),
    ).toEqual({
      title: "8 courts",
      from: "from 18 teams",
      note: "All 8 the venue has. 2 teams wait each round.",
      courtCount: 8,
      waiting: 2,
      canName: true,
    });
  });

  it("3d: offers naming up to the count at a Venue with Courts on record", () => {
    const card = socialCourtsCard(
      { tournamentShape: "groups_only", teamCount: 12, venueCourtCount: 8 },
      "en",
    );
    expect(card).toEqual({
      title: "6 courts",
      from: "from 12 teams",
      note: "Two teams a court. Nobody waits.",
      courtCount: 6,
      waiting: 0,
      canName: true,
    });
    expect(namedCourtsValue(3, card.courtCount, "en")).toBe("3 of 6");
    expect(namedCourtsNote(3, card.courtCount, "en")).toBe(
      "3 of 6 named. The rest are settled at the venue.",
    );
  });

  it("counts an Americano in players, four a Court", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "americano", teamCount: 12, venueCourtCount: 8 },
        "en",
      ),
    ).toEqual({
      title: "6 courts",
      from: "from 24 players",
      note: "Four players a court. Nobody waits.",
      courtCount: 6,
      waiting: 0,
      canName: true,
    });
  });

  it("says how many players of an Americano wait at a small Venue", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "americano", teamCount: 12, venueCourtCount: 4 },
        "en",
      ),
    ).toMatchObject({
      title: "4 courts",
      from: "from 24 players",
      note: "All 4 the venue has. 8 players wait each round.",
      courtCount: 4,
      waiting: 8,
    });
  });

  it("makes nobody wait when the Venue has exactly the Courts needed", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "rounds", teamCount: 16, venueCourtCount: 8 },
        "en",
      ),
    ).toMatchObject({
      title: "8 courts",
      note: "Two teams a court. Nobody waits.",
      waiting: 0,
    });
  });

  it("never makes a King of the court team wait at a small Venue", () => {
    expect(
      socialCourtsCard(
        {
          tournamentShape: "king_of_the_court",
          teamCount: 12,
          venueCourtCount: 4,
        },
        "en",
      ),
    ).toMatchObject({
      title: "6 courts",
      from: "from 12 teams",
      note: "Two teams a court. Nobody waits.",
      courtCount: 6,
      waiting: 0,
      canName: true,
    });
  });

  it("names the one Court of a one-court Venue", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "groups_only", teamCount: 4, venueCourtCount: 1 },
        "en",
      ),
    ).toMatchObject({
      title: "1 court",
      from: "from 4 teams",
      note: "The one court the venue has. 2 teams wait each round.",
      waiting: 2,
    });
  });

  it("reads in Arabic", () => {
    expect(
      socialCourtsCard(
        { tournamentShape: "groups_only", teamCount: 18, venueCourtCount: 8 },
        "ar",
      ),
    ).toMatchObject({
      title: "8 ملاعب",
      from: "من 18 فريقًا",
      note: "كل ملاعب النادي الـ8. فريقان ينتظران في كل جولة.",
    });
    expect(
      socialCourtsCard(
        { tournamentShape: "americano", teamCount: 12, venueCourtCount: 0 },
        "ar",
      ).note,
    ).toBe(
      "أربعة لاعبين في كل ملعب. لا أحد ينتظر. لا ملاعب مسجّلة لهذا النادي، فتُحدَّد هناك.",
    );
  });
});

describe("namedCourtsNote", () => {
  it("says how many Courts may be named while none is", () => {
    expect(namedCourtsNote(0, 6, "en")).toBe(
      "Pick up to 6, or leave them to be settled at the venue.",
    );
    expect(namedCourtsNote(0, 1, "en")).toBe(
      "Pick the court, or leave it to be settled at the venue.",
    );
  });

  it("says how many are named and that the rest are settled at the Venue", () => {
    expect(namedCourtsNote(3, 6, "en")).toBe(
      "3 of 6 named. The rest are settled at the venue.",
    );
    expect(namedCourtsNote(1, 6, "en")).toBe(
      "1 of 6 named. The rest are settled at the venue.",
    );
  });

  it("says every Court is named at the count", () => {
    expect(namedCourtsNote(6, 6, "en")).toBe("Every court is named.");
    expect(namedCourtsNote(1, 1, "en")).toBe("Every court is named.");
  });

  it("reads in Arabic", () => {
    expect(namedCourtsNote(3, 6, "ar")).toBe(
      "سُمّي 3 من 6. الباقي يُحدَّد في النادي.",
    );
  });
});

describe("namedCourtsValue", () => {
  it('reads "Optional" until a Court is named, then how many of the count', () => {
    expect(namedCourtsValue(0, 6, "en")).toBe("Optional");
    expect(namedCourtsValue(3, 6, "en")).toBe("3 of 6");
    expect(namedCourtsValue(6, 6, "en")).toBe("6 of 6");
    expect(namedCourtsValue(0, 6, "ar")).toBe("اختياري");
  });
});

describe("reviewCourtsValue", () => {
  it('reads "6, worked out" with no Court named and "6, 3 named" with some', () => {
    expect(reviewCourtsValue(6, 0, "en")).toBe("6, worked out");
    expect(reviewCourtsValue(6, 3, "en")).toBe("6, 3 named");
    expect(reviewCourtsValue(8, 8, "en")).toBe("8, 8 named");
  });

  it("reads in Arabic", () => {
    expect(reviewCourtsValue(6, 0, "ar")).toBe("6، محسوبة تلقائيًا");
    expect(reviewCourtsValue(6, 3, "ar")).toBe("6، منها 3 مسمّاة");
  });
});
