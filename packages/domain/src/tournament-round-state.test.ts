import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  allPoolRoundsPosted,
  currentRoundNumber,
  isSettledTournamentMatch,
  pointsForOutcome,
  poolPoints,
  roundOnCourt,
  scoreStandsAt,
  socialHasStarted,
  socialMatchStarted,
  socialMatchTakesScore,
  tournamentMatchState,
  type TournamentMatchState,
  tournamentRoundState,
  tournamentScoreOutcome,
  roundCancelCopy,
  tournamentRoundStateLabel,
} from "./tournament-round-state";

const NOW = new Date("2026-11-08T10:10:00Z");
const WINDOW_START = "2026-11-08T10:00:00Z";

describe("tournamentMatchState", () => {
  const base = {
    status: "pending",
    notFinishedAt: null,
    hasResult: false,
    started: true,
  };

  it("is scheduled until its Round is on court, and on court from then", () => {
    assert.equal(
      tournamentMatchState({ ...base, started: false }),
      "scheduled",
    );
    assert.equal(tournamentMatchState(base), "on_court");
  });

  it("is scheduled while a Round before its own has an unsettled Match", () => {
    const posted = [
      { roundNumber: 1, status: "completed" },
      { roundNumber: 1, status: "pending" },
      { roundNumber: 2, status: "pending" },
    ];
    const stateOf = (roundNumber: number) =>
      tournamentMatchState({
        ...base,
        started: socialMatchStarted({
          windowStart: WINDOW_START,
          now: NOW,
          roundNumber,
          roundOnCourt: roundOnCourt(posted),
        }),
      });
    assert.equal(stateOf(1), "on_court");
    assert.equal(stateOf(2), "scheduled");
  });

  it("is scheduled in every Round until the Social has started", () => {
    const before = new Date("2026-11-08T09:59:00Z");
    for (const roundNumber of [1, 2]) {
      assert.equal(
        tournamentMatchState({
          ...base,
          started: socialMatchStarted({
            windowStart: WINDOW_START,
            now: before,
            roundNumber,
            roundOnCourt: 1,
          }),
        }),
        "scheduled",
      );
    }
  });

  it("reads a saved score and a settled Match whether or not its Round is on court", () => {
    for (const started of [true, false]) {
      assert.equal(
        tournamentMatchState({ ...base, started, hasResult: true }),
        "awaiting_confirmation",
      );
      assert.equal(
        tournamentMatchState({ ...base, started, status: "completed" }),
        "confirmed",
      );
    }
  });

  it("waits for the other team once a score is in", () => {
    assert.equal(
      tournamentMatchState({ ...base, hasResult: true }),
      "awaiting_confirmation",
    );
  });

  it("reads confirmed, not finished and cancelled from the Match", () => {
    assert.equal(
      tournamentMatchState({ ...base, status: "completed" }),
      "confirmed",
    );
    assert.equal(
      tournamentMatchState({ ...base, notFinishedAt: NOW }),
      "not_finished",
    );
    assert.equal(
      tournamentMatchState({ ...base, status: "cancelled" }),
      "cancelled",
    );
  });
});

describe("roundOnCourt", () => {
  it("is the first posted Round with a Match that is not settled", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: 1, status: "completed" },
        { roundNumber: 1, status: "completed" },
        { roundNumber: 2, status: "completed" },
        { roundNumber: 2, status: "pending" },
        { roundNumber: 3, status: "pending" },
      ]),
      2,
    );
  });

  it("goes by Round number, not by the order the Matches come in", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: 3, status: "pending" },
        { roundNumber: 1, status: "pending" },
        { roundNumber: 2, status: "pending" },
      ]),
      1,
    );
  });

  it("stays on a Round while one of its scores is missing", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: 1, status: "pending" },
        { roundNumber: 2, status: "completed" },
        { roundNumber: 3, status: "pending" },
      ]),
      1,
    );
  });

  it("counts a completed, a cancelled and a not finished Match as settled", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: 1, status: "completed" },
        { roundNumber: 1, status: "cancelled" },
        { roundNumber: 1, status: "pending", notFinishedAt: NOW },
        { roundNumber: 2, status: "pending", notFinishedAt: null },
      ]),
      2,
    );
  });

  it("is null once every posted Match is settled, or none is posted", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: 1, status: "completed" },
        { roundNumber: 2, status: "cancelled" },
      ]),
      null,
    );
    assert.equal(roundOnCourt([]), null);
  });

  it("skips a Match that belongs to no Round", () => {
    assert.equal(
      roundOnCourt([
        { roundNumber: null, status: "pending" },
        { roundNumber: 4, status: "pending" },
      ]),
      4,
    );
  });
});

