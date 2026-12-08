import { isolate } from "@repo/i18n/bidi";
import { describe, expect, it } from "vitest";

import {
  americanoPlayersEditStep,
  footballFormatNote,
  footballSideSizeStep,
  gameEditChangeNote,
  gameEditChangedSections,
  gameEditDraftFrom,
  gameEditPlan,
  gameEditSeasonFix,
  gameEditSectionsFor,
  gameEditVenueChoices,
  playersAllowedForSideSize,
  playersCapWaitNote,
  teamsCapWaitNote,
  venueLockedLine,
  windowDurationLabel,
  type GameEditDraft,
} from "./game-edit-form";
import type { GroupSeasonData } from "./group-season";

const NOW = new Date("2026-11-02T10:00:00Z");

const football = gameEditSectionsFor({
  format: "friendly_game",
  sport: "football",
  groupId: "g1",
  tournamentRounds: false,
});

const saved: GameEditDraft = {
  customName: "مباراة رقم 174",
  day: "2026-11-02",
  startTime: "19:00",
  finishTime: "20:30",
  price: "2.000",
  playersAllowed: 12,
  sideSize: 6,
  levelMin: "none",
  levelMax: "none",
  roundCount: null,
  seasonId: "s3",
  seriesId: null,
  venueId: "v1",
  courtId: "pitch-1",
  teamCount: null,
  courtIds: [],
  matchMinutes: null,
  genderTag: null,
  requiresApproval: false,
  isHidden: false,
};

const s3: GroupSeasonData = {
  id: "s3",
  name: "Season 3",
  startsOn: "2026-11-01",
  endsOn: "2027-01-31",
  closedAt: null,
};
const s4: GroupSeasonData = {
  id: "s4",
  name: "Season 4",
  startsOn: "2027-02-01",
  endsOn: "2027-04-30",
  closedAt: null,
};

describe("gameEditDraftFrom", () => {
  it("reads the Game into the sheet's fields", () => {
    const draft = gameEditDraftFrom({
      name: "Monday kickabout",
      hasCustomName: true,
      windowStart: new Date("2026-11-02T16:00:00Z"),
      windowEnd: new Date("2026-11-02T17:30:00Z"),
      pricePerPlayerFils: 2000,
      playersAllowed: 12,
      sideSize: 6,
      levelMinTenths: null,
      levelMaxTenths: null,
      roundCount: null,
      seasonId: "s3",
      venueId: "v1",
      recordedCourts: [{ id: "pitch-1" }],
    });
    expect(draft).toEqual({
      customName: "Monday kickabout",
      day: "2026-11-02",
      startTime: "19:00",
      finishTime: "20:30",
      price: "2.000",
      playersAllowed: 12,
      sideSize: 6,
      levelMin: "none",
      levelMax: "none",
      roundCount: null,
      seasonId: "s3",
      seriesId: null,
      venueId: "v1",
      courtId: "pitch-1",
      teamCount: null,
      courtIds: ["pitch-1"],
      matchMinutes: null,
      genderTag: null,
      requiresApproval: false,
      isHidden: false,
    });
  });

  it("reads the Court from the live Match before the recorded one", () => {
    expect(
      gameEditDraftFrom({
        name: null,
        windowStart: null,
        windowEnd: null,
        pricePerPlayerFils: null,
        playersAllowed: 4,
        sideSize: null,
        levelMinTenths: null,
        levelMaxTenths: null,
        roundCount: null,
        seasonId: null,
        matches: [
          { status: "cancelled", courtId: "old" },
          { status: "scheduled", courtId: "court-2" },
        ],
        recordedCourts: [],
      }).courtId,
    ).toBe("court-2");
  });

  it("shows the sections a Game needs", () => {
    expect(football).toEqual({
      name: true,
      nameRequired: false,
      window: true,
      place: true,
      caps: true,
      teams: false,
      players: false,
      courts: false,
      matchLength: false,
      price: true,
      level: false,
      genderTag: true,
      approval: true,
      hidden: true,
      rounds: false,
      season: true,
      series: false,
    });
    expect(
      gameEditSectionsFor({
        format: "friendly_tournament",
        sport: "padel",
        groupId: null,
        tournamentRounds: true,
      }),
    ).toEqual({
      name: true,
      nameRequired: true,
      window: true,
      place: true,
      caps: false,
      teams: true,
      players: false,
      courts: true,
      matchLength: true,
      price: true,
      level: true,
      genderTag: true,
      approval: true,
      hidden: false,
      rounds: true,
      season: false,
      series: false,
    });
  });
});

