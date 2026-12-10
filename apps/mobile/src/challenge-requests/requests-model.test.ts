import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import { challengeRequestCardView } from "@repo/domain/challenge-request-card";
import { describe, expect, it } from "vitest";

import {
  requestAnswerActions,
  requestCardLink,
  requestEarlierLine,
  requestFormParams,
  requestStepSegments,
  showsTeamChoice,
} from "./requests-model";

const NOW = new Date("2026-12-10T09:00:00.000Z");
const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
const MON_9PM = "2026-12-14T18:00:00.000Z";

function request(
  overrides: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const asked = { venue: ARAD, startsAt: MON_9PM };
  return {
    id: "r1",
    sport: "football",
    state: "requested",
    team: { id: "gooz", displayName: "Gooz FC" },
    requestedBy: { id: "u1", name: "Hassan Haji" },
    sideSize: 7,
    levelMinTenths: null,
    levelMaxTenths: null,
    durationMinutes: 90,
    note: null,
    asked,
    suggestion: null,
    terms: asked,
    declineReason: null,
    rematchTeam: null,
    challenge: null,
    createdAt: "2026-12-10T06:00:00.000Z",
    updatedAt: "2026-12-10T06:00:00.000Z",
    ...overrides,
  };
}

function challenge(
  overrides: Partial<NonNullable<ChallengeRequestRowInput["challenge"]>> = {},
): NonNullable<ChallengeRequestRowInput["challenge"]> {
  return {
    id: "c1",
    state: "open",
    gameId: null,
    pricePerPlayerFils: null,
    court: null,
    opponent: null,
    ...overrides,
  };
}

function view(overrides: Partial<ChallengeRequestRowInput> = {}) {
  return challengeRequestCardView(request(overrides), NOW, "en");
}

function looks(overrides: Partial<ChallengeRequestRowInput>) {
  return requestStepSegments(view(overrides).steps ?? []).map(
    (segment) =>
      `${segment.label}:${segment.fill}:${segment.weight}:${segment.muted ? "muted" : "ink"}`,
  );
}

describe("requestStepSegments", () => {
  it("draws the step a request is on solid and heavier, the ones ahead hatched and muted", () => {
    expect(looks({ state: "requested" })).toEqual([
      "Requested:solid:semibold:ink",
      "Booking:hatch:regular:muted",
      "Posted:hatch:regular:muted",
    ]);
  });

  it("draws the steps behind solid and plain", () => {
    expect(looks({ state: "booking" })).toEqual([
      "Requested:solid:regular:ink",
      "Booking:solid:semibold:ink",
      "Posted:hatch:regular:muted",
    ]);
  });

  it("draws all three solid and plain once the request is posted", () => {
    expect(looks({ state: "posted", challenge: challenge() })).toEqual([
      "Requested:solid:regular:ink",
      "Booking:solid:regular:ink",
      "Posted:solid:regular:ink",
    ]);
  });

  it("keeps each step's spoken label", () => {
    const [first] = requestStepSegments(view().steps ?? []);
    expect(first?.accessibilityLabel).toBe("Requested, now");
  });
});

describe("requestAnswerActions", () => {
  it("lays Decline before Accept on a suggestion, and leaves Withdraw out", () => {
    const suggestion = { venue: ARAD, startsAt: MON_9PM, accepted: false };
    expect(
      requestAnswerActions(view({ state: "suggested", suggestion }).actions),
    ).toEqual(["decline_suggestion", "accept_suggestion"]);
  });

  it("is empty on a request with nothing to answer", () => {
    expect(requestAnswerActions(view().actions)).toEqual([]);
    expect(requestAnswerActions([])).toEqual([]);
  });
});

describe("requestCardLink", () => {
  it("opens nothing while the request is with Temba", () => {
    expect(requestCardLink(view())).toBeNull();
    expect(requestCardLink(view({ state: "booking" }))).toBeNull();
  });

  it("opens the Challenge while it is on the board", () => {
    expect(
      requestCardLink(view({ state: "posted", challenge: challenge() })),
    ).toEqual({ kind: "challenge", path: "/maidan/challenges/c1" });
  });

  it("opens the Game once a Team accepted", () => {
    expect(
      requestCardLink(
        view({
          state: "posted",
          challenge: challenge({ state: "confirmed", gameId: "g1" }),
        }),
      ),
    ).toEqual({ kind: "game", path: "/games/g1" });
  });

  it("opens nothing once the Challenge closed without a Game", () => {
    expect(
      requestCardLink(
        view({ state: "posted", challenge: challenge({ state: "expired" }) }),
      ),
    ).toBeNull();
    expect(
      requestCardLink(
        view({ state: "posted", challenge: challenge({ state: "withdrawn" }) }),
      ),
    ).toBeNull();
  });
});

describe("requestEarlierLine", () => {
  it("reads how a closed request ended", () => {
    expect(requestEarlierLine(view({ state: "withdrawn" }))).toBe(
      "You withdrew it.",
    );
  });

  it("reads the Game for a request that became one", () => {
    expect(
      requestEarlierLine(
        view({
          state: "posted",
          challenge: challenge({
            state: "confirmed",
            gameId: "g1",
            opponent: { id: "t2", displayName: "Riffa United" },
          }),
        }),
      ),
    ).toBe("It's a game: you play Riffa United.");
  });
});

describe("requestFormParams", () => {
  it("reads the Team that asks and the Team it played", () => {
    expect(requestFormParams({ team: "t1", rematch: "t2" })).toEqual({
      teamId: "t1",
      rematchTeamId: "t2",
    });
  });

  it("reads a bare link as no Team", () => {
    expect(requestFormParams({})).toEqual({
      teamId: null,
      rematchTeamId: null,
    });
    expect(requestFormParams({ team: "", rematch: "  " })).toEqual({
      teamId: null,
      rematchTeamId: null,
    });
  });

  it("takes the first value of a repeated param", () => {
    expect(requestFormParams({ team: ["t1", "t9"], rematch: [] })).toEqual({
      teamId: "t1",
      rematchTeamId: null,
    });
  });
});

describe("showsTeamChoice", () => {
  it("asks for the Team only when there is more than one", () => {
    expect(showsTeamChoice([])).toBe(false);
    expect(showsTeamChoice([{ disabled: false }])).toBe(false);
    expect(showsTeamChoice([{ disabled: false }, { disabled: false }])).toBe(
      true,
    );
  });

  it("shows an only Team that holds the cap, so its line says why", () => {
    expect(showsTeamChoice([{ disabled: true }])).toBe(true);
  });
});
