import { describe, expect, it } from "vitest";

import {
  ratingHistoryLine,
  ratingHistoryRow,
  ratingHistoryScreen,
  tierHistoryScreen,
  type RatingHistoryEntryData,
  type RatingHistoryItemData,
  type RatingHistoryLadder,
  type TierHistoryData,
} from "./rating-history";
import { muFromOvr } from "./football-ovr";
import { muFromLevel } from "./level";
import type { Sport } from "./sport";
import type { TierBand } from "./tier-bands";

/** Thursdays in the product timezone. */
const THU_12_NOV = new Date("2026-11-12T17:00:00Z");
const THU_5_NOV = new Date("2026-11-05T17:00:00Z");
const THU_29_OCT = new Date("2026-10-29T17:00:00Z");

function game(
  overrides: Partial<Extract<RatingHistoryEntryData, { kind: "tier_game" }>>,
): RatingHistoryEntryData {
  return {
    kind: "tier_game",
    id: "game",
    at: THU_12_NOV,
    playedAt: THU_12_NOV,
    delta: 19,
    resultDelta: 10,
    performanceDelta: 9,
    rated: true,
    pointsBefore: 1229,
    pointsAfter: 1248,
    score: { own: 5, opponent: 3 },
    ...overrides,
  };
}

const ADJUSTMENT: RatingHistoryEntryData = {
  kind: "tier_adjustment",
  id: "adjustment",
  at: THU_29_OCT,
  delta: 40,
  pointsBefore: 1180,
  pointsAfter: 1220,
  setBy: { userId: "hussain", name: "Hussain A" },
  reason: "new_to_group",
  note: "New to the group but plays Div 1. Starting him near his Level.",
};

describe("ratingHistoryRow", () => {
  it("reads a won Game with both parts, never the rating", () => {
    expect(ratingHistoryRow(game({}), "viewer", "en")).toMatchObject({
      title: "Won 5–3",
      detail: "Thu 12 Nov. Result +10, performance +9",
      byline: null,
      delta: "+19",
    });
  });

  it("reads a lost Game with a zero performance part", () => {
    const row = ratingHistoryRow(
      game({
        at: THU_5_NOV,
        playedAt: THU_5_NOV,
        delta: -11,
        resultDelta: -11,
        performanceDelta: 0,
        rated: true,
        score: { own: 2, opponent: 4 },
      }),
      "viewer",
      "en",
    );
    expect(row.title).toBe("Lost 2–4");
    expect(row.detail).toBe("Thu 5 Nov. Result −11, performance 0");
    expect(row.delta).toBe("−11");
  });

  it("drops the rating and performance part when the Game had none", () => {
    const row = ratingHistoryRow(
      game({
        delta: 0,
        resultDelta: 0,
        performanceDelta: 0,
        rated: false,
        score: { own: 3, opponent: 3 },
      }),
      "viewer",
      "en",
    );
    expect(row.title).toBe("Drew 3–3");
    expect(row.detail).toBe("Thu 12 Nov. Result 0");
    expect(row.delta).toBe("0");
  });

  it("falls back to a plain Group game without a score", () => {
    expect(
      ratingHistoryRow(game({ score: null, rated: false }), "v", "en").title,
    ).toBe("Group game");
  });

  it("names the Organizer, the reason and the note on an adjustment", () => {
    expect(ratingHistoryRow(ADJUSTMENT, "mahmood", "en")).toMatchObject({
      title: "Set by an organizer",
      detail: "Thu 29 Oct, 1,180 to 1,220",
      byline:
        "Hussain A, New here, known level: “New to the group but plays Div 1. Starting him near his Level.”",
      delta: "+40",
    });
  });

  it("says You when the viewer made the change, and reads without a note", () => {
    const row = ratingHistoryRow(
      { ...ADJUSTMENT, note: null, delta: -59 },
      "hussain",
      "en",
    );
    expect(row.byline).toBe("You, New here, known level");
    expect(row.delta).toBe("−59");
  });

  it("speaks the whole line", () => {
    expect(ratingHistoryRow(game({}), "viewer", "en").spoken).toBe(
      "Won 5–3. Thu 12 Nov. Result +10, performance +9. +19 points",
    );
  });

  it("has Arabic copy", () => {
    const row = ratingHistoryRow(ADJUSTMENT, "mahmood", "ar");
    expect(row.title).toBe("حدّدها منظّم");
    expect(row.byline).toContain("Hussain A");
    expect(row.byline).toContain("جديد هنا، مستواه معروف");
  });
});

