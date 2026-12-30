import { describe, expect, it } from "vitest";

import { challengeLevelTap, type ChallengePlayedTeam } from "./challenge-form";
import {
  initialRequestForm,
  requestDayOptions,
  requestFormatOptions,
  requestFormInput,
  requestFormProblems,
  requestFormTeam,
  requestFormWithTeam,
  requestLevelChips,
  requestNudgeView,
  requestRematchDefaults,
  requestReviewView,
  requestStartsAt,
  requestTeamChoices,
  requestTimeOptions,
  requestVenueChoices,
  type RequestFormOptions,
  type RequestFormState,
  type RequestFormTeam,
} from "./challenge-request-form";

const NOW = new Date("2026-12-10T09:00:00.000Z");

const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
const GALALI = { id: "galali", name: "Galali Soccer Complex", city: null };
const SEEF_PADEL = { id: "seef-padel", name: "Seef Padel", city: "Seef" };

const LIONS: ChallengePlayedTeam = {
  id: "lions",
  displayName: "Karbabad Lions",
  teamLevel: { tenths: 28 },
  lastGame: { sideSize: 7, venueId: "arad" },
};

function footballTeam(
  overrides: Partial<RequestFormTeam> = {},
): RequestFormTeam {
  return {
    id: "gooz",
    displayName: "Gooz FC",
    sport: "football",
    rosterCount: 14,
    teamLevel: { tenths: 32, level: "3.2", band: "C", ovr: 68 },
    members: [
      { name: "Hassan Haji", isViewer: true },
      { name: "Yousif Kadhem" },
    ],
    playedTeams: [],
    liveCount: 0,
    canRequest: true,
    ...overrides,
  };
}

const PAIR: RequestFormTeam = {
  id: "seef",
  displayName: "Seef Duo",
  sport: "padel",
  rosterCount: 2,
  teamLevel: { tenths: 38, level: "3.8", band: "C+" },
  members: [{ name: "Khalid Janahi" }, { name: "Hassan Haji", isViewer: true }],
  playedTeams: [],
  liveCount: 0,
  canRequest: true,
};

function formOptions(
  overrides: Partial<RequestFormOptions> = {},
): RequestFormOptions {
  return {
    teams: [footballTeam(), PAIR],
    venues: { football: [ARAD, GALALI], padel: [SEEF_PADEL] },
    defaultDurationMinutes: { padel: 90, football: 60 },
    liveCap: 3,
    minLeadHours: 24,
    maxDaysAhead: 30,
    ...overrides,
  };
}

function filled(overrides: Partial<RequestFormState> = {}): RequestFormState {
  return {
    sport: "football",
    teamId: "gooz",
    sideSize: 7,
    venueId: "arad",
    date: "2026-12-14",
    time: 21 * 60,
    levelMin: "none",
    levelMax: "none",
    note: "",
    nudgeTeamId: null,
    ...overrides,
  };
}

