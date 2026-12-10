import assert from "node:assert/strict";
import { describe, it } from "vitest";

import type { MyGroupTierData } from "./ratings-screen";
import {
  activeSport,
  inSport,
  leadGroupTier,
  notificationSport,
  sportContextSports,
  sportOnOpen,
  sportSheetRows,
  switchedToSportMessage,
} from "./sport-context";

function tier(overrides: Partial<MyGroupTierData>): MyGroupTierData {
  return {
    groupId: "g1",
    name: "Karbabad Friday Football",
    memberCount: 22,
    band: "hamour",
    place: 3,
    points: 1318,
    provisional: false,
    gamesOfFive: 5,
    ...overrides,
  };
}

const padelLevel = {
  face: "level" as const,
  levelValue: 3.1,
  rating: {
    levelBand: "C2" as const,
    provisional: false,
    ratedMatchesRemaining: 0,
  },
};

const footballLevel = {
  face: "ovr" as const,
  levelValue: 4,
  rating: {
    levelBand: "C1" as const,
    provisional: false,
    ratedMatchesRemaining: 0,
  },
};

describe("a User's sports", () => {
  it("lists football first", () => {
    assert.deepEqual(
      sportContextSports({ played: ["padel", "football"], groupSports: [] }),
      ["football", "padel"],
    );
  });

  it("is one sport for a one-sport player", () => {
    assert.deepEqual(
      sportContextSports({ played: ["football"], groupSports: ["football"] }),
      ["football"],
    );
    assert.deepEqual(
      sportContextSports({ played: ["padel"], groupSports: [] }),
      ["padel"],
    );
  });

  it("gains a sport the day the player joins a Group of it", () => {
    assert.deepEqual(
      sportContextSports({
        played: ["football"],
        groupSports: ["football", "padel"],
      }),
      ["football", "padel"],
    );
  });

  it("is both sports with nothing to go on", () => {
    assert.deepEqual(sportContextSports({ played: null, groupSports: [] }), [
      "football",
      "padel",
    ]);
    assert.deepEqual(sportContextSports({ played: [], groupSports: [null] }), [
      "football",
      "padel",
    ]);
  });

  it("keeps the sport the device is in, so the player can switch back", () => {
    assert.deepEqual(
      sportContextSports({
        played: ["football"],
        groupSports: [],
        stored: "padel",
      }),
      ["football", "padel"],
    );
  });
});

describe("the active sport", () => {
  it("starts in football for a player in both", () => {
    assert.equal(activeSport(null, ["football", "padel"]), "football");
  });

  it("is the stored sport while it is one of the player's", () => {
    assert.equal(activeSport("padel", ["football", "padel"]), "padel");
    assert.equal(activeSport("padel", ["football"]), "football");
    assert.equal(activeSport("tennis", ["padel"]), "padel");
  });

  it("is football before anything is known", () => {
    assert.equal(activeSport(null, []), "football");
  });
});

describe("opening something of the other sport", () => {
  it("moves the App to that sport", () => {
    assert.equal(sportOnOpen("padel", "football"), "football");
    assert.equal(sportOnOpen("football", "padel"), "padel");
  });

  it("changes nothing in the same sport or with no sport", () => {
    assert.equal(sportOnOpen("football", "football"), null);
    assert.equal(sportOnOpen("football", null), null);
    assert.equal(sportOnOpen("football", "tennis"), null);
  });

  it("says so once", () => {
    assert.equal(
      switchedToSportMessage("football", "en"),
      "Switched to Football",
    );
    assert.equal(switchedToSportMessage("padel", "en"), "Switched to Padel");
  });
});

describe("a list in the active sport", () => {
  it("keeps the active sport's rows and reads no sport as padel", () => {
    const rows = [
      { id: "a", sport: "football" },
      { id: "b", sport: "padel" },
      { id: "c", sport: null },
    ];
    assert.deepEqual(
      inSport(rows, "football").map((row) => row.id),
      ["a"],
    );
    assert.deepEqual(
      inSport(rows, "padel").map((row) => row.id),
      ["b", "c"],
    );
  });
});

describe("the lead tier Group", () => {
  it("is the first Group out of Provisional", () => {
    const lead = leadGroupTier([
      tier({ groupId: "p", provisional: true, band: null, place: null }),
      tier({ groupId: "k" }),
    ]);
    assert.equal(lead?.groupId, "k");
  });

  it("is none while every Group is Provisional", () => {
    assert.equal(leadGroupTier([tier({ provisional: true })]), null);
    assert.equal(leadGroupTier([]), null);
    assert.equal(leadGroupTier(undefined), null);
  });
});

describe("the Your sports sheet", () => {
  const input = {
    sports: ["football", "padel"] as const,
    active: "football" as const,
    groupSports: ["football", "football", "football", "padel", "padel"],
    levels: { padel: padelLevel, football: footballLevel },
    groupTiers: [tier({})],
  };

  it("lists football first with its Group count and Tier points", () => {
    const [football, padel] = sportSheetRows(input, "en");
    assert.equal(football?.name, "Football");
    assert.equal(football?.groups, "3 groups");
    assert.deepEqual(football?.headline, {
      value: "1,318",
      caption: "group tier",
    });
    assert.equal(football?.active, true);
    assert.equal(padel?.name, "Padel");
    assert.equal(padel?.groups, "2 groups");
    assert.deepEqual(padel?.headline, { value: "C", caption: "level 3.1" });
    assert.equal(padel?.active, false);
  });

  it("falls back to the OVR for a football player with no tier Group", () => {
    const [football] = sportSheetRows({ ...input, groupTiers: [] }, "en");
    assert.equal(football?.headline?.caption, "OVR");
    assert.match(football?.headline?.value ?? "", /^\d{2}$/);
  });

  it("shows no headline before the first Rating", () => {
    const rows = sportSheetRows(
      { ...input, levels: {}, groupTiers: [], groupSports: [] },
      "en",
    );
    assert.equal(rows[0]?.headline, null);
    assert.equal(rows[1]?.headline, null);
    assert.equal(rows[0]?.groups, "No groups yet");
  });

  it("reads each row out whole", () => {
    const [football, padel] = sportSheetRows(input, "en");
    assert.equal(
      football?.spoken,
      "Football, 3 groups, 1,318 group tier, Active",
    );
    assert.equal(padel?.spoken, "Padel, 2 groups, C level 3.1");
  });
});

describe("a Notification's sport", () => {
  it("is the Game's, then the Level's, then the Group's or the Team's", () => {
    assert.equal(
      notificationSport({
        game: { sport: "football" },
        group: { sport: "padel" },
      }),
      "football",
    );
    assert.equal(notificationSport({ levelSet: { sport: "padel" } }), "padel");
    assert.equal(
      notificationSport({ group: { sport: "football" } }),
      "football",
    );
    assert.equal(notificationSport({ team: { sport: "padel" } }), "padel");
  });

  it("is none on an account row", () => {
    assert.equal(notificationSport({}), null);
    assert.equal(notificationSport({ game: null, group: null }), null);
    assert.equal(notificationSport({ group: { sport: null } }), null);
  });
});
