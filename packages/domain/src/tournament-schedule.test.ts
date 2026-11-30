import { bahrainDate } from "./bahrain-date.test-support";
import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  circleMethodPairings,
  fewWeeksRoundStarts,
  isOneDayTournamentWindow,
  poolRoundPairings,
  poolRounds,
  sizeTournamentRounds,
} from "./tournament-schedule";

describe("circleMethodPairings", () => {
  it("pairs an even Pool so every Game team meets every other once", () => {
    assert.deepEqual(circleMethodPairings(["A", "B", "C", "D"]), [
      { roundNumber: 1, slot1: "A", slot2: "D" },
      { roundNumber: 1, slot1: "B", slot2: "C" },
      { roundNumber: 2, slot1: "A", slot2: "C" },
      { roundNumber: 2, slot1: "D", slot2: "B" },
      { roundNumber: 3, slot1: "A", slot2: "B" },
      { roundNumber: 3, slot1: "C", slot2: "D" },
    ]);
  });

  it("adds a bye Round for an odd Pool and never plays a Game team twice in a Round", () => {
    const pairings = circleMethodPairings(["A", "B", "C"]);
    assert.deepEqual(pairings, [
      { roundNumber: 1, slot1: "B", slot2: "C" },
      { roundNumber: 2, slot1: "A", slot2: "C" },
      { roundNumber: 3, slot1: "A", slot2: "B" },
    ]);
    const byRound = new Map<number, string[]>();
    for (const pairing of pairings) {
      const teams = byRound.get(pairing.roundNumber) ?? [];
      teams.push(pairing.slot1, pairing.slot2);
      byRound.set(pairing.roundNumber, teams);
    }
    for (const teams of byRound.values()) {
      assert.equal(new Set(teams).size, teams.length);
    }
  });
});

describe("isOneDayTournamentWindow", () => {
  it("is one day when start and finish fall on the same local day", () => {
    assert.equal(
      isOneDayTournamentWindow(
        bahrainDate(2026, 8, 20, 10, 0, 0),
        bahrainDate(2026, 8, 20, 16, 0, 0),
      ),
      true,
    );
    assert.equal(
      isOneDayTournamentWindow(
        bahrainDate(2026, 8, 20, 18, 0, 0),
        bahrainDate(2026, 9, 4, 18, 45, 0),
      ),
      false,
    );
  });
});

describe("fewWeeksRoundStarts", () => {
  const windowStart = new Date("2026-09-20T18:00:00+03:00");
  const windowEnd = new Date("2026-10-04T18:45:00+03:00");

  it("places the last Round 45 minutes before the finish", () => {
    const starts = fewWeeksRoundStarts(windowStart, windowEnd, 3);
    assert.equal(starts[0]?.getTime(), windowStart.getTime());
    assert.equal(starts[2]?.getTime(), windowEnd.getTime() - 45 * 60 * 1000);
  });

  it("anchors the first and last Rounds to the Game window", () => {
    assert.deepEqual(fewWeeksRoundStarts(windowStart, windowEnd, 3), [
      new Date("2026-09-20T18:00:00+03:00"),
      new Date("2026-09-27T18:00:00+03:00"),
      new Date("2026-10-04T18:00:00+03:00"),
    ]);
  });

  it("spreads a chosen Round count evenly across the weeks", () => {
    assert.deepEqual(
      fewWeeksRoundStarts(
        new Date("2026-09-20T18:00:00+03:00"),
        new Date("2026-10-10T18:45:00+03:00"),
        6,
      ),
      [
        new Date("2026-09-20T18:00:00+03:00"),
        new Date("2026-09-24T18:00:00+03:00"),
        new Date("2026-09-28T18:00:00+03:00"),
        new Date("2026-10-02T18:00:00+03:00"),
        new Date("2026-10-06T18:00:00+03:00"),
        new Date("2026-10-10T18:00:00+03:00"),
      ],
    );
  });

  it("plays a single Round at the start, and gives no date to no Rounds", () => {
    assert.deepEqual(fewWeeksRoundStarts(windowStart, windowEnd, 1), [
      windowStart,
    ]);
    assert.deepEqual(fewWeeksRoundStarts(windowStart, windowEnd, 0), []);
  });

  it("never dates a Round before the start", () => {
    const shortEnd = new Date(windowStart.getTime() + 30 * 60 * 1000);
    assert.deepEqual(fewWeeksRoundStarts(windowStart, shortEnd, 2), [
      windowStart,
      windowStart,
    ]);
  });
});