function data(overrides: Partial<TierHistoryData> = {}): TierHistoryData {
  return {
    member: {
      userId: "mahmood",
      name: "Mahmood S",
      image: null,
      isViewer: false,
    },
    tier: {
      band: "kanaad",
      place: 4,
      rankedCount: 11,
      memberCount: 13,
      points: 1248,
      provisional: false,
      gamesOfFive: 5,
      gamesCounted: 31,
      nextBand: "hamour",
      pointsToNextBand: 53,
    },
    entries: [game({}), ADJUSTMENT],
    ...overrides,
  };
}

describe("tierHistoryScreen", () => {
  it("heads screen 2e with the fish, place, points and the gap above", () => {
    const screen = tierHistoryScreen(data(), "hussain", "en");
    expect(screen.title).toBe("Points and history");
    expect(screen.header).toEqual({
      name: "Mahmood S",
      caption: "31 group games",
      band: "kanaad",
      bandLabel: "Kanaad",
      standing: "Kanaad, #4 of 13",
      provisional: false,
      points: "1,248",
      toNextBand: "53 to Hamour",
    });
    expect(screen.listTitle).toBe("What moved it");
    expect(screen.countLabel).toBe("last 2");
    expect(screen.rows.map((row) => row.key)).toEqual(["game", "adjustment"]);
    expect(screen.emptyText).toBeNull();
    expect(screen.footnote).toBe(
      "Mahmood sees this same list. Nothing here changes a Temba Level.",
    );
  });

  it("reads a Provisional member by games played", () => {
    const screen = tierHistoryScreen(
      data({
        tier: {
          band: null,
          place: null,
          rankedCount: 11,
          memberCount: 13,
          points: 1212,
          provisional: true,
          gamesOfFive: 3,
          gamesCounted: 3,
          nextBand: null,
          pointsToNextBand: null,
        },
      }),
      "hussain",
      "en",
    );
    expect(screen.header.standing).toBe("Provisional, 3 of 5 games");
    expect(screen.header.provisional).toBe(true);
    expect(screen.header.toNextBand).toBeNull();
  });

  it("shows the place without a fish while few are ranked", () => {
    const screen = tierHistoryScreen(
      data({
        tier: {
          band: null,
          place: 2,
          rankedCount: 3,
          memberCount: 5,
          points: 1210,
          provisional: false,
          gamesOfFive: 5,
          gamesCounted: 6,
          nextBand: null,
          pointsToNextBand: null,
        },
      }),
      "hussain",
      "en",
    );
    expect(screen.header.standing).toBe("#2 of 5");
    expect(screen.header.bandLabel).toBeNull();
  });

  it("has an empty list for a member nothing has moved", () => {
    const screen = tierHistoryScreen(
      data({ tier: null, entries: [] }),
      "hussain",
      "en",
    );
    expect(screen.header.points).toBeNull();
    expect(screen.header.caption).toBe("0 group games");
    expect(screen.countLabel).toBeNull();
    expect(screen.emptyText).toBe(
      "Nothing has moved these points yet. They move after each group game.",
    );
  });

  it("tells the member themself who else sees it", () => {
    const screen = tierHistoryScreen(
      data({
        member: {
          userId: "mahmood",
          name: "Mahmood S",
          image: null,
          isViewer: true,
        },
      }),
      "mahmood",
      "en",
    );
    expect(screen.footnote).toBe(
      "Your group’s organizers see this same list. Nothing here changes your Temba Level.",
    );
  });
});

const VIEWER = "viewer";
const GROUP = { id: "group", name: "Thursday Football" };

