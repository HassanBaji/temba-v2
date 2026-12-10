import assert from "node:assert/strict";
import { describe, it } from "vitest";

import type { LatestCabinet, LatestSeriesWins } from "@repo/domain/home-latest";
import type { RouterOutputs } from "~/trpc/react";

import {
  createHref,
  gameHref,
  homeLatest,
  homeRating,
  levelFromApi,
  noLevelCopy,
  slotOf,
  standingInSport,
  type HomeLevel,
  type Slot,
} from "./home-model";

type ApiRating = RouterOutputs["ratings"]["me"];

describe("levelFromApi", () => {
  it("has no Level before the first Rating in a sport", () => {
    const data = {
      face: "level",
      ovr: null,
      levelValue: null,
      rating: null,
      canSelfDeclare: true,
      progressPercent: null,
      nextBand: null,
      history: [],
      historySteps: [],
      historyMatchCount: 0,
      ratedMatchCount: 0,
      changeOverLast: null,
      lastMatch: null,
    } as ApiRating;
    assert.deepEqual(levelFromApi(data), { kind: "none" });
    assert.equal(
      noLevelCopy("football", "en"),
      "Play a rated football game and your football Level appears.",
    );
  });

  it("carries what the Ratings screen reads: the Level, its status and the last counting Matches", () => {
    const data = {
      face: "level",
      rating: {
        levelBand: "C3",
        level: "2.8",
        provisional: true,
        ratedMatchesRemaining: 3,
        ceilingBand: "B3",
        atCeiling: false,
      },
      levelValue: 2.79,
      ratedMatchCount: 2,
      changeOverLast: { matches: 2, delta: -0.4, points: [3.19, 2.79] },
      lastMatch: null,
      history: ["3.19", "2.79"],
      historySteps: ["lost"],
      historyMatchCount: 1,
    } as unknown as ApiRating;
    assert.deepEqual(levelFromApi(data), {
      kind: "rated",
      input: {
        sport: "padel",
        face: "level",
        levelValue: 2.79,
        rating: {
          levelBand: "C3",
          provisional: true,
          ratedMatchesRemaining: 3,
          ceilingBand: "B3",
          atCeiling: false,
        },
        ratedMatchCount: 2,
        changeOverLast: { matches: 2, delta: -0.4, points: [3.19, 2.79] },
        lastMatch: null,
        history: ["3.19", "2.79"],
        historySteps: ["lost"],
        historyMatchCount: 1,
      },
    });
  });

  it("reads a football Level on the OVR face", () => {
    const data = {
      face: "ovr",
      ovr: 72,
      rating: {
        levelBand: "C1",
        level: "3.9",
        provisional: true,
        ratedMatchesRemaining: 5,
      },
      levelValue: 3.9,
      ratedMatchCount: 0,
      changeOverLast: null,
      lastMatch: null,
    } as unknown as ApiRating;
    const level = levelFromApi(data);
    if (level.kind !== "rated") throw new Error("Expected a rated Level");
    assert.equal(level.input.sport, "football");
    assert.equal(level.input.face, "ovr");
  });
});

describe("slotOf", () => {
  it("is loading, then failed or ready", () => {
    const map = (value: number) => value * 2;
    assert.deepEqual(
      slotOf({ data: undefined, error: null, isLoading: true }, map),
      { status: "loading" },
    );
    assert.deepEqual(
      slotOf({ data: 1, error: { message: "Down" }, isLoading: false }, map),
      { status: "error", message: "Down" },
    );
    assert.deepEqual(slotOf({ data: 2, error: null, isLoading: false }, map), {
      status: "ready",
      value: 4,
    });
  });
});

describe("per-sport sections", () => {
  it("keeps the Standing of Groups in the chosen sport, a Group with no sport being padel", () => {
    const rows = [
      {
        groupId: "a",
        groupName: "Ladder",
        sport: "padel",
        position: 2,
        memberCount: 8,
      },
      {
        groupId: "b",
        groupName: "First football",
        sport: "football",
        position: 1,
        memberCount: 1,
      },
      {
        groupId: "c",
        groupName: "Old group",
        sport: null,
        position: 3,
        memberCount: 4,
      },
    ];
    assert.deepEqual(
      standingInSport(rows, "padel").map((row) => row.groupId),
      ["a", "c"],
    );
    assert.deepEqual(
      standingInSport(rows, "football").map((row) => row.groupId),
      ["b"],
    );
  });
});