describe("initialRequestForm", () => {
  it("opens on the only Team of the sport, with the day and the time left to pick", () => {
    expect(initialRequestForm(formOptions(), { sport: "football" })).toEqual({
      sport: "football",
      teamId: "gooz",
      sideSize: null,
      venueId: null,
      date: null,
      time: null,
      levelMin: "none",
      levelMax: "none",
      note: "",
      nudgeTeamId: null,
    });
  });

  it("picks the only Format the Roster can field and the only Venue of the sport", () => {
    const options = formOptions({
      teams: [footballTeam({ rosterCount: 5 })],
      venues: { football: [ARAD], padel: [] },
    });
    expect(initialRequestForm(options, { sport: "football" })).toMatchObject({
      teamId: "gooz",
      sideSize: 5,
      venueId: "arad",
    });
    expect(initialRequestForm(formOptions(), { sport: "padel" })).toMatchObject(
      { sport: "padel", teamId: "seef", sideSize: null, venueId: "seef-padel" },
    );
  });

  it("leaves the Team open when the sport has several, or none", () => {
    const two = formOptions({
      teams: [footballTeam(), footballTeam({ id: "lions-fc" })],
    });
    expect(initialRequestForm(two, { sport: "football" }).teamId).toBeNull();
    expect(
      initialRequestForm(formOptions({ teams: [PAIR] }), { sport: "football" }),
    ).toMatchObject({ sport: "football", teamId: null });
  });

  it("follows the Team a link names, its sport included", () => {
    const two = formOptions({
      teams: [footballTeam(), footballTeam({ id: "lions-fc" }), PAIR],
    });
    expect(
      initialRequestForm(two, { sport: "football", teamId: "lions-fc" }).teamId,
    ).toBe("lions-fc");
    expect(
      initialRequestForm(two, { sport: "football", teamId: "seef" }),
    ).toMatchObject({ sport: "padel", teamId: "seef", venueId: "seef-padel" });
    expect(
      initialRequestForm(two, { sport: "football", teamId: "gone" }).teamId,
    ).toBeNull();
  });

  it("fills a Rematch in from the Team played", () => {
    const options = formOptions({
      teams: [footballTeam({ playedTeams: [LIONS] })],
    });
    expect(
      initialRequestForm(options, {
        sport: "football",
        teamId: "gooz",
        rematchTeamId: "lions",
      }),
    ).toEqual({
      sport: "football",
      teamId: "gooz",
      sideSize: 7,
      venueId: "arad",
      date: null,
      time: null,
      levelMin: "C-",
      levelMax: "C+",
      note: "",
      nudgeTeamId: "lions",
    });
    expect(
      initialRequestForm(options, {
        sport: "football",
        rematchTeamId: "never-played",
      }).nudgeTeamId,
    ).toBeNull();
  });

  it("falls back to what the Team can field when the last Game no longer fits", () => {
    const options = formOptions({
      teams: [footballTeam({ rosterCount: 5, playedTeams: [LIONS] })],
      venues: { football: [GALALI], padel: [] },
    });
    expect(
      initialRequestForm(options, {
        sport: "football",
        rematchTeamId: "lions",
      }),
    ).toMatchObject({ sideSize: 5, venueId: "galali", nudgeTeamId: "lions" });
  });
});

describe("requestRematchDefaults", () => {
  it("takes the last Game's Format and Venue and a Level around the opponent", () => {
    expect(
      requestRematchDefaults(footballTeam(), LIONS, ["arad", "galali"]),
    ).toEqual({
      sideSize: 7,
      venueId: "arad",
      levelMin: "C-",
      levelMax: "C+",
      nudgeTeamId: "lions",
    });
    expect(
      requestRematchDefaults(footballTeam({ rosterCount: 6 }), LIONS, [
        "galali",
      ]),
    ).toMatchObject({ sideSize: null, venueId: null, nudgeTeamId: "lions" });
  });
});

describe("requestFormWithTeam", () => {
  const options = formOptions({
    teams: [
      footballTeam({ playedTeams: [LIONS] }),
      footballTeam({ id: "five", rosterCount: 5 }),
      footballTeam({ id: "six", rosterCount: 6 }),
      PAIR,
    ],
  });
  const state = filled({
    levelMin: "C",
    levelMax: "B-",
    note: "We bring bibs.",
    nudgeTeamId: "lions",
  });

  it("keeps the Venue, the time, the Level and the line, and drops the Rematch", () => {
    expect(requestFormWithTeam(state, options, "five")).toEqual({
      ...state,
      teamId: "five",
      sideSize: 5,
      nudgeTeamId: null,
    });
  });

  it("keeps a Format the new Roster can field, and clears one it cannot", () => {
    expect(
      requestFormWithTeam({ ...state, sideSize: 6 }, options, "six").sideSize,
    ).toBe(6);
    expect(requestFormWithTeam(state, options, "six").sideSize).toBeNull();
  });

  it("ignores the same Team, a Team of another sport and one that is not listed", () => {
    expect(requestFormWithTeam(state, options, "gooz")).toBe(state);
    expect(requestFormWithTeam(state, options, "seef")).toBe(state);
    expect(requestFormWithTeam(state, options, "gone")).toBe(state);
  });
});

describe("requestFormTeam", () => {
  it("finds the picked Team", () => {
    expect(requestFormTeam(filled(), formOptions())?.displayName).toBe(
      "Gooz FC",
    );
    expect(requestFormTeam(filled({ teamId: null }), formOptions())).toBeNull();
  });
});

