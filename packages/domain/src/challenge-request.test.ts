import { describe, expect, it } from "vitest";

import {
  CHALLENGE_REQUEST_STATUSES,
  challengeRequestDeadline,
  challengeRequestOperatorActions,
  challengeRequestState,
  challengeRequestStep,
  challengeRequestTeamActions,
  challengeRequestTerms,
  isRequestLive,
  isRequestWithTemba,
  postedChallengeClosesAt,
  postedStartProblem,
  requestNeedsAnswer,
  requestStartProblem,
  type ChallengeRequestTermsRow,
} from "./challenge-request";

const now = new Date("2026-12-10T10:00:00Z");
const asked = new Date("2026-12-11T18:00:00Z");
const suggested = new Date("2026-12-12T16:00:00Z");

function row(
  overrides: Partial<ChallengeRequestTermsRow> = {},
): ChallengeRequestTermsRow {
  return {
    status: "requested",
    venueId: "arad",
    startsAt: asked,
    suggestedVenueId: null,
    suggestedStartsAt: null,
    suggestionAcceptedAt: null,
    ...overrides,
  };
}

const withSuggestion = {
  suggestedVenueId: "galali",
  suggestedStartsAt: suggested,
};

describe("challengeRequestTerms", () => {
  it("stands on what the Team asked for", () => {
    expect(challengeRequestTerms(row())).toEqual({
      venueId: "arad",
      startsAt: asked,
      suggested: false,
    });
  });

  it("stands on the suggestion while it waits for an answer", () => {
    expect(
      challengeRequestTerms(row({ status: "suggested", ...withSuggestion })),
    ).toEqual({ venueId: "galali", startsAt: suggested, suggested: true });
  });

  it("stands on the suggestion once the Team took it", () => {
    expect(
      challengeRequestTerms(
        row({
          status: "booking",
          ...withSuggestion,
          suggestionAcceptedAt: now,
        }),
      ),
    ).toMatchObject({ venueId: "galali", suggested: true });
  });

  it("goes back to the ask when a suggestion was turned down", () => {
    expect(
      challengeRequestTerms(row({ status: "withdrawn", ...withSuggestion })),
    ).toMatchObject({ venueId: "arad", suggested: false });
  });

  it("reads a start that arrives as a string", () => {
    expect(
      challengeRequestTerms(row({ startsAt: asked.toISOString() })).startsAt,
    ).toEqual(asked);
  });
});

describe("challengeRequestState", () => {
  it("closes an hour before the standing start", () => {
    expect(postedChallengeClosesAt(asked)).toEqual(
      new Date("2026-12-11T17:00:00Z"),
    );
    expect(
      challengeRequestDeadline(row({ status: "suggested", ...withSuggestion })),
    ).toEqual(new Date("2026-12-12T15:00:00Z"));
  });

  it("keeps the status until the deadline", () => {
    expect(challengeRequestState(row(), new Date("2026-12-11T16:59:59Z"))).toBe(
      "requested",
    );
  });

  it.each(["requested", "suggested", "booking"] as const)(
    "reads %s as expired from the deadline on",
    (status) => {
      expect(
        challengeRequestState(
          row({ status }),
          new Date("2026-12-11T17:00:00Z"),
        ),
      ).toBe("expired");
    },
  );

  it.each(["posted", "declined", "withdrawn", "expired"] as const)(
    "leaves %s alone whatever the time",
    (status) => {
      expect(
        challengeRequestState(
          row({ status }),
          new Date("2027-01-01T00:00:00Z"),
        ),
      ).toBe(status);
    },
  );
});

describe("requestStartProblem", () => {
  it("asks for a day's notice", () => {
    expect(requestStartProblem(new Date("2026-12-11T09:59:00Z"), now)).toBe(
      "too_soon",
    );
    expect(requestStartProblem(new Date("2026-12-11T10:00:00Z"), now)).toBe(
      null,
    );
  });

  it("stops at thirty days", () => {
    expect(requestStartProblem(new Date("2027-01-09T10:00:00Z"), now)).toBe(
      null,
    );
    expect(requestStartProblem(new Date("2027-01-09T10:01:00Z"), now)).toBe(
      "too_far",
    );
  });
});