describe("Gender tag section", () => {
  const source = {
    name: null,
    windowStart: null,
    windowEnd: null,
    pricePerPlayerFils: null,
    playersAllowed: 4,
    sideSize: null,
    levelMinTenths: null,
    levelMaxTenths: null,
    roundCount: null,
    seasonId: null,
  };

  it("starts from the Game's tag and reads an unknown value as untagged", () => {
    expect(gameEditDraftFrom({ ...source, genderTag: "women" }).genderTag).toBe(
      "women",
    );
    expect(gameEditDraftFrom(source).genderTag).toBeNull();
    expect(
      gameEditDraftFrom({ ...source, genderTag: "anyone" }).genderTag,
    ).toBeNull();
  });

  it("sends one step when the tag is picked, changed or cleared", () => {
    const picked = { ...saved, genderTag: "mixed" as const };
    expect(gameEditPlan(saved, picked, football, "en")).toEqual({
      ok: true,
      steps: [{ kind: "genderTag", genderTag: "mixed" }],
      changed: ["genderTag"],
    });
    expect(gameEditChangeNote(saved, picked, football, "en")).toBe(
      "Who it’s for",
    );
    expect(gameEditPlan(picked, saved, football, "en")).toMatchObject({
      ok: true,
      steps: [{ kind: "genderTag", genderTag: null }],
    });
  });

  it("is hidden on a Challenge Game, where nobody joins", () => {
    const challenge = gameEditSectionsFor({
      format: "friendly_game",
      sport: "padel",
      groupId: null,
      tournamentRounds: false,
      challenge: true,
    });
    expect(challenge.genderTag).toBe(false);
    expect(
      gameEditPlan(saved, { ...saved, genderTag: "men" }, challenge, "en"),
    ).toMatchObject({ ok: true, steps: [] });
  });
});

describe("join settings sections", () => {
  it("starts from the Game's settings, off when the Game carries none", () => {
    const source = {
      name: null,
      windowStart: null,
      windowEnd: null,
      pricePerPlayerFils: null,
      playersAllowed: 4,
      sideSize: null,
      levelMinTenths: null,
      levelMaxTenths: null,
      roundCount: null,
      seasonId: null,
    };
    expect(gameEditDraftFrom(source)).toMatchObject({
      requiresApproval: false,
      isHidden: false,
    });
    expect(
      gameEditDraftFrom({ ...source, requiresApproval: true, isHidden: true }),
    ).toMatchObject({ requiresApproval: true, isHidden: true });
  });

  it("sends the settings that changed in one step", () => {
    const approval = { ...saved, requiresApproval: true };
    expect(gameEditPlan(saved, approval, football, "en")).toEqual({
      ok: true,
      steps: [{ kind: "joinSettings", requiresApproval: true }],
      changed: ["approval"],
    });
    const both = { ...saved, requiresApproval: true, isHidden: true };
    expect(gameEditPlan(saved, both, football, "en")).toEqual({
      ok: true,
      steps: [{ kind: "joinSettings", requiresApproval: true, isHidden: true }],
      changed: ["approval", "hidden"],
    });
    expect(gameEditChangeNote(saved, both, football, "en")).toBe(
      "Approval, visibility",
    );
  });

  it("offers Hidden only on a Group's Game and neither on a Challenge Game", () => {
    const groupless = gameEditSectionsFor({
      format: "friendly_game",
      sport: "padel",
      groupId: null,
      tournamentRounds: false,
    });
    expect(groupless).toMatchObject({ approval: true, hidden: false });
    expect(
      gameEditPlan(saved, { ...saved, isHidden: true }, groupless, "en"),
    ).toMatchObject({ ok: true, steps: [] });
    const challenge = gameEditSectionsFor({
      format: "friendly_game",
      sport: "padel",
      groupId: "g1",
      tournamentRounds: false,
      challenge: true,
    });
    expect(challenge).toMatchObject({ approval: false, hidden: false });
  });
});

