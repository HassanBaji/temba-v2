import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  arrowDelta,
  compactDelta,
  curvePoints,
  footballTabView,
  headerLine,
  heroView,
  lastTenRecord,
  lastTenSlots,
  partnerRows,
  recentRows,
  profileSportControl,
  signedDelta,
  tilesView,
  type FootballProfile,
  type MyProfile,
} from "./profile-model";

const NOW = new Date("2026-11-04T12:00:00Z");

function profile(overrides: Partial<MyProfile> = {}): MyProfile {
  return {
    sport: "padel",
    group: null,
    level: {
      level: "3.2",
      rating: 3.21,
      levelBand: "C2",
      provisional: false,
      ratedMatchesRemaining: 0,
      progressPercent: 42,
      nextBand: "C1",
      distanceToNext: 0.29,
      winsToNext: 3,
      weekDelta: 0.12,
      history: [
        { level: 2.62, at: null },
        { level: 2.9, at: new Date("2026-03-10T10:00:00Z") },
        { level: 3.21, at: new Date("2026-11-02T10:00:00Z") },
      ],
      lastOverrideAt: null,
      ceilingBand: "B3",
      atCeiling: false,
    },
    ratedMatchCount: 24,
    stats: {
      played: 24,
      won: 14,
      lost: 10,
      drawn: 0,
      winRatePercent: 58,
      run: { outcome: "won", count: 3 },
      sets: { won: 31, lost: 22 },
      longestStreak: { count: 5, reachedAt: new Date("2026-08-14T10:00:00Z") },
    },
    lastTen: [],
    football: null,
    partners: [],
    recent: [],
    hideRoasts: false,
    ...overrides,
  };
}

describe("deltas", () => {
  it("signs with a typographic minus and drops the sign at zero", () => {
    assert.equal(signedDelta(0.12), "+0.12");
    assert.equal(signedDelta(-0.26), "−0.26");
    assert.equal(signedDelta(0.001), "0.00");
    assert.equal(compactDelta(0.04), "+.04");
    assert.equal(arrowDelta(-0.12), "▼ 0.12");
  });
});

describe("headerLine", () => {
  it("puts the home area before the member line", () => {
    assert.equal(
      headerLine(
        { homeArea: "Seef", createdAt: new Date("2026-03-02T10:00:00Z") },
        "en",
      ),
      "Seef · Member since Mar 2026",
    );
  });

  it("reads the member line alone without an area", () => {
    assert.equal(
      headerLine({ homeArea: null, createdAt: NOW }, "en"),
      "Member since Nov 2026",
    );
  });
});

describe("profileSportControl", () => {
  it("is a segment with football first for a player set up in both", () => {
    assert.deepEqual(
      profileSportControl({
        setUp: ["padel", "football"],
        active: "padel",
        choice: null,
      }),
      {
        sports: ["football", "padel"],
        addable: [],
        sport: "padel",
        segmented: true,
      },
    );
  });

  it("has no segment with one sport and offers the other", () => {
    assert.deepEqual(
      profileSportControl({ setUp: ["padel"], active: "padel", choice: null }),
      {
        sports: ["padel"],
        addable: ["football"],
        sport: "padel",
        segmented: false,
      },
    );
  });

  it("shows the sport set up when the App is in one that is not", () => {
    const control = profileSportControl({
      setUp: ["football"],
      active: "padel",
      choice: null,
    });
    assert.equal(control.sport, "football");
    assert.equal(control.segmented, false);
  });

  it("keeps a pick on the segment while the App stays in its sport", () => {
    const both = ["padel", "football"] as const;
    assert.equal(
      profileSportControl({
        setUp: both,
        active: "football",
        choice: { sport: "padel", under: "football" },
      }).sport,
      "padel",
    );
  });

  it("opens on the App's sport again once the App changes sport", () => {
    const both = ["padel", "football"] as const;
    assert.equal(
      profileSportControl({
        setUp: both,
        active: "padel",
        choice: { sport: "football", under: "football" },
      }).sport,
      "padel",
    );
    assert.equal(
      profileSportControl({
        setUp: both,
        active: "football",
        choice: { sport: "padel", under: "padel" },
      }).sport,
      "football",
    );
  });

  it("has no sport and offers both, football first, before any is set up", () => {
    assert.deepEqual(
      profileSportControl({ setUp: [], active: "football", choice: null }),
      {
        sports: [],
        addable: ["football", "padel"],
        sport: null,
        segmented: false,
      },
    );
  });
});

