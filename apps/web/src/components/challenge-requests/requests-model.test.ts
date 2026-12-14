import { describe, expect, it } from "vitest";

import {
  requestAnswerActions,
  requestCardLink,
  requestEarlierLine,
  seenTerms,
  standsOn,
} from "./requests-model";

describe("requestAnswerActions", () => {
  it("puts Decline before Accept, whatever order the view lists them in", () => {
    expect(
      requestAnswerActions([
        "accept_suggestion",
        "decline_suggestion",
        "withdraw",
      ]),
    ).toEqual(["decline_suggestion", "accept_suggestion"]);
  });

  it("is empty when there is no new time to answer", () => {
    expect(requestAnswerActions(["withdraw"])).toEqual([]);
    expect(requestAnswerActions([])).toEqual([]);
  });
});

describe("seenTerms", () => {
  const venue = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };

  it("is the start and the Venue that stand on the request", () => {
    const startsAt = new Date("2026-12-12T16:00:00.000Z");
    expect(seenTerms({ terms: { venue, startsAt } })).toEqual({
      startsAt,
      venueId: "arad",
    });
  });

  it("reads a start that arrives as text", () => {
    expect(
      seenTerms({ terms: { venue, startsAt: "2026-12-12T16:00:00.000Z" } })
        .startsAt,
    ).toEqual(new Date("2026-12-12T16:00:00.000Z"));
  });
});

describe("standsOn", () => {
  const arad = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
  const galali = { id: "galali", name: "Galali Soccer Complex", city: null };
  const startsAt = new Date("2026-12-12T16:00:00.000Z");
  const seen = seenTerms({ terms: { venue: arad, startsAt } });

  it("holds while the start and the Venue are the ones that were shown", () => {
    expect(standsOn({ terms: { venue: arad, startsAt } }, seen)).toBe(true);
    expect(
      standsOn(
        { terms: { venue: arad, startsAt: "2026-12-12T16:00:00.000Z" } },
        seen,
      ),
    ).toBe(true);
  });

  it("fails once either moved", () => {
    expect(standsOn({ terms: { venue: galali, startsAt } }, seen)).toBe(false);
    expect(
      standsOn(
        { terms: { venue: arad, startsAt: "2026-12-12T16:30:00.000Z" } },
        seen,
      ),
    ).toBe(false);
  });
});

describe("requestCardLink", () => {
  it("leads to the Game once a Team accepted", () => {
    expect(
      requestCardLink({
        gameId: "game-1",
        challengeId: "challenge-1",
        closed: false,
      }),
    ).toEqual({ kind: "game", href: "/dashboard/games/game-1" });
  });

  it("leads to the Challenge while it is on the board", () => {
    expect(
      requestCardLink({
        gameId: null,
        challengeId: "challenge-1",
        closed: false,
      }),
    ).toEqual({
      kind: "challenge",
      href: "/dashboard/maidan/challenges/challenge-1",
    });
  });

  it("leads nowhere while the request is still with Temba", () => {
    expect(
      requestCardLink({ gameId: null, challengeId: null, closed: false }),
    ).toBeNull();
  });

  it("leads nowhere once the Challenge closed without a Game", () => {
    expect(
      requestCardLink({
        gameId: null,
        challengeId: "challenge-1",
        closed: true,
      }),
    ).toBeNull();
  });
});

describe("requestEarlierLine", () => {
  it("says how a closed request ended", () => {
    expect(
      requestEarlierLine({ closedLine: "You withdrew it.", footnote: null }),
    ).toBe("You withdrew it.");
  });

  it("says a request became a Game", () => {
    expect(
      requestEarlierLine({
        closedLine: null,
        footnote: "It's a game: you play Karbabad Lions.",
      }),
    ).toBe("It's a game: you play Karbabad Lions.");
  });

  it("is empty when the view has neither line", () => {
    expect(requestEarlierLine({ closedLine: null, footnote: null })).toBeNull();
  });
});