describe("place section", () => {
  it("locks the place of a booked or Challenge Game", () => {
    const base = {
      format: "friendly_game",
      sport: "padel",
      groupId: null,
      tournamentRounds: false,
    };
    expect(gameEditSectionsFor({ ...base, booked: true }).place).toBe(false);
    expect(gameEditSectionsFor({ ...base, challenge: true }).place).toBe(false);
    expect(gameEditSectionsFor(base).place).toBe(true);
  });

  it("sends the place after the window and names a football Court a pitch", () => {
    const draft = { ...saved, startTime: "20:00", courtId: "pitch-2" };
    const plan = gameEditPlan(saved, draft, football, "en");
    expect(plan.ok && plan.steps.map((step) => step.kind)).toEqual([
      "window",
      "place",
    ]);
    expect(plan.ok && plan.steps[1]).toEqual({
      kind: "place",
      venueId: "v1",
      courtId: "pitch-2",
    });
    expect(
      gameEditChangeNote(saved, { ...saved, courtId: null }, football, "en"),
    ).toBe("Pitch changed");
    expect(
      gameEditChangeNote(
        { ...saved, sideSize: null },
        { ...saved, sideSize: null, courtId: null },
        football,
        "en",
      ),
    ).toBe("Court changed");
  });

  it("sends a new Venue with its Court and calls it a venue move", () => {
    const draft = { ...saved, venueId: "v2", courtId: null };
    expect(gameEditPlan(saved, draft, football, "en")).toMatchObject({
      ok: true,
      steps: [{ kind: "place", venueId: "v2", courtId: null }],
    });
    expect(gameEditChangeNote(saved, draft, football, "en")).toBe(
      "Venue moved",
    );
  });

  it("offers each Venue's Courts of the sport and keeps the Game's own Venue", () => {
    const venues = [
      {
        id: "v2",
        name: "Marina",
        sports: ["padel", "football"],
        courts: [
          { id: "p1", name: "Pitch 1", sport: "football" },
          { id: "c1", name: "Court 1", sport: "padel" },
        ],
      },
      { id: "v3", name: "Padel House", sports: ["padel"], courts: [] },
    ];
    expect(
      gameEditVenueChoices(venues, "football", { id: "v1", name: "Old" }),
    ).toEqual([
      { id: "v1", name: "Old", courts: [] },
      { id: "v2", name: "Marina", courts: [{ id: "p1", name: "Pitch 1" }] },
    ]);
    expect(
      gameEditVenueChoices(venues, "padel", { id: "v2", name: "Marina" }),
    ).toEqual([
      { id: "v2", name: "Marina", courts: [{ id: "c1", name: "Court 1" }] },
      { id: "v3", name: "Padel House", courts: [] },
    ]);
  });

  it("keeps the Game's own Venue when it no longer offers the sport", () => {
    const venues = [
      {
        id: "v3",
        name: "Padel House",
        sports: ["padel"],
        courts: [{ id: "c1", name: "Court 1", sport: "padel" }],
      },
    ];
    expect(
      gameEditVenueChoices(venues, "football", {
        id: "v3",
        name: "Padel House",
      }),
    ).toEqual([{ id: "v3", name: "Padel House", courts: [] }]);
  });
});