describe("requestTeamChoices", () => {
  it("lists the Teams of the sport with their open requests", () => {
    const options = formOptions({
      teams: [
        footballTeam({ liveCount: 2 }),
        footballTeam({
          id: "lions-fc",
          displayName: "Lions FC",
          liveCount: 3,
          canRequest: false,
        }),
        PAIR,
      ],
    });
    expect(requestTeamChoices(filled(), options, "en")).toEqual([
      {
        value: "gooz",
        title: "Gooz FC",
        detail: "Football, OVR 68. 14 on the roster",
        line: "2 of 3 requests open",
        selected: true,
        disabled: false,
        accessibilityLabel:
          "Gooz FC, Football, OVR 68. 14 on the roster, 2 of 3 requests open",
      },
      {
        value: "lions-fc",
        title: "Lions FC",
        detail: "Football, OVR 68. 14 on the roster",
        line: "This team has 3 requests open. Withdraw one to ask again.",
        selected: false,
        disabled: true,
        accessibilityLabel:
          "Lions FC, Football, OVR 68. 14 on the roster, This team has 3 requests open. Withdraw one to ask again.",
      },
    ]);
  });

  it("reads a pair with nothing open", () => {
    expect(
      requestTeamChoices(
        filled({ sport: "padel", teamId: null }),
        formOptions(),
        "en",
      ),
    ).toEqual([
      {
        value: "seef",
        title: "Seef Duo",
        detail: "Padel, C+, you and Khalid J",
        line: null,
        selected: false,
        disabled: false,
        accessibilityLabel: "Seef Duo, Padel, C+, you and Khalid J",
      },
    ]);
  });
});

describe("requestFormatOptions", () => {
  it("offers the Formats of a football Team, the ones its Roster cannot field disabled", () => {
    const options = formOptions({
      teams: [footballTeam({ rosterCount: 6 })],
    });
    expect(
      requestFormatOptions(filled({ sideSize: 6 }), options, "en").map(
        (option) => [
          option.value,
          option.label,
          option.disabled,
          option.selected,
        ],
      ),
    ).toEqual([
      [5, "5-a-side", false, false],
      [6, "6-a-side", false, true],
      [7, "7-a-side", true, false],
    ]);
  });

  it("has none on padel, or before a Team is picked", () => {
    expect(
      requestFormatOptions(
        filled({ sport: "padel", teamId: "seef" }),
        formOptions(),
        "en",
      ),
    ).toEqual([]);
    expect(
      requestFormatOptions(filled({ teamId: null }), formOptions(), "en"),
    ).toEqual([]);
  });
});

describe("requestVenueChoices", () => {
  it("lists the Venues of the sport, the city when it has one", () => {
    expect(requestVenueChoices(filled(), formOptions())).toEqual([
      {
        value: "arad",
        label: "Arad Fort Pitch",
        detail: "Arad",
        selected: true,
      },
      {
        value: "galali",
        label: "Galali Soccer Complex",
        detail: null,
        selected: false,
      },
    ]);
  });
});

describe("requestDayOptions", () => {
  it("runs from the first day Temba can still book to thirty days out", () => {
    const days = requestDayOptions(filled(), formOptions(), NOW, "en");
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({
      value: "2026-12-11",
      label: "Fri 11 Dec",
      accessibilityLabel: "Friday 11 Dec",
      selected: false,
    });
    expect(days.at(-1)).toMatchObject({
      value: "2027-01-09",
      label: "Sat 9 Jan",
    });
    expect(days.filter((day) => day.selected).map((day) => day.value)).toEqual([
      "2026-12-14",
    ]);
  });

  it("skips tomorrow once its last start is under a day away", () => {
    const lateEvening = new Date("2026-12-10T20:30:00.000Z");
    expect(
      requestDayOptions(filled(), formOptions(), lateEvening, "en")[0]?.value,
    ).toBe("2026-12-12");
  });
});

describe("requestTimeOptions", () => {
  const enabled = (date: string | null) =>
    requestTimeOptions(filled({ date }), formOptions(), NOW, "en")
      .filter((option) => !option.disabled)
      .map((option) => option.label);

  it("offers every half hour from 6:00 AM to 11:00 PM", () => {
    const times = requestTimeOptions(filled(), formOptions(), NOW, "en");
    expect(times).toHaveLength(35);
    expect(times[0]).toEqual({
      value: 360,
      label: "6:00 AM",
      disabled: false,
      selected: false,
    });
    expect(times.find((option) => option.selected)).toMatchObject({
      value: 1260,
      label: "9:00 PM",
    });
    expect(enabled(null)).toHaveLength(35);
  });

  it("disables the starts under a day away, and the ones past thirty days", () => {
    expect(enabled("2026-12-11")[0]).toBe("12:00 PM");
    expect(enabled("2026-12-11").at(-1)).toBe("11:00 PM");
    expect(enabled("2027-01-09")[0]).toBe("6:00 AM");
    expect(enabled("2027-01-09").at(-1)).toBe("12:00 PM");
  });
});

