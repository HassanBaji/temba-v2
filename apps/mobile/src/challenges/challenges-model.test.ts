import { describe, expect, it } from "vitest";

import {
  boardFilterGroups,
  boardFiltersIn,
  boardHasFilters,
  boardQuery,
  challengeAcceptPath,
  challengeCardInput,
  challengePath,
  CHALLENGES_PATH,
  MINE_PATH,
  mineItemsInSport,
  mineLiveCount,
  NO_BOARD_FILTERS,
  setBoardFilter,
  toggleValue,
  type MineItem,
} from "./challenges-model";

describe("challenge paths", () => {
  it("list the board under Versus, with Mine as its second segment", () => {
    expect(CHALLENGES_PATH).toBe("/maidan/play/versus");
    expect(MINE_PATH).toBe("/maidan/play/versus?tab=mine");
  });

  it("open a Challenge under the Maidan tab", () => {
    expect(challengePath("c1")).toBe("/maidan/challenges/c1");
    expect(challengeAcceptPath("c1")).toBe("/maidan/challenges/c1?accept=1");
  });
});

describe("challengeCardInput", () => {
  const listed: Parameters<typeof challengeCardInput>[0] = {
    id: "c1",
    sport: "football",
    sideSize: 7,
    levelMinTenths: null,
    levelMaxTenths: null,
    days: [],
    timings: [],
    exactSlots: [],
    venues: [{ id: "v1", name: "Arad Fort Pitch", city: "Arad" }],
    note: null,
    proposalCount: 0,
    expiresAt: new Date("2026-12-11T17:00:00Z"),
    team: {
      id: "t1",
      displayName: "Gooz FC",
      rosterCount: 14,
      members: [],
      teamLevel: null,
      record: { gamesPlayed: 0, wins: 0, draws: 0, losses: 0 },
    },
    viewer: { eligibleTeams: [], ineligibleReason: null, actsForPoster: false },
    nudgedTeam: null,
    viewerTeamIsNudged: false,
    posted: null,
  };

  it("keeps the set terms of a Challenge Temba posted", () => {
    const posted = {
      venue: { id: "v1", name: "Arad Fort Pitch", city: "Arad" },
      court: { id: "k1", name: "Pitch 2" },
      startsAt: new Date("2026-12-11T18:00:00Z"),
      pricePerPlayerFils: 1500,
    };
    expect(challengeCardInput({ ...listed, posted }).posted).toEqual(posted);
  });

  it("leaves a Challenge that takes Proposals without them", () => {
    expect(challengeCardInput(listed).posted).toBeNull();
  });
});

describe("setBoardFilter", () => {
  it("sets a filter and clears it when picked again", () => {
    const day = setBoardFilter(NO_BOARD_FILTERS, "day", "fri");
    expect(day).toEqual({ ...NO_BOARD_FILTERS, day: "fri" });
    expect(setBoardFilter(day, "day", "fri")).toEqual(NO_BOARD_FILTERS);
    expect(setBoardFilter(day, "day", null)).toEqual(NO_BOARD_FILTERS);
  });
});

describe("the Open board in the Sport context", () => {
  it("asks for the active sport with nothing picked", () => {
    expect(boardQuery(NO_BOARD_FILTERS, "football")).toEqual({
      sport: "football",
    });
  });

  it("adds the picked filters to the active sport", () => {
    expect(
      boardQuery({ ...NO_BOARD_FILTERS, area: "Riffa", day: "sat" }, "padel"),
    ).toEqual({ sport: "padel", area: "Riffa", weekday: "sat" });
  });

  it("offers Level, Area and Day, never Sport", () => {
    expect(
      boardFilterGroups(NO_BOARD_FILTERS, "padel", ["Riffa"], "en").map(
        (group) => group.key,
      ),
    ).toEqual(["level", "area", "day"]);
  });

  it("reads Level as OVR spans in football only", () => {
    const levelLabels = (sport: "padel" | "football") =>
      boardFilterGroups(NO_BOARD_FILTERS, sport, [], "en")
        .find((group) => group.key === "level")
        ?.options.map((option) => option.label);
    expect(levelLabels("padel")).toContain("C+");
    expect(levelLabels("football")).not.toContain("C+");
  });

  it("does not count the active sport as a filter", () => {
    expect(boardHasFilters(NO_BOARD_FILTERS)).toBe(false);
    expect(boardHasFilters({ ...NO_BOARD_FILTERS, level: "C+" })).toBe(true);
  });

  it("keeps the picked filters in the sport they were picked in", () => {
    const filters = { ...NO_BOARD_FILTERS, area: "Riffa" };
    const state = { sport: "football" as const, filters };
    expect(boardFiltersIn(state, "football")).toBe(filters);
    expect(boardFiltersIn(state, "padel")).toEqual(NO_BOARD_FILTERS);
    expect(boardFiltersIn(null, "padel")).toEqual(NO_BOARD_FILTERS);
  });
});

describe("Mine in the Sport context", () => {
  const item = (value: object) => value as MineItem;
  const items = [
    item({ kind: "waiting", key: "waiting:1", sport: "football" }),
    item({ kind: "posted", key: "posted:1", challenge: { sport: "padel" } }),
    item({ kind: "pending", key: "pending:1", sport: null }),
    item({ kind: "accepted", key: "accepted:1", sport: "football" }),
    item({ kind: "played", key: "played:1", sport: "football" }),
  ];

  it("lists only the active sport, reading a posted Challenge's sport off its card", () => {
    expect(mineItemsInSport(items, "football").map((row) => row.key)).toEqual([
      "waiting:1",
      "accepted:1",
      "played:1",
    ]);
    expect(mineItemsInSport(items, "padel").map((row) => row.key)).toEqual([
      "posted:1",
      "pending:1",
    ]);
  });

  it("counts what is still live, not what was played", () => {
    expect(mineLiveCount(mineItemsInSport(items, "football"))).toBe(2);
    expect(mineLiveCount(mineItemsInSport(items, "padel"))).toBe(2);
  });
});

describe("toggleValue", () => {
  it("adds and removes a pick", () => {
    expect(toggleValue(["fri"], "sat")).toEqual(["fri", "sat"]);
    expect(toggleValue(["fri", "sat"], "fri")).toEqual(["sat"]);
  });
});