describe("gameEditPlan", () => {
  it("has nothing to send while the draft matches the Game", () => {
    expect(gameEditPlan(saved, { ...saved }, football, "en")).toEqual({
      ok: true,
      steps: [],
      changed: [],
    });
    expect(gameEditChangeNote(saved, saved, football, "en")).toBe("None yet");
  });

  it("ignores whitespace in the name and trailing zeros in the price", () => {
    const draft = { ...saved, customName: " مباراة رقم 174 ", price: "2" };
    expect(gameEditPlan(saved, draft, football, "en")).toMatchObject({
      ok: true,
      steps: [],
    });
  });

  it("orders the steps name, window, caps, price, then season", () => {
    const draft: GameEditDraft = {
      ...saved,
      customName: "",
      startTime: "20:00",
      finishTime: "21:30",
      playersAllowed: 10,
      sideSize: 5,
      price: "2.500",
      seasonId: null,
    };
    const plan = gameEditPlan(saved, draft, football, "en");
    expect(plan.ok).toBe(true);
    if (!plan.ok) {
      return;
    }
    expect(plan.steps.map((step) => step.kind)).toEqual([
      "name",
      "window",
      "caps",
      "price",
    ]);
    expect(plan.steps[0]).toEqual({ kind: "name", customName: null });
    expect(plan.steps[1]).toMatchObject({
      kind: "window",
      name: "Mon 8:00 PM - 9:30 PM",
      seasonId: null,
    });
    expect(plan.steps[2]).toEqual({
      kind: "caps",
      playersAllowed: 10,
      sideSize: 5,
    });
    expect(plan.steps[3]).toEqual({ kind: "price", pricePerPlayerFils: 2500 });
    expect(gameEditChangeNote(saved, draft, football, "en")).toBe(
      "Name, time changed, players, a-side, price, season unlinked",
    );
  });

  it("sends a season change alone when the window stays", () => {
    const draft = { ...saved, seasonId: null };
    expect(gameEditPlan(saved, draft, football, "en")).toEqual({
      ok: true,
      steps: [{ kind: "season", seasonId: null }],
      changed: ["season"],
    });
    expect(
      gameEditChangeNote({ ...saved, seasonId: null }, saved, football, "en"),
    ).toBe("Season linked");
  });

  it("lists a change the caller saves outside the plan after the planned ones", () => {
    expect(
      gameEditChangeNote(saved, saved, football, "en", {
        extraPhrases: ["MVP"],
      }),
    ).toBe("MVP");
    expect(
      gameEditChangeNote(saved, { ...saved, price: "2.500" }, football, "ar", {
        extraPhrases: ["نجم المباراة"],
      }),
    ).toBe("السعر، نجم المباراة");
  });

  it("refuses a price it cannot read", () => {
    expect(
      gameEditPlan(saved, { ...saved, price: "2.0000" }, football, "en"),
    ).toEqual({
      ok: false,
      field: "price",
      message: "Use up to three decimal places",
    });
  });

  it("refuses an inverted Level range", () => {
    const padel = gameEditSectionsFor({
      format: "friendly_game",
      sport: "padel",
      groupId: "g1",
      tournamentRounds: false,
    });
    const draft = { ...saved, levelMin: "B", levelMax: "D" } as GameEditDraft;
    expect(gameEditPlan(saved, draft, padel, "en")).toMatchObject({
      ok: false,
      field: "level",
    });
  });

  it("refuses a half-picked window", () => {
    expect(
      gameEditPlan(saved, { ...saved, finishTime: "" }, football, "en"),
    ).toEqual({
      ok: false,
      field: "window",
      message: "Pick a day, a start time and a finish time",
    });
  });
});

describe("series section", () => {
  const withSeries = gameEditSectionsFor({
    format: "friendly_game",
    sport: "football",
    groupId: "g1",
    tournamentRounds: false,
    series: true,
  });

  it("reads the Game's Series into the draft", () => {
    const source = {
      name: null,
      windowStart: null,
      windowEnd: null,
      pricePerPlayerFils: null,
      playersAllowed: 4,
      sideSize: null,
      levelMinTenths: null,
      levelMaxTenths: null,
      roundCount: null,
      seasonId: null,
    };
    expect(
      gameEditDraftFrom({ ...source, series: { id: "sunday" } }).seriesId,
    ).toBe("sunday");
    expect(gameEditDraftFrom({ ...source, series: null }).seriesId).toBeNull();
    expect(gameEditDraftFrom(source).seriesId).toBeNull();
  });

  it("shows the section only when the caller says it applies", () => {
    expect(withSeries.series).toBe(true);
    expect(football.series).toBe(false);
  });

  it("sends exactly one series step when only the Series changes", () => {
    const draft = { ...saved, seriesId: "sunday" };
    expect(gameEditPlan(saved, draft, withSeries, "en")).toEqual({
      ok: true,
      steps: [{ kind: "series", seriesId: "sunday" }],
      changed: ["series"],
    });
  });

  it("sends nothing for a Series change while the section is off", () => {
    const draft = { ...saved, seriesId: "sunday" };
    expect(gameEditPlan(saved, draft, football, "en")).toEqual({
      ok: true,
      steps: [],
      changed: [],
    });
  });

  it("sends the series step beside a moved day, which needs no fix", () => {
    const draft = { ...saved, day: "2026-11-09", seriesId: "sunday" };
    const plan = gameEditPlan(saved, draft, withSeries, "en");
    expect(plan.ok && plan.steps.map((step) => step.kind)).toEqual([
      "window",
      "series",
    ]);
    expect(plan.ok && plan.steps[0]).not.toHaveProperty("seriesId");
  });

  it("says series added, changed or removed", () => {
    const attached = { ...saved, seriesId: "sunday" };
    expect(gameEditChangeNote(saved, attached, withSeries, "en")).toBe(
      "Series added",
    );
    expect(
      gameEditChangeNote(
        attached,
        { ...saved, seriesId: "friday" },
        withSeries,
        "en",
      ),
    ).toBe("Series changed");
    expect(gameEditChangeNote(attached, saved, withSeries, "en")).toBe(
      "Series removed",
    );
  });

  it("says them in Arabic", () => {
    const attached = { ...saved, seriesId: "sunday" };
    expect(gameEditChangeNote(saved, attached, withSeries, "ar")).toBe(
      "أُضيفت السلسلة",
    );
    expect(
      gameEditChangeNote(
        attached,
        { ...saved, seriesId: "friday" },
        withSeries,
        "ar",
      ),
    ).toBe("تغيّرت السلسلة");
    expect(gameEditChangeNote(attached, saved, withSeries, "ar")).toBe(
      "أُزيلت السلسلة",
    );
  });
});