describe("heroView", () => {
  it("reads a confirmed General Level", () => {
    const view = heroView(profile(), "en");
    assert.equal(view.kind, "rated");
    if (view.kind !== "rated") return;
    assert.equal(view.band, "C");
    assert.equal(view.rating, "3.21");
    assert.equal(view.status, "Confirmed · 24 rated");
    assert.equal(view.ring.label, "42% through");
    assert.equal(view.movement, "▲ 0.12 this week");
    assert.match(view.outlook, /^0\.29 to C\+\. 3 more wins/);
    assert.equal(view.curve.span, "Mar to Nov");
    assert.deepEqual(
      view.stats.map((stat) => stat.value),
      ["58%", "24", "W3"],
    );
  });

  it("names the ceiling to a confirmed B-, never the way to B", () => {
    const base = profile();
    const bMinus = (rating: number, atCeiling: boolean) =>
      heroView(
        profile({
          level: {
            ...base.level!,
            rating,
            levelBand: "B3",
            nextBand: "B2",
            atCeiling,
          },
        }),
        "en",
      );
    const under = bMinus(4.5, false);
    if (under.kind !== "rated") throw new Error("Expected a rated Level");
    assert.deepEqual(under.ring, {
      percent: 50,
      label: "50% to the top",
      provisional: false,
    });
    assert.equal(under.outlook, "B comes with official tournaments.");

    const at = bMinus(4.8, true);
    if (at.kind !== "rated") throw new Error("Expected a rated Level");
    assert.equal(at.ring.percent, 100);
    assert.equal(at.ring.label, "Top of B-");
  });

  it("claims no top for a B kept above the default ceiling", () => {
    const base = profile();
    const view = heroView(
      profile({
        level: {
          ...base.level!,
          rating: 5.2,
          levelBand: "B2",
          atCeiling: true,
        },
      }),
      "en",
    );
    if (view.kind !== "rated") throw new Error("Expected a rated Level");
    assert.equal(view.ring.percent, 100);
    assert.equal(view.ring.label, "B");
    assert.equal(view.outlook, "B+ comes with official tournaments.");
  });

  it("names the ceiling in Arabic", () => {
    const base = profile();
    const view = heroView(
      profile({
        level: { ...base.level!, rating: 4.5, levelBand: "B3" },
      }),
      "ar",
    );
    if (view.kind !== "rated") throw new Error("Expected a rated Level");
    assert.equal(view.ring.label, "50% نحو أعلى الفئة");
    assert.equal(view.outlook, "الفئة \u2068B\u2069 تأتي مع البطولات الرسمية.");
  });

  it("reads a padel Level below 1.0 as 1.00", () => {
    const base = profile();
    const view = heroView(
      profile({ level: { ...base.level!, rating: 0.35, levelBand: "D3" } }),
      "en",
    );
    if (view.kind !== "rated") throw new Error("Expected a rated Level");
    assert.equal(view.rating, "1.00");
    assert.equal(view.band, "D");
  });

  it("counts the confirming Matches out of five while Provisional", () => {
    const base = profile();
    const view = heroView(
      profile({
        ratedMatchCount: 3,
        level: { ...base.level!, provisional: true, ratedMatchesRemaining: 3 },
        stats: { ...base.stats, winRatePercent: null, played: 3 },
      }),
      "en",
    );
    if (view.kind !== "rated") throw new Error("expected rated");
    assert.equal(view.ring.label, "2 of 5 to confirm");
    assert.equal(view.ring.percent, 40);
    assert.match(
      view.outlook,
      /after 3 more rated matches in a verified group/,
    );
    assert.equal(view.stats[0]?.label, "win rate after 5");
  });

  it("has no ring without a Level", () => {
    const view = heroView(profile({ level: null }), "en");
    assert.equal(view.kind, "none");
  });
});

describe("lastTenSlots", () => {
  it("fills from the left, oldest first, and pads the right with not played", () => {
    const slots = lastTenSlots(
      [
        { matchId: "m2", outcome: "won", delta: 0.04 },
        { matchId: "m1", outcome: "lost", delta: -0.03 },
      ],
      "en",
    );
    assert.equal(slots.length, 10);
    assert.equal(slots[0]?.variant, "lost");
    assert.equal(slots[0]?.delta, "−.03");
    assert.equal(slots[1]?.variant, "won");
    assert.equal(slots[2]?.variant, "not-played");
    assert.equal(slots[9]?.variant, "not-played");
  });

  it("counts the record with draws only when there are some", () => {
    assert.equal(
      lastTenRecord([{ outcome: "won" }, { outcome: "lost" }], "en"),
      "1 won, 1 lost",
    );
    assert.equal(
      lastTenRecord([{ outcome: "won" }, { outcome: "draw" }], "en"),
      "1 won, 0 lost, 1 drawn",
    );
  });
});