describe("poolRoundPairings", () => {
  const four = ["A", "B", "C", "D"] as const;
  const five = ["A", "B", "C", "D", "E"] as const;

  it("equals one full circle-method Pass at the suggested count", () => {
    assert.deepEqual(
      poolRoundPairings(four, { suggestedRoundCount: 3, roundCount: 3 }),
      circleMethodPairings(four),
    );
    assert.deepEqual(
      poolRoundPairings(five, { suggestedRoundCount: 5, roundCount: 5 }),
      circleMethodPairings(five),
    );
  });

  it("plays the first R Rounds of a full Pass for a partial count", () => {
    const full = circleMethodPairings(five);
    for (const roundCount of [1, 2, 3, 4]) {
      assert.deepEqual(
        poolRoundPairings(five, { suggestedRoundCount: 5, roundCount }),
        full.filter((pairing) => pairing.roundNumber <= roundCount),
      );
    }
  });

  it("repeats Pass 1 in Pass 2 with slot 1 and slot 2 swapped", () => {
    const pairings = poolRoundPairings(four, {
      suggestedRoundCount: 3,
      roundCount: 6,
    });
    const full = circleMethodPairings(four);
    assert.deepEqual(pairings.slice(0, full.length), full);
    assert.deepEqual(
      pairings.slice(full.length),
      full.map((pairing) => ({
        roundNumber: pairing.roundNumber + 3,
        slot1: pairing.slot2,
        slot2: pairing.slot1,
      })),
    );
  });

  it("sits a smaller Pool out of the tail of each Pass", () => {
    const pairings = poolRoundPairings(four, {
      suggestedRoundCount: 5,
      roundCount: 10,
    });
    assert.deepEqual(
      [...new Set(pairings.map((pairing) => pairing.roundNumber))],
      [1, 2, 3, 6, 7, 8],
    );
    const pass2 = pairings.filter((pairing) => pairing.roundNumber >= 6);
    assert.deepEqual(
      pass2,
      circleMethodPairings(four).map((pairing) => ({
        roundNumber: pairing.roundNumber + 5,
        slot1: pairing.slot2,
        slot2: pairing.slot1,
      })),
    );
  });
});

describe("sizeTournamentRounds", () => {
  it("sizes one Pass exactly like today's full round robin", () => {
    assert.deepEqual(sizeTournamentRounds([4, 4, 4], 3), {
      roundCount: 3,
      poolMatches: 18,
      roundMatches: [6, 6, 6],
      matchesPerTeamMin: 3,
      matchesPerTeamMax: 3,
      meets: "once",
    });
    assert.deepEqual(sizeTournamentRounds([4, 3, 3], 3), {
      roundCount: 3,
      poolMatches: 12,
      roundMatches: [4, 4, 4],
      matchesPerTeamMin: 2,
      matchesPerTeamMax: 3,
      meets: "once",
    });
  });

  it("counts a partial Pass from the generated pairings", () => {
    assert.deepEqual(sizeTournamentRounds([4], 1), {
      roundCount: 1,
      poolMatches: 2,
      roundMatches: [2],
      matchesPerTeamMin: 1,
      matchesPerTeamMax: 1,
      meets: "partial",
    });
    assert.deepEqual(sizeTournamentRounds([5, 5, 4], 3), {
      roundCount: 3,
      poolMatches: 18,
      roundMatches: [6, 6, 6],
      matchesPerTeamMin: 2,
      matchesPerTeamMax: 3,
      meets: "partial",
    });
  });

  it("marks a partial second Pass as some meeting twice", () => {
    assert.deepEqual(sizeTournamentRounds([4], 4), {
      roundCount: 4,
      poolMatches: 8,
      roundMatches: [2, 2, 2, 2],
      matchesPerTeamMin: 4,
      matchesPerTeamMax: 4,
      meets: "somePartialSecond",
    });
    assert.equal(sizeTournamentRounds([5, 5, 4], 8).meets, "somePartialSecond");
  });

  it("sizes two full Passes as everyone meeting twice", () => {
    assert.deepEqual(sizeTournamentRounds([4, 4, 4], 6), {
      roundCount: 6,
      poolMatches: 36,
      roundMatches: [6, 6, 6, 6, 6, 6],
      matchesPerTeamMin: 6,
      matchesPerTeamMax: 6,
      meets: "twice",
    });
    assert.deepEqual(sizeTournamentRounds([5, 5, 4], 10), {
      roundCount: 10,
      poolMatches: 52,
      roundMatches: [6, 6, 6, 4, 4, 6, 6, 6, 4, 4],
      matchesPerTeamMin: 6,
      matchesPerTeamMax: 8,
      meets: "twice",
    });
  });
});