describe("season fix", () => {
  it("flags the day leaving the linked Season in the change note", () => {
    const draft = { ...saved, day: "2027-02-01" };
    const fix = gameEditSeasonFix(draft, [s3, s4], NOW, "en");
    expect(fix?.moveLabel).toBe("Move to Season 4");
    expect(
      gameEditChangeNote(saved, draft, football, "en", {
        seasonNeedsFix: true,
      }),
    ).toBe("Day moved. Season needs a fix.");
  });

  it("clears once the link moves with the day", () => {
    const draft = { ...saved, day: "2027-02-01", seasonId: "s4" };
    expect(gameEditSeasonFix(draft, [s3, s4], NOW, "en")).toBeNull();
    expect(gameEditChangeNote(saved, draft, football, "en")).toBe(
      "Day moved, season changed",
    );
  });
});

describe("players and price copy", () => {
  it("describes the pitch and the subs", () => {
    expect(footballFormatNote(6, 12, "en")).toBe("6-a-side, 12 on the pitch");
    expect(footballFormatNote(6, 13, "en")).toBe(
      "6-a-side, 12 on the pitch, 1 sub",
    );
    expect(footballFormatNote(5, 14, "en")).toBe(
      "5-a-side, 10 on the pitch, 4 subs",
    );
  });

  it("counts who moves to the waiting list", () => {
    expect(playersCapWaitNote(12, 9, "en")).toBe(
      "Everyone who joined keeps their spot.",
    );
    expect(playersCapWaitNote(7, 9, "en")).toBe(
      "2 of the 9 joined move to the waiting list, latest to join first.",
    );
  });

  it("steps the side size through the allowed sizes", () => {
    expect(footballSideSizeStep(9, 1)).toBe(11);
    expect(footballSideSizeStep(11, 1)).toBeNull();
    expect(footballSideSizeStep(5, -1)).toBeNull();
    expect(footballSideSizeStep(6, -1)).toBe(5);
  });

  it("raises players allowed to two full sides when the side grows", () => {
    expect(playersAllowedForSideSize(12, 7)).toBe(14);
    expect(playersAllowedForSideSize(12, 5)).toBe(12);
    expect(playersAllowedForSideSize(null, 6)).toBe(12);
  });

  it("formats the duration and the venue line", () => {
    expect(windowDurationLabel("2026-11-02", "19:00", "20:30", "en")).toBe(
      "90 min",
    );
    expect(windowDurationLabel("2026-11-02", "19:00", "", "en")).toBeNull();
    expect(venueLockedLine("Karbabad Turf", "Pitch 2", "en")).toBe(
      "Karbabad Turf, Pitch 2. Venue can't change.",
    );
    expect(venueLockedLine("Karbabad Turf", null, "en")).toBe(
      "Karbabad Turf. Venue can't change.",
    );
  });
});