describe("requestStartsAt", () => {
  it("reads the day and the start in the product timezone", () => {
    expect(requestStartsAt(filled())).toEqual(
      new Date("2026-12-14T18:00:00.000Z"),
    );
    expect(requestStartsAt(filled({ time: null }))).toBeNull();
    expect(requestStartsAt(filled({ date: null }))).toBeNull();
  });
});

describe("requestLevelChips", () => {
  it("lays six bands around the Team Level, as OVR spans on football", () => {
    const state = { ...filled(), ...challengeLevelTap(filled(), "C") };
    const chips = requestLevelChips(state, formOptions(), "en");
    expect(chips.map((chip) => chip.value)).toEqual([
      "D+",
      "C-",
      "C",
      "C+",
      "B-",
      "B",
    ]);
    expect(
      chips.filter((chip) => chip.selected).map((chip) => chip.value),
    ).toEqual(["C"]);
    expect(chips[2]?.accessibilityLabel).toMatch(/^OVR \d+ to \d+$/);
  });

  it("reads the bands themselves on padel", () => {
    const chips = requestLevelChips(
      filled({ sport: "padel", teamId: "seef" }),
      formOptions(),
      "en",
    );
    expect(chips.map((chip) => chip.label)).toEqual(
      chips.map((chip) => chip.value),
    );
  });
});

describe("requestNudgeView", () => {
  const options = formOptions({
    teams: [footballTeam({ playedTeams: [LIONS] })],
  });

  it("asks about a Rematch once the Team has played someone", () => {
    expect(requestNudgeView(filled(), options, "en")).toMatchObject({
      before: "Also send it straight to a team you've played? ",
      teamName: "Karbabad Lions",
      after: " get a nudge once it is posted, and it stays on the board.",
      on: false,
      selected: null,
      firstTeamId: "lions",
      options: [{ value: "lions", label: "Karbabad Lions" }],
    });
    expect(
      requestNudgeView(filled({ nudgeTeamId: "lions" }), options, "en"),
    ).toMatchObject({ on: true, selected: "lions" });
  });

  it("is absent when the Team has played nobody, or none is picked", () => {
    expect(requestNudgeView(filled(), formOptions(), "en")).toBeNull();
    expect(
      requestNudgeView(filled({ teamId: null }), options, "en"),
    ).toBeNull();
  });
});

describe("requestFormProblems", () => {
  const problems = (
    state: RequestFormState,
    options: RequestFormOptions = formOptions(),
  ) => requestFormProblems(state, options, NOW, "en");

  it("has none for a request Temba can take", () => {
    expect(problems(filled())).toEqual({});
    expect(
      problems(
        filled({
          sport: "padel",
          teamId: "seef",
          sideSize: null,
          venueId: "seef-padel",
        }),
      ),
    ).toEqual({});
  });

  it("asks for a Team first, in the sport's word", () => {
    expect(problems(filled({ teamId: null }))).toEqual({ team: "Pick a team" });
    expect(problems(filled({ sport: "padel", teamId: null }))).toEqual({
      team: "Pick a pair",
    });
    expect(problems(filled({ sport: "padel" }))).toEqual({
      team: "Pick a pair",
    });
  });

  it("asks for the Format, the Venue and the time still missing", () => {
    expect(
      problems(filled({ sideSize: null, venueId: null, date: null })),
    ).toEqual({
      format: "Pick a Format: 5, 6 or 7-a-side",
      venue: "Pick a venue",
      when: "Pick a day and a time",
    });
    expect(problems(filled({ venueId: "seef-padel" })).venue).toBe(
      "Pick a venue",
    );
  });

  it("refuses a Format the Roster cannot field", () => {
    const options = formOptions({ teams: [footballTeam({ rosterCount: 6 })] });
    expect(problems(filled(), options).format).toBe(
      "7-a-side needs that many on the Roster. Yours has 6.",
    );
  });

  it("holds a start to a day ahead and thirty days out", () => {
    expect(problems(filled({ date: "2026-12-11", time: 11 * 60 }))).toEqual({
      when: "Pick a start at least a day ahead, so Temba can book it",
    });
    expect(problems(filled({ date: "2026-12-11", time: 12 * 60 }))).toEqual({});
    expect(problems(filled({ date: "2027-01-09", time: 13 * 60 }))).toEqual({
      when: "Pick a start within 30 days",
    });
  });

  it("stops a Team at the cap", () => {
    const options = formOptions({
      teams: [footballTeam({ liveCount: 3, canRequest: false })],
    });
    expect(problems(filled(), options)).toEqual({
      team: "This team has 3 requests open. Withdraw one to ask again.",
    });
  });

  it("refuses a Level wanted upside down and a line too long", () => {
    expect(
      problems(filled({ levelMin: "B", levelMax: "C", note: "x".repeat(141) })),
    ).toEqual({
      level: "Minimum Level cannot be greater than Maximum Level",
      note: "Keep the line to 140 characters",
    });
  });

  it("reads in Arabic", () => {
    expect(
      requestFormProblems(filled({ teamId: null }), formOptions(), NOW, "ar"),
    ).toEqual({ team: "اختر فريقًا" });
  });
});