const MU_OVR_71 = muFromOvr(71);
const MU_OVR_68 = muFromOvr(68);

function item(value: RatingHistoryItemData): RatingHistoryItemData {
  return value;
}

const LEVEL_MATCH = item({
  kind: "level_match",
  id: "level-match",
  at: THU_12_NOV,
  sport: "football",
  muBefore: MU_OVR_68,
  muAfter: MU_OVR_71,
  venueName: "Galali",
  sets: [{ own: 5, opponent: 3 }],
  football: { rated: true, goals: 1, mvp: false },
});

const CALIBRATION = item({
  kind: "level_override",
  id: "calibration",
  at: THU_29_OCT,
  sport: "football",
  muBefore: MU_OVR_68,
  muAfter: MU_OVR_71,
  restoresLevel: false,
  dispute: "available",
});

const TIER_ADJUSTMENT = item({
  kind: "tier_adjustment",
  id: "tier-adjustment",
  at: THU_12_NOV,
  delta: -59,
  pointsBefore: 1260,
  pointsAfter: 1201,
  setBy: { userId: "hussain", name: "Hussain A" },
  reason: "back_from_injury",
  note: "Back from two months out, start him lower and let him climb.",
  group: GROUP,
  band: "kanaad",
});

describe("ratingHistoryLine", () => {
  it("reads a football Rated Match with the parts that fed it", () => {
    expect(ratingHistoryLine(LEVEL_MATCH, VIEWER, "en")).toMatchObject({
      icon: { kind: "level" },
      title: "Level, verified match",
      detail: "Won 5–3, Galali. Result, ratings, 1 goal",
      byline: null,
      delta: "+3",
      after: "71",
    });
  });

  it("reads a padel Rated Match by its Sets and two decimals", () => {
    const line = ratingHistoryLine(
      item({
        kind: "level_match",
        id: "padel",
        at: THU_12_NOV,
        sport: "padel",
        muBefore: muFromLevel(3.45),
        muAfter: muFromLevel(3.3),
        venueName: null,
        sets: [
          { own: 4, opponent: 6 },
          { own: 3, opponent: 6 },
        ],
        football: null,
      }),
      VIEWER,
      "en",
    );
    expect(line).toMatchObject({
      detail: "Lost 4–6, 3–6",
      delta: "−0.15",
      after: "3.30",
    });
  });

  it("says when the Lower-band rule cut a padel win or made a loss cost more, in English and Arabic", () => {
    const padelMatch = (lowerBand: "won" | "lost" | null) =>
      item({
        kind: "level_match",
        id: "padel",
        at: THU_12_NOV,
        sport: "padel",
        muBefore: muFromLevel(3.85),
        muAfter: muFromLevel(lowerBand === "lost" ? 3.71 : 3.85),
        venueName: "Galali",
        sets: [
          {
            own: lowerBand === "lost" ? 3 : 6,
            opponent: lowerBand === "lost" ? 6 : 3,
          },
        ],
        lowerBand,
        football: null,
      });
    expect(ratingHistoryLine(padelMatch("won"), VIEWER, "en").detail).toBe(
      "Won 6–3, Galali. Pair a level below, so the win counted a quarter",
    );
    expect(ratingHistoryLine(padelMatch("lost"), VIEWER, "en").detail).toBe(
      "Lost 3–6, Galali. Pair a level below, so the loss counted one and a half times",
    );
    expect(ratingHistoryLine(padelMatch("lost"), VIEWER, "ar").detail).toMatch(
      /زوج أدنى بمستوى، لذا حُسبت الخسارة مرة ونصفًا$/,
    );
    expect(ratingHistoryLine(padelMatch("won"), VIEWER, "ar").detail).toMatch(
      /زوج أدنى بمستوى، لذا حُسب الفوز بربع قيمته$/,
    );
    expect(ratingHistoryLine(padelMatch(null), VIEWER, "en").detail).toBe(
      "Won 6–3, Galali",
    );
  });

  it("says when the Level ceiling held a padel Match, in English and Arabic", () => {
    const held = (heldAt: "B3" | "B2" | null) =>
      item({
        kind: "level_match",
        id: "held",
        at: THU_12_NOV,
        sport: "padel",
        muBefore: muFromLevel(4.8),
        muAfter: muFromLevel(4.8),
        venueName: "Galali",
        sets: [{ own: 6, opponent: 3 }],
        heldAt,
        football: null,
      });
    expect(ratingHistoryLine(held("B3"), VIEWER, "en").detail).toBe(
      "Won 6–3, Galali. Held at the top of B-",
    );
    expect(ratingHistoryLine(held("B2"), VIEWER, "en").detail).toBe(
      "Won 6–3, Galali. Held at the top of B",
    );
    expect(ratingHistoryLine(held("B3"), VIEWER, "ar").detail).toMatch(
      /ثُبّت عند أعلى /,
    );
    expect(ratingHistoryLine(held(null), VIEWER, "en").detail).toBe(
      "Won 6–3, Galali",
    );
  });

  it("reads a Level override as adjusted on performance, with no setter and a way to dispute it", () => {
    expect(ratingHistoryLine(CALIBRATION, VIEWER, "en")).toMatchObject({
      icon: { kind: "override" },
      title: "Level adjusted based on your performance",
      detail: "Football, 68 to 71",
      byline: null,
      dispute: {
        kind: "raise",
        levelOverrideId: "calibration",
        label: "Dispute this adjustment",
      },
      delta: "+3",
      after: "71",
    });
  });

  it("reads what became of a dispute, and the override an upheld one wrote", () => {
    const lineFor = (overrides: Partial<RatingHistoryItemData>) =>
      ratingHistoryLine(
        item({ ...CALIBRATION, ...overrides } as RatingHistoryItemData),
        VIEWER,
        "en",
      );
    expect(lineFor({ dispute: "open" }).dispute).toEqual({
      kind: "status",
      line: "You disputed this adjustment. Temba will decide.",
    });
    expect(lineFor({ dispute: "dismissed" }).dispute).toEqual({
      kind: "status",
      line: "Temba reviewed your dispute. This adjustment stands.",
    });
    expect(lineFor({ dispute: null }).dispute).toBeNull();
    expect(lineFor({ restoresLevel: true, dispute: null }).title).toBe(
      "Level put back after your dispute",
    );
  });

  it("reads an Organizer's Tier adjustment with who, why and the note", () => {
    expect(ratingHistoryLine(TIER_ADJUSTMENT, VIEWER, "en")).toMatchObject({
      icon: { kind: "tier", band: "kanaad", label: "Kanaad" },
      title: "Tier points set by an organizer",
      detail: "Thursday Football, 1,260 to 1,201",
      byline:
        "Hussain A, Back from a break: “Back from two months out, start him lower and let him climb.”",
      delta: "−59",
      after: "1,201",
    });
  });

  it("reads a tier Game and a change of fish", () => {
    const tierGame = item({
      ...(game({
        delta: 18,
        pointsAfter: 1219,
        rated: true,
      }) as Extract<RatingHistoryEntryData, { kind: "tier_game" }>),
      group: GROUP,
      band: "kanaad",
    });
    expect(ratingHistoryLine(tierGame, VIEWER, "en")).toMatchObject({
      title: "Tier points, Thursday Football",
      detail: "Won 5–3",
      delta: "+18",
      after: "1,219",
    });

    const band = (
      bandBefore: TierBand | null,
      bandAfter: TierBand | null,
      memberCount: number | null = 22,
    ) =>
      ratingHistoryLine(
        item({
          kind: "tier_band",
          id: "band",
          at: THU_29_OCT,
          group: { id: "friday", name: "Karbabad Friday Football" },
          bandBefore,
          bandAfter,
          place: 3,
          rankedCount: 19,
          memberCount,
          points: 1318,
        }),
        VIEWER,
        "en",
      );
    expect(band("kanaad", "hamour")).toMatchObject({
      title: "Up to Hamour",
      detail: "Karbabad Friday Football, now #3 of 22",
      delta: "tier",
      after: "1,318",
    });
    expect(band("kanaad", "hamour", null).detail).toBe(
      "Karbabad Friday Football, now #3 of 19",
    );
    expect(band("hamour", "kanaad").title).toBe("Down to Kanaad");
    expect(band(null, "safi").title).toBe("Now a Safi");
    expect(band("safi", null).title).toBe("No longer a Safi");
  });

  it("reads a King of the court Place award with the place and the venue", () => {
    const line = ratingHistoryLine(
      item({
        kind: "king_place",
        id: "award",
        at: THU_12_NOV,
        sport: "padel",
        muBefore: muFromLevel(3.4),
        muAfter: muFromLevel(3.55),
        venueName: "Janabiyah Padel Park",
        finalPlace: 1,
        teamCount: 8,
      }),
      VIEWER,
      "en",
    );
    expect(line).toMatchObject({
      key: "award",
      icon: { kind: "level" },
      title: "Level, King of the court",
      detail: "Finished 1st of 8, Janabiyah Padel Park",
      byline: null,
      delta: "+0.15",
      after: "3.55",
    });
  });

  it("reads a Level check with the verdict and the venue", () => {
    const check = (agreed: boolean) =>
      ratingHistoryLine(
        item({
          kind: "level_check",
          id: "check",
          at: THU_12_NOV,
          sport: "padel",
          muBefore: muFromLevel(2.45),
          muAfter: muFromLevel(agreed ? 2.45 : 2.61),
          venueName: "Janabiyah Padel Park",
          verdictBand: agreed ? "C-" : "C",
          agreed,
        }),
        VIEWER,
        "en",
      );
    expect(check(false)).toMatchObject({
      key: "check",
      icon: { kind: "level" },
      title: "Level check",
      detail: "Players placed you at C, Janabiyah Padel Park",
      delta: "+0.16",
      after: "2.61",
    });
    expect(check(true)).toMatchObject({
      detail: "Players agreed with your level, Janabiyah Padel Park",
      delta: "0.00",
    });
  });

  it("says when the Level ceiling held a Place award or a Level check, in English and Arabic", () => {
    const award = item({
      kind: "king_place",
      id: "held-award",
      at: THU_12_NOV,
      sport: "padel",
      muBefore: muFromLevel(4.74),
      muAfter: muFromLevel(4.8),
      venueName: "Janabiyah Padel Park",
      finalPlace: 1,
      teamCount: 8,
      heldAt: "B3",
    });
    const check = item({
      kind: "level_check",
      id: "held-check",
      at: THU_12_NOV,
      sport: "padel",
      muBefore: muFromLevel(4.7),
      muAfter: muFromLevel(4.8),
      venueName: "Janabiyah Padel Park",
      verdictBand: "B",
      agreed: false,
      heldAt: "B3",
    });
    expect(ratingHistoryLine(award, VIEWER, "en")).toMatchObject({
      detail: "Finished 1st of 8, Janabiyah Padel Park. Held at the top of B-",
      delta: "+0.06",
      after: "4.80",
    });
    expect(ratingHistoryLine(check, VIEWER, "en")).toMatchObject({
      detail:
        "Players placed you at B, Janabiyah Padel Park. Held at the top of B-",
      delta: "+0.10",
      after: "4.80",
    });
    expect(ratingHistoryLine(award, VIEWER, "ar").detail).toMatch(
      /ثُبّت عند أعلى /,
    );
    expect(ratingHistoryLine(check, VIEWER, "ar").detail).toMatch(
      /ثُبّت عند أعلى /,
    );
  });

  it("marks the Match that confirmed a Level as a milestone", () => {
    const confirmed = item({
      kind: "level_confirmed",
      id: "fifth-match",
      at: THU_29_OCT,
      sport: "football",
      muAfter: muFromOvr(72),
      matchesCounted: 5,
    });
    const line = ratingHistoryLine(confirmed, VIEWER, "en");
    expect(line).toMatchObject({
      key: "fifth-match:confirmed",
      icon: { kind: "level" },
      title: "Level confirmed",
      detail: "Fifth verified match. The track is no longer hatched",
      byline: null,
      delta: "72",
      after: "set",
      valueSpoken: "Confirmed at 72",
      spoken:
        "Level confirmed. Fifth verified match. The track is no longer hatched. Confirmed at 72",
    });
    expect(line.key).not.toBe(
      ratingHistoryLine({ ...LEVEL_MATCH, id: "fifth-match" }, VIEWER, "en")
        .key,
    );

    const padel = ratingHistoryLine(
      item({
        ...confirmed,
        sport: "padel",
        muAfter: muFromLevel(3.45),
        matchesCounted: 7,
      }),
      VIEWER,
      "en",
    );
    expect(padel).toMatchObject({
      detail: "After 7 verified matches. The track is no longer hatched",
      delta: "3.45",
      after: "set",
    });
    expect(ratingHistoryLine(confirmed, VIEWER, "ar")).toMatchObject({
      title: "تأكّد المستوى",
      after: "ثابت",
    });
  });

  it("speaks the whole line and has Arabic copy", () => {
    expect(ratingHistoryLine(CALIBRATION, VIEWER, "en").spoken).toBe(
      "Level adjusted based on your performance. Football, 68 to 71. +3, now 71",
    );
    const ar = ratingHistoryLine(CALIBRATION, VIEWER, "ar");
    expect(ar.title).toBe("عُدِّل المستوى بناءً على أدائك");
    expect(ar.byline).toBeNull();
    expect(ratingHistoryLine(TIER_ADJUSTMENT, VIEWER, "ar").title).toBe(
      "تحديد نقاط الفئة من منظّم",
    );
  });
});