describe("Arabic copy", () => {
  it("writes the change note and the football note in Arabic", () => {
    expect(
      gameEditChangeNote(saved, { ...saved, seasonId: null }, football, "ar"),
    ).toBe("أُلغي ربط الموسم");
    expect(footballFormatNote(6, 13, "ar")).toBe(
      "6 ضد 6، 12 في الملعب، احتياط واحد",
    );
    expect(venueLockedLine("Karbabad Turf", null, "ar")).toBe(
      `${isolate("Karbabad Turf")}. لا يمكن تغيير النادي.`,
    );
    expect(venueLockedLine("Karbabad Turf", "Pitch 2", "ar")).toBe(
      `${isolate("Karbabad Turf")}، ${isolate("Pitch 2")}. لا يمكن تغيير النادي.`,
    );
  });
});

describe("tournament teams and courts", () => {
  const tournament = gameEditSectionsFor({
    format: "friendly_tournament",
    sport: "padel",
    groupId: "g1",
    tournamentRounds: true,
  });
  const before: GameEditDraft = {
    ...saved,
    playersAllowed: 16,
    sideSize: null,
    teamCount: 8,
    courtIds: ["c1", "c2"],
  };

  it("locks the team count once the draw is posted", () => {
    expect(
      gameEditSectionsFor({
        format: "friendly_tournament",
        sport: "padel",
        groupId: "g1",
        tournamentRounds: true,
        drawPosted: true,
      }),
    ).toMatchObject({ teams: false, courts: true });
  });

  it("plans a teams step and a courts step, courts compared as a set", () => {
    expect(
      gameEditChangedSections(
        before,
        { ...before, courtIds: ["c2", "c1"] },
        tournament,
      ),
    ).toEqual([]);
    const plan = gameEditPlan(
      before,
      { ...before, teamCount: 6, courtIds: ["c3", "c1"] },
      tournament,
      "en",
    );
    expect(plan).toMatchObject({
      ok: true,
      steps: [
        { kind: "teams", teamCount: 6 },
        { kind: "courts", courtIds: ["c1", "c3"] },
      ],
    });
  });

  it("names who moves to the waiting list", () => {
    expect(teamsCapWaitNote(6, 8, "en")).toBe(
      "2 of the 8 teams that joined move to the waiting list, latest to join first.",
    );
    expect(teamsCapWaitNote(8, 8, "en")).toBe(
      "Everyone who joined keeps their spot.",
    );
  });
});

