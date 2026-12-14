import { describe, expect, it } from "vitest";

import {
  acceptCtaLabel,
  acceptDraftHasExtras,
  acceptPickCourt,
  acceptPickSlot,
  acceptProposeLabel,
  acceptSlotCells,
  acceptTeamCards,
  acceptTimeHint,
  acceptToldLine,
  acceptVenueIsElsewhere,
  acceptVenueRows,
  acceptPickDay,
  acceptPickVenue,
  acceptSlotDays,
  acceptTeamToPropose,
  acceptVenueChips,
  initialAcceptDraft,
  postedAcceptView,
  validateAcceptDraft,
  type AcceptOptions,
  type PostedAcceptInput,
} from "./challenge-accept";

const friday = new Date("2026-11-13T16:00:00Z");
const fridayLate = new Date("2026-11-13T17:30:00Z");
const saturday = new Date("2026-11-14T16:00:00Z");

function options(overrides: Partial<AcceptOptions> = {}): AcceptOptions {
  return {
    posterTeam: { displayName: "Seef Smashers" },
    teams: [
      { id: "riffa", displayName: "Riffa Rackets", pendingProposal: null },
    ],
    venues: [
      {
        id: "central",
        name: "Padel Central",
        preferred: true,
        courts: [{ id: "c1", name: "Court 1" }],
      },
      { id: "atlas", name: "Atlas Padel", preferred: false, courts: [] },
    ],
    slots: [friday, fridayLate, saturday],
    ...overrides,
  };
}

describe("the Accept sheet", () => {
  it("reads its CTA from the catalog with the posting Team's name", () => {
    expect(acceptCtaLabel(options(), "en")).toBe(
      "Send proposal to Seef Smashers",
    );
    expect(acceptCtaLabel(options(), "ar")).toContain("أرسل العرض إلى");
  });

  it("starts on the first Team, the first preferred Venue and the first day, with no time picked", () => {
    const draft = initialAcceptDraft(options());
    expect(draft).toEqual({
      teamId: "riffa",
      venueId: "central",
      courtId: null,
      dayKey: "2026-11-13",
      startsAt: null,
      price: "",
    });
    expect(acceptSlotDays(options(), "en").map((day) => day.key)).toEqual([
      "2026-11-13",
      "2026-11-14",
    ]);
    expect(acceptVenueChips(options(), "en")[0]).toMatchObject({
      label: "Padel Central",
      accessibilityLabel: "Padel Central, preferred",
    });
  });

  it("prefills a Team's pending Proposal, which the sheet then changes", () => {
    const pending = options({
      teams: [
        {
          id: "riffa",
          displayName: "Riffa Rackets",
          pendingProposal: {
            id: "p1",
            venueId: "central",
            courtId: "c1",
            startsAt: saturday,
            pricePerPlayerFils: 1500,
          },
        },
      ],
    });
    const draft = initialAcceptDraft(pending);
    expect(draft).toMatchObject({
      dayKey: "2026-11-14",
      startsAt: saturday,
      courtId: "c1",
      price: "1.500",
    });
    expect(validateAcceptDraft(draft, pending, "en")).toEqual({
      ok: true,
      proposalId: "p1",
      value: {
        teamId: "riffa",
        venueId: "central",
        courtId: "c1",
        startsAt: saturday,
        pricePerPlayerFils: 1500,
      },
    });
  });

  it("clears a Court with its Venue and a start with its day, and asks for what is missing", () => {
    let draft = initialAcceptDraft(options());
    draft = acceptPickCourt(draft, "c1");
    expect(draft.courtId).toBe("c1");
    expect(acceptPickCourt(draft, "c1").courtId).toBeNull();
    draft = { ...draft, startsAt: friday };
    expect(acceptPickVenue(draft, "atlas").courtId).toBeNull();
    expect(acceptPickDay(draft, "2026-11-14").startsAt).toBeNull();
    expect(
      validateAcceptDraft(
        { ...draft, startsAt: null, price: "-1" },
        options(),
        "en",
      ),
    ).toEqual({
      ok: false,
      errors: { slot: "Pick a time", price: expect.any(String) },
    });
  });

  it("opens Accept on the first eligible Team that has not proposed here yet", () => {
    const teams = [{ id: "a" }, { id: "b" }];
    expect(acceptTeamToPropose(teams, [{ team: { id: "a" } }])).toEqual({
      id: "b",
    });
    expect(
      acceptTeamToPropose(teams, [
        { team: { id: "a" } },
        { team: { id: "b" } },
      ]),
    ).toBeNull();
  });
});

