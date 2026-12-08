import { describe, expect, it } from "vitest";

import { homeGroupTierView } from "./home-group-tier";
import type { MyGroupTierData } from "./ratings-screen";

function tier(overrides: Partial<MyGroupTierData> = {}): MyGroupTierData {
  return {
    groupId: "karbabad",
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

const thursday = tier({
  groupId: "thursday",
  name: "Thursday Football",
  memberCount: 13,
  band: "kanaad",
  place: 6,
  points: 1201,
});

const gooz = tier({
  groupId: "gooz",
  name: "Gooz of Arad",
  band: null,
  place: null,
  points: 1200,
  provisional: true,
  gamesOfFive: 2,
});

describe("homeGroupTierView", () => {
  it("is absent for a player in no tier Group, who keeps the Level card", () => {
    expect(homeGroupTierView([], "en")).toBeNull();
    expect(homeGroupTierView(undefined, "en")).toBeNull();
  });

  it("leads with the first tier Group's points, its band and place, then a row per other Group", () => {
    expect(homeGroupTierView([tier(), thursday, gooz], "en")).toEqual({
      title: "Group tier",
      groupId: "karbabad",
      groupName: "Karbabad Friday Football",
      pointsLabel: "Points",
      lead: { points: "1,318", games: null },
      tier: {
        label: "Tier",
        cell: { kind: "fish", band: "hamour", label: "Hamour" },
        caption: "Hamour, #3 of 22",
      },
      others: [
        {
          groupId: "thursday",
          name: "Thursday Football",
          cell: { kind: "fish", band: "kanaad", label: "Kanaad" },
          points: "1,201",
          games: null,
        },
        {
          groupId: "gooz",
          name: "Gooz of Arad",
          cell: { kind: "provisional", label: "Provisional" },
          points: null,
          games: "2 of 5 games",
        },
      ],
      spoken:
        "Karbabad Friday Football, 1,318 points, Hamour, #3 of 22. " +
        "Thursday Football, Kanaad, #6 of 13, 1,201 tier points. " +
        "Gooz of Arad, Provisional, 2 of 5 games",
    });
  });

  it("leads with the first Group out of Provisional, wherever it is listed", () => {
    const view = homeGroupTierView([gooz, thursday], "en");
    expect(view?.groupId).toBe("thursday");
    expect(view?.lead).toEqual({ points: "1,201", games: null });
    expect(view?.others.map((row) => row.groupId)).toEqual(["gooz"]);
  });

  it("leads with the first Group, hatched with its games of five, while every Group is Provisional", () => {
    const second = {
      ...gooz,
      groupId: "second",
      name: "Second",
      gamesOfFive: 0,
    };
    const view = homeGroupTierView([gooz, second], "en");
    expect(view?.groupName).toBe("Gooz of Arad");
    expect(view?.lead).toEqual({ points: null, games: "2 of 5 games" });
    expect(view?.tier).toEqual({
      label: "Tier",
      cell: { kind: "provisional", label: "Provisional" },
      caption: "Provisional",
    });
    expect(view?.others).toEqual([
      {
        groupId: "second",
        name: "Second",
        cell: { kind: "provisional", label: "Provisional" },
        points: null,
        games: "0 of 5 games",
      },
    ]);
    expect(view?.spoken).toBe(
      "Gooz of Arad, Provisional, 2 of 5 games. Second, Provisional, 0 of 5 games",
    );
  });

  it("shows the place alone while too few members are ranked for fish", () => {
    const view = homeGroupTierView(
      [tier({ band: null, place: 1, memberCount: 3 })],
      "en",
    );
    expect(view?.tier).toEqual({
      label: "Tier",
      cell: { kind: "place", label: "#1" },
      caption: "#1 of 3",
    });
    expect(view?.others).toEqual([]);
  });

  it("reads its labels from the Arabic catalog", () => {
    const view = homeGroupTierView([tier()], "ar");
    expect(view?.title).toBe("فئة المجموعة");
    expect(view?.pointsLabel).toBe("النقاط");
    expect(view?.lead.points).toBe("1,318");
  });
});