describe("homeRating", () => {
  const level: Slot<HomeLevel> = { status: "ready", value: { kind: "none" } };
  const tier = {
    groupId: "karbabad",
    name: "Karbabad Friday Football",
    memberCount: 22,
    band: "hamour" as const,
    place: 3,
    points: 1318,
    provisional: false,
    gamesOfFive: 5,
  };

  it("shows the Group tier card to a football player in a tier Group", () => {
    const rating = homeRating(
      "football",
      level,
      { status: "ready", value: [tier] },
      "en",
    );
    if (rating.status !== "ready" || rating.value.kind !== "groupTier") {
      throw new Error("Expected the Group tier card");
    }
    assert.equal(rating.value.view.groupName, "Karbabad Friday Football");
    assert.equal(rating.value.view.lead.points, "1,318");
  });

  it("keeps the Level card for a football player in no tier Group", () => {
    assert.deepEqual(
      homeRating("football", level, { status: "ready", value: [] }, "en"),
      { status: "ready", value: { kind: "level", level: { kind: "none" } } },
    );
  });

  it("waits for the tier Groups on football, so the Level card does not flash first", () => {
    assert.deepEqual(
      homeRating("football", level, { status: "loading" }, "en"),
      { status: "loading" },
    );
    assert.deepEqual(
      homeRating(
        "football",
        level,
        { status: "error", message: "Offline" },
        "en",
      ),
      { status: "error", message: "Offline" },
    );
  });

  it("shows padel its Level card whatever the tier Groups say", () => {
    assert.deepEqual(homeRating("padel", level, { status: "loading" }, "en"), {
      status: "ready",
      value: { kind: "level", level: { kind: "none" } },
    });
    assert.deepEqual(
      homeRating(
        "padel",
        { status: "loading" },
        { status: "ready", value: [tier] },
        "en",
      ),
      { status: "loading" },
    );
  });
});

describe("homeLatest", () => {
  const NOW = new Date("2026-11-21T09:00:00.000Z");

  function cabinet(playedAt: string): LatestCabinet {
    const kind = {
      kind: "clutch" as const,
      lastFrom: {
        giverName: "Khalid Jassim",
        gameId: "mark-game",
        game: {
          name: "Tuesday Night Padel",
          hasCustomName: true,
          format: "friendly_game",
          windowStart: null,
          windowEnd: null,
          groupName: "Tuesday Night Padel",
        },
        playedAt: new Date(playedAt),
      },
    };
    return {
      hidden: false,
      perSport: { padel: { kinds: [kind] }, football: { kinds: [] } },
    };
  }

  function seriesWins(wonAt: string): LatestSeriesWins {
    return {
      hidden: false,
      badges: [
        {
          seriesId: "friday",
          name: "Friday Classic",
          emblem: "flame",
          colour: "red",
        },
      ],
      wins: [
        {
          gameId: "friday-30",
          seriesId: "friday",
          edition: 30,
          wonAt: new Date(wonAt),
          ordinal: 2,
          with: { names: [], bib: "black", score: { mine: 5, theirs: 3 } },
        },
      ],
    };
  }

  const input = { sport: "padel" as const, seen: null, now: NOW };

  it("shows the active sport's Mark when it is newer than the Series win", () => {
    const latest = homeLatest(
      {
        ...input,
        cabinet: cabinet("2026-11-19T18:00:00.000Z"),
        seriesWins: seriesWins("2026-11-13T20:00:00.000Z"),
      },
      "en",
    );
    assert.equal(latest?.type, "mark");
    assert.equal(latest?.title, "New mark from Khalid");
  });

  it("leaves out a Mark of the sport the App is not in", () => {
    assert.equal(
      homeLatest(
        {
          ...input,
          sport: "football",
          cabinet: cabinet("2026-11-19T18:00:00.000Z"),
          seriesWins: undefined,
        },
        "en",
      ),
      null,
    );
  });

  it("shows a Series win in both sports: it does not carry one", () => {
    for (const sport of ["padel", "football"] as const) {
      const latest = homeLatest(
        {
          ...input,
          sport,
          cabinet: cabinet("2026-11-10T18:00:00.000Z"),
          seriesWins: seriesWins("2026-11-13T20:00:00.000Z"),
        },
        "en",
      );
      assert.equal(latest?.key, "series:friday-30");
    }
  });

  it("hides the row once this browser opened it, and a Series win past 14 days", () => {
    assert.equal(
      homeLatest(
        {
          ...input,
          seen: "series:friday-30",
          cabinet: undefined,
          seriesWins: seriesWins("2026-11-13T20:00:00.000Z"),
        },
        "en",
      ),
      null,
    );
    assert.equal(
      homeLatest(
        {
          ...input,
          cabinet: { hidden: true },
          seriesWins: seriesWins("2026-11-01T20:00:00.000Z"),
        },
        "en",
      ),
      null,
    );
  });
});

describe("links", () => {
  it("opens a Game, or the step its intent names", () => {
    assert.equal(
      gameHref({ kind: "game", gameId: "g1" }),
      "/dashboard/games/g1",
    );
    assert.equal(
      gameHref({ kind: "game", gameId: "g1", intent: "results" }),
      "/dashboard/games/g1?intent=results",
    );
  });

  it("creates a Group first when the player has none to create a Game in", () => {
    assert.equal(
      createHref({
        kind: "group",
        target: { kind: "create-group" },
        label: "Create Group",
      }),
      "/dashboard/groups/new",
    );
    assert.equal(
      createHref({
        kind: "game",
        target: { kind: "create-game" },
        label: "Create",
      }),
      "/dashboard/games/new",
    );
  });
});