describe("Social edit", () => {
  const social = gameEditSectionsFor({
    format: "friendly_tournament",
    sport: "padel",
    groupId: null,
    tournamentRounds: true,
  });
  const before: GameEditDraft = {
    ...saved,
    customName: "Autumn Cup",
    playersAllowed: 16,
    sideSize: null,
    venueId: "v1",
    courtId: "c1",
    teamCount: 8,
    courtIds: ["c1", "c2"],
    matchMinutes: 45,
  };

  it("reads a Social's own name and match length", () => {
    const draft = gameEditDraftFrom({
      name: "Autumn Cup",
      hasCustomName: false,
      format: "friendly_tournament",
      matchMinutes: 30,
      windowStart: null,
      windowEnd: null,
      pricePerPlayerFils: null,
      playersAllowed: 16,
      sideSize: null,
      levelMinTenths: null,
      levelMaxTenths: null,
      roundCount: null,
      seasonId: null,
    });
    expect(draft.customName).toBe("Autumn Cup");
    expect(draft.matchMinutes).toBe(30);
  });

  it("refuses to clear a Social's name", () => {
    expect(
      gameEditPlan(before, { ...before, customName: "  " }, social, "en"),
    ).toEqual({ ok: false, field: "name", message: "Name the Social" });
    expect(
      gameEditPlan(
        before,
        { ...before, customName: "Spring Cup" },
        social,
        "en",
      ),
    ).toMatchObject({
      ok: true,
      steps: [{ kind: "name", customName: "Spring Cup" }],
    });
  });

  it("moves the Courts with a new Venue in one place step", () => {
    const plan = gameEditPlan(
      before,
      { ...before, venueId: "v2", courtId: null, courtIds: ["d2", "d1"] },
      social,
      "en",
    );
    expect(plan).toMatchObject({
      ok: true,
      changed: ["place", "courts"],
      steps: [
        { kind: "place", venueId: "v2", courtId: null, courtIds: ["d1", "d2"] },
      ],
    });
  });

  it("moves to a new Venue with no Court named", () => {
    expect(
      gameEditPlan(
        before,
        { ...before, venueId: "v2", courtId: null, courtIds: [] },
        social,
        "en",
      ),
    ).toMatchObject({
      ok: true,
      changed: ["place", "courts"],
      steps: [{ kind: "place", venueId: "v2", courtId: null, courtIds: [] }],
    });
  });

  it("lets a Social name no Court at all", () => {
    expect(
      gameEditPlan(before, { ...before, courtIds: [] }, social, "en"),
    ).toMatchObject({
      ok: true,
      changed: ["courts"],
      steps: [{ kind: "courts", courtIds: [] }],
    });
  });

  it("plans a set, a changed and a cleared Game length", () => {
    expect(
      gameEditPlan(before, { ...before, matchMinutes: 30 }, social, "en"),
    ).toMatchObject({
      ok: true,
      steps: [{ kind: "matchLength", matchMinutes: 30 }],
    });
    expect(
      gameEditPlan(before, { ...before, matchMinutes: null }, social, "en"),
    ).toMatchObject({
      ok: true,
      changed: ["matchLength"],
      steps: [{ kind: "matchLength", matchMinutes: null }],
    });
    expect(
      gameEditPlan(
        { ...before, matchMinutes: null },
        { ...before, matchMinutes: 20 },
        social,
        "en",
      ),
    ).toMatchObject({
      ok: true,
      steps: [{ kind: "matchLength", matchMinutes: 20 }],
    });
    expect(
      gameEditChangedSections(
        { ...before, matchMinutes: null },
        { ...before, matchMinutes: null },
        social,
      ),
    ).toEqual([]);
  });

  it("locks the Venue and the teams after the draw, and keeps the Game length open", () => {
    const afterDraw = gameEditSectionsFor({
      format: "friendly_tournament",
      sport: "padel",
      groupId: null,
      tournamentRounds: true,
      drawPosted: true,
    });
    expect(afterDraw).toMatchObject({
      name: true,
      place: false,
      teams: false,
      matchLength: true,
      courts: true,
    });
    expect(
      gameEditPlan(before, { ...before, matchMinutes: 20 }, afterDraw, "en"),
    ).toMatchObject({
      ok: true,
      steps: [{ kind: "matchLength", matchMinutes: 20 }],
    });
  });

  it("shows the Game length on an Americano, before and after its Rounds are made", () => {
    for (const drawPosted of [false, true]) {
      expect(
        gameEditSectionsFor({
          format: "friendly_tournament",
          sport: "padel",
          groupId: null,
          tournamentRounds: false,
          americano: true,
          drawPosted,
        }).matchLength,
      ).toBe(true);
    }
  });

  it("has no Game length on a Friendly game", () => {
    expect(
      gameEditSectionsFor({
        format: "friendly_game",
        sport: "padel",
        groupId: null,
        tournamentRounds: false,
      }).matchLength,
    ).toBe(false);
  });

  it("has no Game length on King of the court, before or after its Starting courts", () => {
    for (const drawPosted of [false, true]) {
      expect(
        gameEditSectionsFor({
          format: "friendly_tournament",
          sport: "padel",
          groupId: null,
          tournamentRounds: false,
          king: true,
          drawPosted,
        }).matchLength,
      ).toBe(false);
    }
  });

  it("counts an Americano in players, in fours, never under the players in", () => {
    const americano = gameEditSectionsFor({
      format: "friendly_tournament",
      sport: "padel",
      groupId: null,
      tournamentRounds: false,
      americano: true,
    });
    expect(americano).toMatchObject({ teams: false, players: true });
    expect(
      gameEditPlan(before, { ...before, playersAllowed: 12 }, americano, "en"),
    ).toMatchObject({
      ok: true,
      steps: [{ kind: "players", playersAllowed: 12 }],
    });
    expect(americanoPlayersEditStep(12, 1, 0)).toBe(16);
    expect(americanoPlayersEditStep(12, -1, 0)).toBe(8);
    expect(americanoPlayersEditStep(12, -1, 9)).toBeNull();
    expect(americanoPlayersEditStep(8, -1, 0)).toBeNull();
    expect(americanoPlayersEditStep(24, 1, 0)).toBeNull();
  });
});