describe("poolRounds", () => {
  const pools = [
    { poolIndex: 1, gameTeamIds: ["A", "B", "C", "D", "E"] },
    { poolIndex: 2, gameTeamIds: ["F", "G", "H", "I"] },
  ];

  function pairs(rounds: ReturnType<typeof poolRounds>) {
    return rounds.flatMap((round) =>
      round.items.map((item) => ({
        roundNumber: round.roundNumber,
        slot1: item.slot1GameTeamId,
        slot2: item.slot2GameTeamId,
      })),
    );
  }

  it("lists each Round's Matches in Pool order, with no Court and no time", () => {
    assert.deepEqual(
      poolRounds({
        pools: [
          { poolIndex: 2, gameTeamIds: ["D", "E", "F"] },
          { poolIndex: 1, gameTeamIds: ["A", "B", "C"] },
        ],
        roundCount: 3,
      }),
      [
        {
          roundNumber: 1,
          items: [
            { slot1GameTeamId: "B", slot2GameTeamId: "C" },
            { slot1GameTeamId: "E", slot2GameTeamId: "F" },
          ],
        },
        {
          roundNumber: 2,
          items: [
            { slot1GameTeamId: "A", slot2GameTeamId: "C" },
            { slot1GameTeamId: "D", slot2GameTeamId: "F" },
          ],
        },
        {
          roundNumber: 3,
          items: [
            { slot1GameTeamId: "A", slot2GameTeamId: "B" },
            { slot1GameTeamId: "D", slot2GameTeamId: "E" },
          ],
        },
      ],
    );
  });

  it("generates exactly the first R Rounds of the full schedule", () => {
    const full = poolRounds({ pools, roundCount: 5 });
    const partial = poolRounds({ pools, roundCount: 2 });
    assert.deepEqual(
      partial,
      full.filter((round) => round.roundNumber <= 2),
    );
    assert.deepEqual(
      partial.map((round) => round.roundNumber),
      [1, 2],
    );
  });

  it("leaves the smaller Pool without Matches in the Rounds it sits out", () => {
    const matches = pairs(poolRounds({ pools, roundCount: 5 }));
    const smaller = new Set(["F", "G", "H", "I"]);
    for (const match of matches) {
      if (match.roundNumber > 3) {
        assert.equal(smaller.has(match.slot1), false);
        assert.equal(smaller.has(match.slot2), false);
      }
    }
    assert.equal(matches.filter((match) => smaller.has(match.slot1)).length, 6);
  });

  it("starts both Pools' second Pass together with swapped slots", () => {
    const matches = pairs(poolRounds({ pools, roundCount: 10 }));
    const first = matches.filter((match) => match.roundNumber <= 5);
    const second = matches.filter((match) => match.roundNumber > 5);
    assert.deepEqual(
      second,
      first.map((match) => ({
        roundNumber: match.roundNumber + 5,
        slot1: match.slot2,
        slot2: match.slot1,
      })),
    );
    assert.equal(matches.length, 32);
  });

  it("has as many Matches in each Round as the Rounds are sized for", () => {
    for (const { poolSizes, roundCount } of [
      { poolSizes: [4, 4, 4], roundCount: 3 },
      { poolSizes: [5, 5, 4], roundCount: 8 },
      { poolSizes: [6, 6], roundCount: 5 },
      { poolSizes: [12], roundCount: 4 },
    ]) {
      const rounds = poolRounds({
        pools: poolSizes.map((size, poolIndex) => ({
          poolIndex,
          gameTeamIds: Array.from(
            { length: size },
            (_, index) => `${poolIndex}-${index}`,
          ),
        })),
        roundCount,
      });
      assert.deepEqual(
        rounds.map((round) => round.items.length),
        sizeTournamentRounds(poolSizes, roundCount).roundMatches,
        `${poolSizes.join("/")} × ${roundCount} Rounds`,
      );
    }
  });
});