describe("socialHasStarted", () => {
  it("starts at the Social's start time", () => {
    assert.equal(
      socialHasStarted(WINDOW_START, new Date("2026-11-08T09:59:59Z")),
      false,
    );
    assert.equal(socialHasStarted(WINDOW_START, new Date(WINDOW_START)), true);
    assert.equal(socialHasStarted(new Date(WINDOW_START), NOW), true);
  });

  it("counts a Social with no start time as started", () => {
    assert.equal(socialHasStarted(null, NOW), true);
    assert.equal(socialHasStarted(undefined, NOW), true);
  });
});

describe("socialMatchStarted", () => {
  const started = (roundNumber: number | null, onCourt: number | null) =>
    socialMatchStarted({
      windowStart: WINDOW_START,
      now: NOW,
      roundNumber,
      roundOnCourt: onCourt,
    });

  it("has started in the Round on court and in every Round before it", () => {
    assert.equal(started(1, 2), true);
    assert.equal(started(2, 2), true);
  });

  it("has not started in a Round after the one on court", () => {
    assert.equal(started(3, 2), false);
    assert.equal(started(5, 1), false);
  });

  it("has not started before the Social does, even in Round 1", () => {
    assert.equal(
      socialMatchStarted({
        windowStart: WINDOW_START,
        now: new Date("2026-11-08T09:00:00Z"),
        roundNumber: 1,
        roundOnCourt: 1,
      }),
      false,
    );
  });

  it("has started when no Round is on court or the Match has no Round", () => {
    assert.equal(started(3, null), true);
    assert.equal(started(null, 2), true);
  });
});

describe("socialMatchTakesScore", () => {
  const STATES: TournamentMatchState[] = [
    "scheduled",
    "on_court",
    "awaiting_confirmation",
    "confirmed",
    "not_finished",
    "cancelled",
  ];

  it("takes a score on a scheduled Match once the Social has started", () => {
    assert.equal(socialMatchTakesScore("scheduled", true), true);
    assert.equal(socialMatchTakesScore("scheduled", false), false);
  });

  it("takes a score on court, awaiting confirmation and not finished", () => {
    for (const socialStarted of [true, false]) {
      assert.equal(socialMatchTakesScore("on_court", socialStarted), true);
      assert.equal(
        socialMatchTakesScore("awaiting_confirmation", socialStarted),
        true,
      );
      assert.equal(socialMatchTakesScore("not_finished", socialStarted), true);
    }
  });

  it("never takes a score on a confirmed or cancelled Match", () => {
    for (const socialStarted of [true, false]) {
      assert.equal(socialMatchTakesScore("confirmed", socialStarted), false);
      assert.equal(socialMatchTakesScore("cancelled", socialStarted), false);
    }
  });

  it("lets a later Round be scored while Round 1 still misses a score", () => {
    const posted = [
      { roundNumber: 1, status: "pending" },
      { roundNumber: 2, status: "pending" },
    ];
    const state = tournamentMatchState({
      status: "pending",
      notFinishedAt: null,
      hasResult: false,
      started: socialMatchStarted({
        windowStart: WINDOW_START,
        now: NOW,
        roundNumber: 2,
        roundOnCourt: roundOnCourt(posted),
      }),
    });
    assert.equal(state, "scheduled");
    assert.equal(
      socialMatchTakesScore(state, socialHasStarted(WINDOW_START, NOW)),
      true,
    );
  });

  it("covers every Match state", () => {
    assert.deepEqual(
      STATES.filter((state) => socialMatchTakesScore(state, true)),
      ["scheduled", "on_court", "awaiting_confirmation", "not_finished"],
    );
    assert.deepEqual(STATES.filter(isSettledTournamentMatch), [
      "confirmed",
      "not_finished",
      "cancelled",
    ]);
  });
});