describe("the Accept sheet as designed", () => {
  const thursday = new Date("2026-11-12T17:00:00Z");
  const designed = options({
    days: ["tue", "thu"],
    timings: ["evening"],
    slots: [saturday, thursday, friday],
    teams: [
      {
        id: "riffa",
        displayName: "Seef Smashers",
        face: {
          id: "riffa",
          displayName: "Seef Smashers",
          sport: "padel",
          rosterCount: 2,
          teamLevel: { band: "C+" },
          members: [
            { name: "Sara Khalifa", isViewer: true },
            { name: "Ali Mansoor", isViewer: false },
          ],
        },
        pendingProposal: null,
      },
    ],
  });

  it("draws each Team card with its sport, Team Level and players", () => {
    expect(acceptTeamCards(designed, "en")).toEqual([
      expect.objectContaining({
        title: "Seef Smashers",
        initials: "SS",
        line: "Padel, C+, you and Ali M",
      }),
    ]);
    expect(acceptToldLine(designed, "riffa", "en")).toBe(
      "Ali M is told when you propose, and again if they confirm.",
    );
  });

  it("lists preferred Venues first and the rest behind Somewhere else", () => {
    const venues = acceptVenueRows(designed, "en");
    expect(venues.hint).toBe("their preferred first");
    expect(venues.rows).toEqual([
      { value: "central", label: "Padel Central", hint: "their first" },
    ]);
    expect(venues.elsewhere).toMatchObject({
      label: "Somewhere else",
      hint: "you suggest",
      venues: [{ value: "atlas", label: "Atlas Padel" }],
    });
    expect(acceptVenueIsElsewhere(designed, "atlas")).toBe(true);
    expect(acceptVenueIsElsewhere(designed, "central")).toBe(false);
  });

  it("hints the Challenge's days and timings, and lays slots out soonest first", () => {
    expect(acceptTimeHint(designed, "en")).toBe("Tue or Thu evenings");
    expect(acceptTimeHint(options(), "en")).toBe("Any day, any time");
    expect(acceptSlotCells(designed, "en")[0]).toMatchObject({
      time: "8:00 PM",
      day: "Thu 12",
    });
  });

  it("names the time and Venue on the send button once both are picked", () => {
    const draft = initialAcceptDraft(designed);
    expect(acceptProposeLabel(draft, designed, "en")).toBe("Propose");
    const picked = acceptPickSlot(draft, designed, thursday);
    expect(picked.dayKey).not.toBeNull();
    expect(acceptProposeLabel(picked, designed, "en")).toBe(
      "Propose Thu 12, 8:00 PM at Padel Central",
    );
    expect(acceptDraftHasExtras(picked)).toBe(false);
    expect(acceptDraftHasExtras(acceptPickCourt(picked, "c1"))).toBe(true);
  });
});

