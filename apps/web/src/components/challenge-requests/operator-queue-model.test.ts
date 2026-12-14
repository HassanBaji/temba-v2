import { messagesFor } from "@repo/i18n/messages";
import { describe, expect, it } from "vitest";

import {
  checkPostDraft,
  checkSuggestDraft,
  declineInput,
  EMPTY_POST_DRAFT,
  OPERATOR_START_RULE,
  postCourts,
  suggestDraftFor,
  suggestVenueLabel,
  suggestVenues,
  type OperatorVenues,
} from "./operator-queue-model";

/** Thursday 10 December 2026, 9:00 AM in Bahrain. */
const NOW = new Date("2026-12-10T06:00:00.000Z");

const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
const GALALI = { id: "galali", name: "Galali Soccer Complex", city: null };
const SEEF = { id: "seef", name: "Seef Padel", city: "Seef" };

const VENUES: OperatorVenues = {
  football: [
    {
      ...ARAD,
      courts: [
        { id: "pitch-1", name: "Pitch 1" },
        { id: "pitch-2", name: "Pitch 2" },
      ],
    },
    { ...GALALI, courts: [] },
  ],
  padel: [{ ...SEEF, courts: [{ id: "court-1", name: "Court 1" }] }],
};

/** A football request that stands for Tuesday 15 December, 8:00 PM, at Arad Fort Pitch. */
const REQUEST = {
  id: "request-1",
  sport: "football" as const,
  terms: { venue: ARAD, startsAt: new Date("2026-12-15T17:00:00.000Z") },
};

describe("OPERATOR_START_RULE", () => {
  it("lets the pickers offer a start from an hour away through thirty days", () => {
    expect(OPERATOR_START_RULE).toEqual({ minLeadHours: 1, maxDaysAhead: 30 });
  });
});

describe("suggestDraftFor", () => {
  it("opens on the day, the start and the Venue that stand", () => {
    expect(suggestDraftFor(REQUEST)).toEqual({
      date: "2026-12-15",
      time: 20 * 60,
      venueId: "arad",
    });
  });

  it("reads the day in Bahrain, not in UTC", () => {
    const lateStart = {
      terms: { venue: ARAD, startsAt: new Date("2026-12-15T21:30:00.000Z") },
    };
    expect(suggestDraftFor(lateStart)).toEqual({
      date: "2026-12-16",
      time: 30,
      venueId: "arad",
    });
  });

  it("reads a start that arrives as text", () => {
    expect(
      suggestDraftFor({
        terms: { venue: GALALI, startsAt: "2026-12-15T17:30:00.000Z" },
      }),
    ).toEqual({ date: "2026-12-15", time: 20 * 60 + 30, venueId: "galali" });
  });
});

describe("suggestVenues", () => {
  it("lists the Venues of the request's sport", () => {
    expect(suggestVenues(REQUEST, VENUES).map((venue) => venue.id)).toEqual([
      "arad",
      "galali",
    ]);
    expect(
      suggestVenues(
        { sport: "padel", terms: { venue: SEEF, startsAt: NOW } },
        VENUES,
      ).map((venue) => venue.id),
    ).toEqual(["seef"]);
  });

  it("keeps the standing Venue first when it no longer offers the sport", () => {
    const gone = { id: "sitra", name: "Sitra Arena", city: "Sitra" };
    expect(
      suggestVenues(
        { sport: "football", terms: { venue: gone, startsAt: NOW } },
        VENUES,
      ).map((venue) => venue.id),
    ).toEqual(["sitra", "arad", "galali"]);
  });
});

describe("suggestVenueLabel", () => {
  it("names the Venue with its city, or alone when it has none", () => {
    expect(suggestVenueLabel(ARAD, "en")).toBe("Arad Fort Pitch, Arad");
    expect(suggestVenueLabel(GALALI, "en")).toBe("Galali Soccer Complex");
  });

  it("isolates each name once in Arabic, as the queue's own Venue line does", () => {
    const name = (text: string) => `\u2068${text}\u2069`;
    expect(suggestVenueLabel(ARAD, "ar")).toBe(
      `${name("Arad Fort Pitch")}، ${name("Arad")}`,
    );
    expect(suggestVenueLabel(GALALI, "ar")).toBe(name("Galali Soccer Complex"));
  });
});