describe("tournamentRoundState", () => {
  it("tells a Round not made from a draft", () => {
    assert.equal(
      tournamentRoundState({ draftCount: 0, matchStates: [] }),
      "not_made",
    );
    assert.equal(
      tournamentRoundState({ draftCount: 4, matchStates: [] }),
      "draft",
    );
  });

  it("is played once every Match is settled", () => {
    assert.equal(
      tournamentRoundState({
        draftCount: 0,
        matchStates: ["confirmed", "not_finished", "cancelled"],
      }),
      "played",
    );
    assert.equal(
      tournamentRoundState({
        draftCount: 0,
        matchStates: ["confirmed", "awaiting_confirmation"],
      }),
      "on_court",
    );
  });

  it("names the first posted Round still being played as current", () => {
    assert.equal(
      currentRoundNumber([
        { roundNumber: 1, state: "played" },
        { roundNumber: 2, state: "on_court" },
        { roundNumber: 3, state: "draft" },
      ]),
      2,
    );
    assert.equal(
      currentRoundNumber([{ roundNumber: 1, state: "draft" }]),
      null,
    );
  });
});

describe("points", () => {
  it("gives 3 for a win, 1 for a draw and 0 for a loss", () => {
    assert.equal(poolPoints({ won: 2, drawn: 1 }), 7);
    assert.equal(pointsForOutcome(tournamentScoreOutcome(6, 4), 1), 3);
    assert.equal(pointsForOutcome(tournamentScoreOutcome(6, 4), 2), 0);
    assert.equal(pointsForOutcome(tournamentScoreOutcome(5, 5), 2), 1);
  });

  it("lets a score stand ten minutes after it is entered", () => {
    assert.equal(
      scoreStandsAt("2026-11-08T10:00:00Z").toISOString(),
      "2026-11-08T10:10:00.000Z",
    );
  });
});

describe("allPoolRoundsPosted", () => {
  it("waits for every Pool Round, ignoring Knockout Matches", () => {
    const matches = [
      { roundNumber: 1, knockoutRound: null },
      { roundNumber: 3, knockoutRound: 1 },
    ];
    assert.equal(allPoolRoundsPosted(matches, 2), false);
    assert.equal(
      allPoolRoundsPosted(
        [...matches, { roundNumber: 2, knockoutRound: null }],
        2,
      ),
      true,
    );
  });
});

describe("a cancelled Round", () => {
  it("is cancelled only when every Match in it is", () => {
    assert.equal(
      tournamentRoundState({
        draftCount: 0,
        matchStates: ["cancelled", "cancelled"],
      }),
      "cancelled",
    );
    assert.equal(
      tournamentRoundState({
        draftCount: 0,
        matchStates: ["cancelled", "confirmed"],
      }),
      "played",
    );
  });

  it("is never the current Round while another posted Round stands", () => {
    assert.equal(
      currentRoundNumber([
        { roundNumber: 1, state: "played" },
        { roundNumber: 2, state: "cancelled" },
        { roundNumber: 3, state: "scheduled" },
      ]),
      3,
    );
    assert.equal(
      currentRoundNumber([
        { roundNumber: 1, state: "played" },
        { roundNumber: 2, state: "cancelled" },
        { roundNumber: 3, state: "not_made" },
      ]),
      1,
    );
    assert.equal(
      currentRoundNumber([{ roundNumber: 1, state: "cancelled" }]),
      1,
    );
  });

  it("is labelled for the Organizer's list", () => {
    assert.equal(tournamentRoundStateLabel("cancelled", "en"), "cancelled");
    assert.equal(tournamentRoundStateLabel("not_made", "en"), "not made yet");
  });
});

describe("roundCancelCopy", () => {
  it("says a Round nobody played comes off the schedule", () => {
    assert.equal(
      roundCancelCopy(
        { roundNumber: 5, cancelEffect: "remove", matches: [] },
        5,
        "en",
      ),
      "Round 5 comes off the schedule. The Social will have 4 Rounds.",
    );
  });

  it("counts the scores a kept Round loses", () => {
    assert.equal(
      roundCancelCopy(
        {
          roundNumber: 2,
          cancelEffect: "void",
          matches: [
            { state: "confirmed" },
            { state: "awaiting_confirmation" },
            { state: "on_court" },
          ],
        },
        4,
        "en",
      ),
      "Round 2 stays in the list as cancelled. Its 2 scores are discarded: they leave the standings and the players' ratings. This cannot be undone.",
    );
    assert.equal(
      roundCancelCopy(
        {
          roundNumber: 2,
          cancelEffect: "void",
          matches: [{ state: "scheduled" }],
        },
        4,
        "en",
      ),
      "Round 2 stays in the list as cancelled and its games are not played. This cannot be undone.",
    );
  });
});