describe("the Accept sheet of a Challenge Temba posted", () => {
  function postedChallenge(
    overrides: Partial<PostedAcceptInput> = {},
  ): PostedAcceptInput {
    return {
      sport: "football",
      sideSize: 7,
      team: { displayName: "Gooz FC" },
      posted: {
        venue: { id: "arad", name: "Arad Fort Pitch", city: "Arad" },
        court: { id: "p2", name: "Pitch 2" },
        startsAt: new Date("2026-11-13T18:00:00Z"),
        pricePerPlayerFils: 1500,
      },
      viewer: { eligibleTeams: [{ id: "hidd", displayName: "Hidd United" }] },
      ...overrides,
    };
  }

  it("is null on a Challenge that takes Proposals", () => {
    expect(postedAcceptView(postedChallenge({ posted: null }), "en")).toBe(
      null,
    );
    expect(postedAcceptView(postedChallenge({ posted: undefined }), "en")).toBe(
      null,
    );
  });

  it("reads the terms Temba set and accepts with the viewer's one Team", () => {
    expect(postedAcceptView(postedChallenge(), "en")).toEqual({
      title: "Play Gooz FC?",
      description:
        "The game is created with both teams on it. It counts for Temba Level once someone from each team confirms the score.",
      terms: [
        { key: "when", label: "When", value: "Fri 13 Nov, 9:00 PM" },
        { key: "venue", label: "Venue", value: "Arad Fort Pitch, Pitch 2" },
        { key: "format", label: "Format", value: "7-a-side" },
        { key: "price", label: "Price", value: "1.500 BD each" },
      ],
      teamLabel: "Your team",
      teams: [{ value: "hidd", label: "Hidd United" }],
      defaultTeamId: "hidd",
      pickTeam: false,
      confirmLabel: "Accept, make it a game",
      toast: "It's a game",
      blocked: null,
      noTeam: null,
    });
  });

  it("asks which Team when more than one may accept, starting on the first", () => {
    const view = postedAcceptView(
      postedChallenge({
        viewer: {
          eligibleTeams: [
            { id: "hidd", displayName: "Hidd United" },
            { id: "budaiya", displayName: "Budaiya Boys" },
          ],
        },
      }),
      "en",
    );
    expect(view).toMatchObject({
      pickTeam: true,
      defaultTeamId: "hidd",
      teams: [
        { value: "hidd", label: "Hidd United" },
        { value: "budaiya", label: "Budaiya Boys" },
      ],
      noTeam: null,
    });
  });

  it("says what is missing and where to create it when the viewer has no Team of the sport", () => {
    const noTeam = {
      line: "You need a football team to accept",
      actionLabel: "Create a team",
      target: { kind: "team_new" },
    };
    expect(
      postedAcceptView(
        postedChallenge({
          viewer: { eligibleTeams: [], ineligibleReason: "no_team" },
        }),
        "en",
      ),
    ).toMatchObject({
      teams: [],
      defaultTeamId: null,
      pickTeam: false,
      blocked: null,
      noTeam,
    });
  });

  it("says a Challenge that closed is no longer open, and offers no Team to create", () => {
    for (const viewer of [
      { eligibleTeams: [] },
      { eligibleTeams: [], ineligibleReason: null },
    ]) {
      expect(postedAcceptView(postedChallenge({ viewer }), "en")).toMatchObject(
        {
          teams: [],
          defaultTeamId: null,
          blocked: "This challenge is no longer open",
          noTeam: null,
        },
      );
    }
  });

  it("says why when the viewer's Team may not accept, with nothing to create", () => {
    const blocked = (
      ineligibleReason: NonNullable<
        PostedAcceptInput["viewer"]["ineligibleReason"]
      >,
    ) =>
      postedAcceptView(
        postedChallenge({ viewer: { eligibleTeams: [], ineligibleReason } }),
        "en",
      );

    expect(blocked("roster_short")).toMatchObject({
      teams: [],
      defaultTeamId: null,
      blocked: "Your Roster is short for 7-a-side",
      noTeam: null,
    });
    expect(blocked("level_outside")?.blocked).toBe(
      "Your Team Level is outside the level wanted",
    );
    expect(blocked("shares_member")?.blocked).toBe(
      "Your Team shares a player with this one",
    );
    expect(blocked("own")?.blocked).toBe("Your Team's challenge");
    expect(
      postedAcceptView(
        postedChallenge({
          viewer: {
            eligibleTeams: [{ id: "hidd", displayName: "Hidd United" }],
            ineligibleReason: null,
          },
        }),
        "en",
      ),
    ).toMatchObject({ blocked: null, noTeam: null });
  });

  it("says pair on padel, with no Format, Court or price to list", () => {
    const base = postedChallenge();
    const view = postedAcceptView(
      postedChallenge({
        sport: "padel",
        sideSize: null,
        team: { displayName: "Riffa Rackets" },
        posted: base.posted && {
          ...base.posted,
          venue: { id: "ppr", name: "Padel Point Riffa", city: null },
          court: null,
          pricePerPlayerFils: null,
        },
        viewer: { eligibleTeams: [], ineligibleReason: "no_team" },
      }),
      "en",
    );
    expect(view).toMatchObject({
      title: "Play Riffa Rackets?",
      description: "The game is created with both pairs on it.",
      terms: [
        { key: "when", label: "When", value: "Fri 13 Nov, 9:00 PM" },
        { key: "venue", label: "Venue", value: "Padel Point Riffa" },
      ],
      teamLabel: "Your pair",
      noTeam: {
        line: "You need a padel pair to accept",
        actionLabel: "Create a pair",
        target: { kind: "team_new" },
      },
    });
  });

  it("lists a free Game's price, and reads in Arabic", () => {
    const base = postedChallenge();
    expect(
      postedAcceptView(
        postedChallenge({
          posted: base.posted && { ...base.posted, pricePerPlayerFils: 0 },
        }),
        "en",
      )?.terms.at(-1),
    ).toEqual({ key: "price", label: "Price", value: "Free" });
    expect(postedAcceptView(postedChallenge(), "ar")).toMatchObject({
      teamLabel: "فريقك",
      confirmLabel: "اقبل، واجعلها مباراة",
      toast: "صارت مباراة",
      terms: [
        { key: "when", label: "الموعد", value: "الجمعة 13 نوفمبر، 9:00 م" },
        { key: "venue", label: "الملعب" },
        { key: "format", label: "الصيغة", value: "7 ضد 7" },
        { key: "price", label: "السعر", value: "1.500 د.ب للفرد" },
      ],
    });
  });
});