describe("checkSuggestDraft", () => {
  const standing = suggestDraftFor(REQUEST);

  it("waits until a day, a start and a Venue are picked", () => {
    for (const missing of ["date", "time", "venueId"] as const) {
      expect(
        checkSuggestDraft(REQUEST, { ...standing, [missing]: null }, NOW),
      ).toEqual({ ok: false, problem: "incomplete" });
    }
  });

  it("refuses the terms that already stand", () => {
    expect(checkSuggestDraft(REQUEST, standing, NOW)).toEqual({
      ok: false,
      problem: "same_terms",
    });
  });

  it("sends another start, built in Bahrain's time", () => {
    expect(
      checkSuggestDraft(
        REQUEST,
        { ...standing, date: "2026-12-16", time: 19 * 60 + 30 },
        NOW,
      ),
    ).toEqual({
      ok: true,
      input: {
        requestId: "request-1",
        startsAt: new Date("2026-12-16T19:30:00+03:00"),
        venueId: "arad",
      },
    });
  });

  it("sends another Venue at the same start", () => {
    expect(
      checkSuggestDraft(REQUEST, { ...standing, venueId: "galali" }, NOW),
    ).toEqual({
      ok: true,
      input: {
        requestId: "request-1",
        startsAt: REQUEST.terms.startsAt,
        venueId: "galali",
      },
    });
  });

  it("refuses a start an hour away or less: no Team could still accept", () => {
    const at = (time: number) =>
      checkSuggestDraft(
        REQUEST,
        { ...standing, date: "2026-12-10", time },
        NOW,
      );
    expect(at(9 * 60 + 30)).toEqual({ ok: false, problem: "too_soon" });
    expect(at(10 * 60)).toEqual({ ok: false, problem: "too_soon" });
    expect(at(10 * 60 + 30).ok).toBe(true);
  });

  it("refuses a start more than thirty days ahead", () => {
    const at = (date: string, time: number) =>
      checkSuggestDraft(REQUEST, { ...standing, date, time }, NOW);
    expect(at("2027-01-09", 9 * 60).ok).toBe(true);
    expect(at("2027-01-09", 9 * 60 + 30)).toEqual({
      ok: false,
      problem: "too_far",
    });
  });
});

describe("postCourts", () => {
  it("lists the Courts of the standing Venue", () => {
    expect(postCourts(REQUEST, VENUES)).toEqual([
      { id: "pitch-1", name: "Pitch 1" },
      { id: "pitch-2", name: "Pitch 2" },
    ]);
  });

  it("lists none when the Venue has none, or is no longer offered", () => {
    expect(
      postCourts(
        { sport: "football", terms: { venue: GALALI, startsAt: NOW } },
        VENUES,
      ),
    ).toEqual([]);
    expect(
      postCourts(
        { sport: "padel", terms: { venue: ARAD, startsAt: NOW } },
        VENUES,
      ),
    ).toEqual([]);
  });
});

describe("checkPostDraft", () => {
  const courts = postCourts(REQUEST, VENUES);
  const price = messagesFor("en").createGame.price;
  /** The terms the dialog shows go with every post. */
  const seen = { startsAt: REQUEST.terms.startsAt, venueId: "arad" };

  it("posts with no Court and no price when neither is given", () => {
    expect(checkPostDraft(REQUEST, EMPTY_POST_DRAFT, courts, "en")).toEqual({
      ok: true,
      input: { requestId: "request-1", seen },
    });
  });

  it("sends the start and the Venue that stand, so other terms are never posted unseen", () => {
    const moved = {
      ...REQUEST,
      terms: { venue: GALALI, startsAt: "2026-12-16T18:30:00.000Z" },
    };
    const check = checkPostDraft(moved, EMPTY_POST_DRAFT, [], "en");
    expect(check.ok && check.input.seen).toEqual({
      startsAt: new Date("2026-12-16T18:30:00.000Z"),
      venueId: "galali",
    });
  });

  it("turns the price typed in dinars into fils", () => {
    const fils = (typed: string) => {
      const check = checkPostDraft(
        REQUEST,
        { courtId: null, price: typed },
        courts,
        "en",
      );
      return check.ok ? check.input.pricePerPlayerFils : check.priceProblem;
    };
    expect(fils("1.500")).toBe(1500);
    expect(fils(" 2 ")).toBe(2000);
    expect(fils("0.75")).toBe(750);
    expect(fils("0")).toBe(0);
    expect(fils("")).toBeUndefined();
  });

  it("names the Court when it is one of the standing Venue's", () => {
    expect(
      checkPostDraft(
        REQUEST,
        { courtId: "pitch-2", price: "1.500" },
        courts,
        "en",
      ),
    ).toEqual({
      ok: true,
      input: {
        requestId: "request-1",
        seen,
        courtId: "pitch-2",
        pricePerPlayerFils: 1500,
      },
    });
  });

  it("leaves out a Court that is not on the standing Venue", () => {
    expect(
      checkPostDraft(REQUEST, { courtId: "court-1", price: "" }, courts, "en"),
    ).toEqual({ ok: true, input: { requestId: "request-1", seen } });
  });

  it("stops on a price that does not read as an amount, in the reader's language", () => {
    const problem = (typed: string, locale: "en" | "ar" = "en") =>
      checkPostDraft(REQUEST, { courtId: null, price: typed }, courts, locale);
    expect(problem("one fifty")).toEqual({
      ok: false,
      priceProblem: price.invalid,
    });
    expect(problem("1.2345")).toEqual({
      ok: false,
      priceProblem: price.tooManyDecimals,
    });
    expect(problem("-1")).toEqual({ ok: false, priceProblem: price.negative });
    expect(problem("abc", "ar")).toEqual({
      ok: false,
      priceProblem: messagesFor("ar").createGame.price.invalid,
    });
  });
});

describe("declineInput", () => {
  it("sends the reason trimmed", () => {
    expect(declineInput("request-1", "  The pitch is closed.  ")).toEqual({
      requestId: "request-1",
      reason: "The pitch is closed.",
    });
  });

  it("sends no reason when none is typed", () => {
    expect(declineInput("request-1", "")).toEqual({ requestId: "request-1" });
    expect(declineInput("request-1", "   ")).toEqual({
      requestId: "request-1",
    });
  });
});
