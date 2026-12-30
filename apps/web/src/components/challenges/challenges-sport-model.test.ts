import { describe, expect, it } from "vitest";

import {
  boardFilterGroups,
  boardFiltersIn,
  boardHasFilters,
  boardQuery,
  mineItemsInSport,
  mineLiveCount,
  NO_BOARD_FILTERS,
} from "./challenges-sport-model";

const items = [
  { kind: "waiting", key: "w", sport: "football" },
  { kind: "posted", key: "p", challenge: { sport: "padel" } },
  { kind: "pending", key: "s", sport: null },
  { kind: "accepted", key: "a", sport: "football" },
  { kind: "played", key: "d", sport: "football" },
] as const;

describe("mineItemsInSport", () => {
  it("keeps the rows of the active sport", () => {
    expect(mineItemsInSport(items, "football").map((item) => item.key)).toEqual(
      ["w", "a", "d"],
    );
  });

  it("reads a posted Challenge's sport from its card, and no sport as padel", () => {
    expect(mineItemsInSport(items, "padel").map((item) => item.key)).toEqual([
      "p",
      "s",
    ]);
  });
});

describe("mineLiveCount", () => {
  it("leaves the played Games out", () => {
    expect(mineLiveCount(mineItemsInSport(items, "football"))).toBe(2);
  });
});

describe("the Open board's filters", () => {
  it("always asks for the active sport", () => {
    expect(boardQuery(NO_BOARD_FILTERS, "football")).toEqual({
      sport: "football",
    });
    expect(
      boardQuery({ ...NO_BOARD_FILTERS, area: "Riffa", day: "sat" }, "padel"),
    ).toEqual({ sport: "padel", area: "Riffa", weekday: "sat" });
  });

  it("drops the filters picked in one sport once the App is in the other", () => {
    const filters = { ...NO_BOARD_FILTERS, area: "Riffa" };
    const state = { sport: "football", filters } as const;
    expect(boardFiltersIn(state, "football")).toBe(filters);
    expect(boardFiltersIn(state, "padel")).toEqual(NO_BOARD_FILTERS);
    expect(boardFiltersIn(null, "padel")).toEqual(NO_BOARD_FILTERS);
  });

  it("offers Level, Area and Day, never the sport", () => {
    const groups = boardFilterGroups(
      NO_BOARD_FILTERS,
      "padel",
      ["Riffa"],
      "en",
    );
    expect(groups.map((group) => group.key)).toEqual(["level", "area", "day"]);
  });

  it("reads Level as OVR spans in football", () => {
    const level = (sport: "padel" | "football") =>
      boardFilterGroups(NO_BOARD_FILTERS, sport, [], "en")[0]?.options.map(
        (option) => option.label,
      );
    expect(level("football")).not.toEqual(level("padel"));
  });

  it("does not count the sport as a picked filter", () => {
    expect(boardHasFilters(NO_BOARD_FILTERS)).toBe(false);
    expect(boardHasFilters({ ...NO_BOARD_FILTERS, level: "C" })).toBe(true);
  });
});