describe("postedStartProblem", () => {
  it("needs the start to still be open to an accept", () => {
    expect(postedStartProblem(new Date("2026-12-10T11:00:00Z"), now)).toBe(
      "too_soon",
    );
    expect(postedStartProblem(new Date("2026-12-10T11:01:00Z"), now)).toBe(
      null,
    );
  });

  it("stops at thirty days", () => {
    expect(postedStartProblem(new Date("2027-01-10T10:00:00Z"), now)).toBe(
      "too_far",
    );
  });
});

describe("challengeRequestStep", () => {
  it("puts a suggestion and a booking on the same step", () => {
    expect(challengeRequestStep("requested")).toBe("requested");
    expect(challengeRequestStep("suggested")).toBe("booking");
    expect(challengeRequestStep("booking")).toBe("booking");
    expect(challengeRequestStep("posted")).toBe("posted");
  });

  it.each(["declined", "withdrawn", "expired"] as const)(
    "has no step once %s",
    (state) => {
      expect(challengeRequestStep(state)).toBe(null);
    },
  );
});

describe("actions", () => {
  it("lets the Team answer a suggestion or withdraw", () => {
    expect(challengeRequestTeamActions("suggested")).toEqual([
      "accept_suggestion",
      "decline_suggestion",
      "withdraw",
    ]);
    expect(challengeRequestTeamActions("requested")).toEqual(["withdraw"]);
    expect(challengeRequestTeamActions("booking")).toEqual(["withdraw"]);
  });

  it("never lets an Operator post over an unanswered suggestion", () => {
    expect(challengeRequestOperatorActions("suggested")).toEqual([
      "suggest",
      "decline",
    ]);
    expect(challengeRequestOperatorActions("requested")).toContain("post");
    expect(challengeRequestOperatorActions("booking")).toEqual([
      "post",
      "suggest",
      "decline",
    ]);
  });

  it("offers nothing on a request that is posted or closed", () => {
    for (const state of [
      "posted",
      "declined",
      "withdrawn",
      "expired",
    ] as const) {
      expect(challengeRequestTeamActions(state)).toEqual([]);
      expect(challengeRequestOperatorActions(state)).toEqual([]);
    }
  });

  it("covers every status", () => {
    for (const status of CHALLENGE_REQUEST_STATUSES) {
      expect(Array.isArray(challengeRequestTeamActions(status))).toBe(true);
      expect(Array.isArray(challengeRequestOperatorActions(status))).toBe(true);
    }
  });
});

describe("isRequestLive", () => {
  it("counts a request on its way to the board", () => {
    for (const state of ["requested", "suggested", "booking"] as const) {
      expect(isRequestWithTemba(state)).toBe(true);
      expect(isRequestLive({ state, challenge: null })).toBe(true);
    }
  });

  it("counts a posted request only while its Challenge is open", () => {
    const challenge = {
      id: "c",
      gameId: null,
      pricePerPlayerFils: null,
      court: null,
      opponent: null,
    };
    expect(
      isRequestLive({
        state: "posted",
        challenge: { ...challenge, state: "open" },
      }),
    ).toBe(true);
    expect(
      isRequestLive({
        state: "posted",
        challenge: { ...challenge, state: "confirmed" },
      }),
    ).toBe(false);
    expect(isRequestLive({ state: "declined", challenge: null })).toBe(false);
  });

  it("needs an answer only while a suggestion waits", () => {
    expect(requestNeedsAnswer({ state: "suggested" })).toBe(true);
    expect(requestNeedsAnswer({ state: "booking" })).toBe(false);
  });
});