describe("requestFormInput", () => {
  it("is null while the Team, the Venue or the start is missing", () => {
    expect(requestFormInput(filled({ teamId: null }))).toBeNull();
    expect(requestFormInput(filled({ venueId: null }))).toBeNull();
    expect(requestFormInput(filled({ time: null }))).toBeNull();
  });

  it("sends only what was picked", () => {
    expect(requestFormInput(filled())).toEqual({
      teamId: "gooz",
      sideSize: 7,
      venueId: "arad",
      startsAt: new Date("2026-12-14T18:00:00.000Z"),
    });
  });

  it("carries the Level wanted in tenths, the trimmed line and the Rematch", () => {
    expect(
      requestFormInput(
        filled({
          levelMin: "C-",
          levelMax: "C+",
          note: "  We bring bibs.  ",
          nudgeTeamId: "lions",
        }),
      ),
    ).toEqual({
      teamId: "gooz",
      sideSize: 7,
      levelMinTenths: 21,
      levelMaxTenths: 41,
      venueId: "arad",
      startsAt: new Date("2026-12-14T18:00:00.000Z"),
      note: "We bring bibs.",
      nudgeTeamId: "lions",
    });
  });

  it("sends no Format for a pair", () => {
    expect(
      requestFormInput(
        filled({
          sport: "padel",
          teamId: "seef",
          sideSize: 7,
          venueId: "seef-padel",
        }),
      ),
    ).toEqual({
      teamId: "seef",
      venueId: "seef-padel",
      startsAt: new Date("2026-12-14T18:00:00.000Z"),
    });
  });
});

describe("requestReviewView", () => {
  it("reads the request back row by row, then what Temba does next", () => {
    const options = formOptions({
      teams: [footballTeam({ playedTeams: [LIONS] })],
    });
    const state = filled({
      levelMin: "C-",
      levelMax: "C+",
      note: " We bring bibs. ",
      nudgeTeamId: "lions",
    });
    expect(requestReviewView(state, options, "en")).toEqual({
      rows: [
        { key: "team", label: "Team", value: "Gooz FC" },
        { key: "format", label: "Format", value: "7-a-side" },
        { key: "venue", label: "Venue", value: "Arad Fort Pitch" },
        { key: "when", label: "When", value: "Mon 14 Dec, 9:00 PM, 60 min" },
        { key: "level", label: "Level wanted", value: "OVR 58 to 75" },
        { key: "note", label: "Your line", value: "We bring bibs." },
        {
          key: "rematch",
          label: "Rematch",
          value: "Karbabad Lions get a nudge once it is on the board",
        },
        {
          key: "next",
          label: "Next",
          value:
            "Temba agrees or suggests another time, books the field, then posts it. The first team to accept plays you.",
        },
      ],
    });
  });

  it("says pair and court for padel, with no Format, line or Rematch", () => {
    const view = requestReviewView(
      filled({
        sport: "padel",
        teamId: "seef",
        sideSize: null,
        venueId: "seef-padel",
      }),
      formOptions(),
      "en",
    );
    expect(view.rows.map((row) => [row.key, row.label, row.value])).toEqual([
      ["team", "Pair", "Seef Duo"],
      ["venue", "Venue", "Seef Padel"],
      ["when", "When", "Mon 14 Dec, 9:00 PM, 90 min"],
      ["level", "Level wanted", "Any level"],
      [
        "next",
        "Next",
        "Temba agrees or suggests another time, books the court, then posts it. The first pair to accept plays you.",
      ],
    ]);
  });
});