describe("ratingHistoryScreen", () => {
  const NOW = new Date("2026-11-13T09:00:00Z");

  it("groups lines under This week, then each month, the year named once it changes", () => {
    const screen = ratingHistoryScreen(
      {
        ladder: "all",
        items: [
          LEVEL_MATCH,
          TIER_ADJUSTMENT,
          { ...CALIBRATION, id: "early-november", at: THU_5_NOV },
          CALIBRATION,
          {
            ...CALIBRATION,
            id: "last-year",
            at: new Date("2025-12-20T09:00:00Z"),
          },
        ],
        viewerUserId: VIEWER,
        now: NOW,
      },
      "en",
    );
    expect(
      screen.sections.map((section) => [
        section.title,
        section.lines.map((line) => line.key),
      ]),
    ).toEqual([
      ["This week", ["level-match", "tier-adjustment"]],
      ["November", ["early-november"]],
      ["October", ["calibration"]],
      ["December 2025", ["last-year"]],
    ]);
    expect(screen.empty).toBeNull();
    expect(screen.filters.map((filter) => filter.label)).toEqual([
      "All",
      "Level",
      "Tier",
      "Rank",
    ]);
    expect(screen.footnote).toBe(
      "A Tier change an organizer made by hand carries their name and reason. If a Level adjustment looks wrong, you can dispute it.",
    );
  });

  it("keeps the Rank filter empty and reserved", () => {
    const screen = ratingHistoryScreen(
      { ladder: "rank", items: [LEVEL_MATCH], viewerUserId: VIEWER, now: NOW },
      "en",
    );
    expect(screen.sections).toEqual([]);
    expect(screen.empty).toEqual({
      text: "Coming with official tournaments",
      reserved: true,
    });
  });

  it("says why a filter is empty, padel's tier included", () => {
    const empty = (ladder: RatingHistoryLadder, sport?: Sport) =>
      ratingHistoryScreen(
        { ladder, sport, items: [], viewerUserId: VIEWER, now: NOW },
        "en",
      ).empty;
    expect(empty("all")).toEqual({
      text: "Nothing has moved your ratings yet.",
      reserved: false,
    });
    expect(empty("tier", "football")?.text).toBe(
      "No tier points have moved yet. They move after each game in a football group.",
    );
    expect(empty("tier", "padel")?.text).toBe(
      "Padel has no group tier. Padel groups keep their standings.",
    );
  });
});