describe("tilesView", () => {
  it("shows sets with their share and the longest streak's month", () => {
    const tiles = tilesView(profile().stats, "en");
    assert.equal(tiles.sets.value, "31–22");
    assert.equal(tiles.sets.sub, "58% of sets won");
    assert.equal(tiles.streak.value, "5 wins");
    assert.equal(tiles.streak.sub, "August 2026");
  });
});

describe("partnerRows and recentRows", () => {
  it("reads a padel record and a football one with draws", () => {
    const partner = {
      userId: "u1",
      name: "Mohammed K",
      image: null,
      won: 6,
      lost: 3,
      played: 9,
    };
    assert.equal(partnerRows([partner], "padel", "en")[0]?.record, "6–3");
    assert.equal(partnerRows([partner], "padel", "en")[0]?.percent, 67);
    assert.equal(
      partnerRows([{ ...partner, played: 10 }], "football", "en")[0]?.record,
      "6–1–3",
    );
  });

  it("writes partners, opponents and sets from the owner's side", () => {
    const [row] = recentRows(
      [
        {
          matchId: "m1",
          gameId: "g1",
          playedAt: new Date("2026-11-03T16:00:00Z"),
          outcome: "won",
          partners: ["Mohammed K"],
          opponents: ["Ali R", "Omar S"],
          sets: [
            { us: 6, them: 4 },
            { us: 6, them: 3 },
          ],
          delta: 0.04,
          groupName: "Tuesday Crew",
          format: "doubles",
          canOpenGame: true,
        },
      ] as MyProfile["recent"],
      "en",
    );
    assert.equal(row?.title, "with Mohammed K vs Ali R & Omar S");
    assert.equal(row?.sub, "Tue 3 Nov, Tuesday Crew");
    assert.equal(row?.score, "6–4  6–3");
    assert.equal(row?.delta, "+0.04");
  });
});

describe("curvePoints", () => {
  it("runs right to left when mirrored for RTL", () => {
    const points = curvePoints([1, 2], 100, 50, { mirrored: true });
    assert.equal(points[0]?.x, 100);
    assert.equal(points[1]?.x, 0);
  });
});

describe("football", () => {
  it("builds the tab from the football profile", () => {
    const football = {
      player: { id: "u1", name: "Hassan Haji", image: null, isViewer: true },
      historyHidden: false,
      sports: ["football"],
      venue: null,
      rating: {
        level: "3.9",
        levelBand: "C1",
        provisional: true,
        ratedMatchCount: 0,
        ratedMatchesRemaining: 5,
        levelValue: 3.85,
      },
      role: { role: "outfield", position: null },
      overall: { played: 11, won: 6, lost: 3, drawn: 2, goals: 7 },
      streaks: { current: 3, best: 3, bestReachedAt: null },
      lastMatches: [
        { matchId: "m2", outcome: "won", goals: 2 },
        { matchId: "m1", outcome: "draw", goals: 0 },
      ],
    } as unknown as FootballProfile;
    const view = footballTabView(football, "en");
    assert.equal(view.level?.placement, "Competitive");
    assert.equal(view.level?.status, "Self-placed");
    assert.equal(view.level?.ovr, "72");
    assert.equal(view.level?.spoken, "OVR 72. Competitive");
    assert.equal(view.level != null && "band" in view.level, false);
    assert.equal(view.level != null && "progress" in view.level, false);
    assert.equal(view.goals.total, "2 goals");
    assert.equal(view.goals.bars.length, 10);
    assert.equal(view.goals.bars[0]?.goals, 0);
    assert.equal(view.goals.bars[1]?.goals, 2);
    assert.equal(view.goals.bars[2]?.goals, null);
    assert.equal(view.stats[2]?.value, "0.64");
    assert.equal(view.lastTenRecord, "1 won, 0 lost, 1 drawn");
    assert.equal(view.allTime.bestRun, "Best run 3");
  });
});
