import { describe, expect, it } from "vitest";

import {
  americanoFixedPairNumber,
  americanoFixedPairsFit,
  americanoFixedPairsLeft,
  americanoFixedPartner,
  americanoRoundOf,
  americanoRounds,
  americanoRoundsWithFixedPairs,
  americanoTable,
  americanoWinners,
  clampAmericanoPlayers,
  clampAmericanoRounds,
  isAmericano,
  isAmericanoFixedPair,
  swapInOrder,
  type AmericanoPairing,
} from "./tournament-americano";

const players = (count: number) =>
  Array.from({ length: count }, (_, index) => `p${index + 1}`);

function partnerCounts(pairings: readonly AmericanoPairing[]) {
  const counts = new Map<string, number>();
  for (const pair of pairings.flatMap((pairing) => [
    pairing.slot1,
    pairing.slot2,
  ])) {
    const key = [...pair].sort().join("|");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function opponentMeetings(pairings: ReturnType<typeof americanoRounds>) {
  const counts = new Map<string, number>();
  for (const pairing of pairings) {
    for (const left of pairing.slot1) {
      for (const right of pairing.slot2) {
        const key = [left, right].sort().join("|");
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  return counts;
}

describe("isAmericano", () => {
  it("is the americano shape of a Friendly tournament only", () => {
    expect(isAmericano("friendly_tournament", "americano")).toBe(true);
    expect(isAmericano("americano", null)).toBe(false);
    expect(isAmericano("friendly_tournament", "rounds")).toBe(false);
  });
});

describe("clampAmericanoPlayers and clampAmericanoRounds", () => {
  it("keeps players in fours from 8 to 24", () => {
    expect(clampAmericanoPlayers(3)).toBe(8);
    expect(clampAmericanoPlayers(17)).toBe(16);
    expect(clampAmericanoPlayers(40)).toBe(24);
  });

  it("starts on seven Rounds and stops at everyone with everyone", () => {
    expect(clampAmericanoRounds(null, 16)).toBe(7);
    expect(clampAmericanoRounds(null, 8)).toBe(7);
    expect(clampAmericanoRounds(20, 16)).toBe(15);
    expect(clampAmericanoRounds(0, 16)).toBe(1);
  });
});

describe("americanoRounds", () => {
  it("plays every player once a Round, four to a game", () => {
    const pairings = americanoRounds(players(16), 7);
    expect(pairings).toHaveLength(28);
    for (let round = 1; round <= 7; round += 1) {
      const inRound = americanoRoundOf(pairings, round);
      expect(inRound.map((pairing) => pairing.position)).toEqual([1, 2, 3, 4]);
      const seen = inRound.flatMap((pairing) => [
        ...pairing.slot1,
        ...pairing.slot2,
      ]);
      expect(new Set(seen).size).toBe(16);
    }
  });

  it("never gives anyone the same partner twice, up to everyone with everyone", () => {
    for (const count of [8, 12, 16, 20, 24]) {
      const pairings = americanoRounds(players(count), count - 1);
      expect(Math.max(...partnerCounts(pairings).values())).toBe(1);
    }
  });

  it("caps the Rounds at one fewer than the players", () => {
    const pairings = americanoRounds(players(8), 12);
    expect(Math.max(...pairings.map((pairing) => pairing.roundNumber))).toBe(7);
  });

  it("keeps repeat opponents few: nobody meets anyone three times in a morning", () => {
    const meetings = opponentMeetings(americanoRounds(players(16), 7));
    expect(Math.max(...meetings.values())).toBeLessThanOrEqual(2);
  });

  it("refuses a field that is not in fours", () => {
    expect(americanoRounds(players(10), 3)).toEqual([]);
  });

  it("moves a swapped pair of players in every Round", () => {
    const order = players(8);
    const swapped = americanoRounds(swapInOrder(order, "p1", "p2"), 3);
    const rename = (player: string) =>
      player === "p1" ? "p2" : player === "p2" ? "p1" : player;
    const renamed = americanoRounds(order, 3).map((pairing) => ({
      ...pairing,
      slot1: pairing.slot1.map(rename),
      slot2: pairing.slot2.map(rename),
    }));
    expect(swapped).toEqual(renamed);
  });
});

describe("americanoRounds with fixed pairs", () => {
  const order = players(16);
  const fixed = [
    ["p3", "p9"],
    ["p5", "p12"],
  ] as const;

  it("keeps each fixed pair together in every Round, placed first", () => {
    const pairings = americanoRounds(order, 7, fixed);
    expect(pairings).toHaveLength(28);
    for (let roundNumber = 1; roundNumber <= 7; roundNumber += 1) {
      const round = americanoRoundOf(pairings, roundNumber);
      const sides = round.flatMap((pairing) => [pairing.slot1, pairing.slot2]);
      for (const pair of fixed) {
        expect(sides.some((side) => isAmericanoFixedPair([pair], side))).toBe(
          true,
        );
      }
      expect(round[0]?.slot1).toEqual(fixed[0]);
      expect(new Set(sides.flat()).size).toBe(16);
    }
  });

  it("gives every other player a new partner each Round", () => {
    const pairings = americanoRounds(order, 11, fixed);
    expect(new Set(pairings.map((pairing) => pairing.roundNumber)).size).toBe(
      11,
    );
    const counts = partnerCounts(pairings);
    for (const [key, count] of counts) {
      const fixedKey = fixed.some((pair) => [...pair].sort().join("|") === key);
      expect(count).toBe(fixedKey ? 11 : 1);
    }
  });

  it("stops at one fewer Round than the rotating players", () => {
    const pairings = americanoRounds(order, 15, fixed);
    expect(Math.max(...pairings.map((pairing) => pairing.roundNumber))).toBe(
      11,
    );
  });

  it("ignores a pair with a player who is not playing", () => {
    expect(americanoRounds(order, 7, [["p1", "x"]])).toEqual(
      americanoRounds(order, 7),
    );
  });
});

describe("americanoFixedPairsFit", () => {
  it("needs one more rotating player than there are Rounds", () => {
    expect(
      americanoFixedPairsFit({ players: 16, rounds: 7, fixedPairs: 2 }),
    ).toBe(true);
    expect(
      americanoFixedPairsFit({ players: 16, rounds: 12, fixedPairs: 2 }),
    ).toBe(false);
    expect(
      americanoFixedPairsFit({ players: 8, rounds: 7, fixedPairs: 1 }),
    ).toBe(false);
    expect(
      americanoFixedPairsFit({ players: 8, rounds: 5, fixedPairs: 1 }),
    ).toBe(true);
    expect(
      americanoFixedPairsFit({ players: 8, rounds: 7, fixedPairs: 0 }),
    ).toBe(true);
  });
});

describe("americanoFixedPairsLeft", () => {
  it("counts the pairs that still fit, two at most", () => {
    expect(
      americanoFixedPairsLeft({ players: 16, rounds: 7, fixedPairs: 0 }),
    ).toBe(2);
    expect(
      americanoFixedPairsLeft({ players: 16, rounds: 7, fixedPairs: 1 }),
    ).toBe(1);
    expect(
      americanoFixedPairsLeft({ players: 16, rounds: 7, fixedPairs: 2 }),
    ).toBe(0);
    expect(
      americanoFixedPairsLeft({ players: 8, rounds: 5, fixedPairs: 0 }),
    ).toBe(1);
    expect(
      americanoFixedPairsLeft({ players: 8, rounds: 7, fixedPairs: 0 }),
    ).toBe(0);
  });
});

describe("americanoFixedPartner and americanoFixedPairNumber", () => {
  const fixed = [
    ["a", "b"],
    ["c", "d"],
  ] as const;
  it("reads a player's partner and pair number", () => {
    expect(americanoFixedPartner(fixed, "d")).toBe("c");
    expect(americanoFixedPartner(fixed, "e")).toBeNull();
    expect(americanoFixedPairNumber(fixed, "b")).toBe(1);
    expect(americanoFixedPairNumber(fixed, "c")).toBe(2);
    expect(americanoFixedPairNumber(fixed, "e")).toBeNull();
  });
});

describe("americanoTable", () => {
  it("keeps fixed partners next to each other on a tie", () => {
    const table = americanoTable(
      ["a", "b", "c", "d"],
      [
        {
          slot1: ["a", "c"],
          slot2: ["b", "d"],
          slot1GamesWon: 3,
          slot2GamesWon: 3,
        },
      ],
      [["a", "c"]],
    );
    expect(table.map((row) => row.playerId)).toEqual(["a", "c", "b", "d"]);
  });

  it("gives fixed partners one place, so a pair at the top both win", () => {
    const table = americanoTable(
      ["a", "b", "c", "d"],
      [
        {
          slot1: ["a", "b"],
          slot2: ["c", "d"],
          slot1GamesWon: 4,
          slot2GamesWon: 6,
        },
      ],
      [["c", "d"]],
    );
    expect(table.map((row) => [row.playerId, row.place])).toEqual([
      ["c", 1],
      ["d", 1],
      ["a", 3],
      ["b", 4],
    ]);
    expect(americanoWinners(table).map((row) => row.playerId)).toEqual([
      "c",
      "d",
    ]);
  });

  it("names one winner when nobody at the top is in a fixed pair", () => {
    const table = americanoTable(
      ["a", "b", "c", "d"],
      [
        {
          slot1: ["a", "b"],
          slot2: ["c", "d"],
          slot1GamesWon: 6,
          slot2GamesWon: 4,
        },
      ],
      [["c", "d"]],
    );
    expect(americanoWinners(table).map((row) => row.playerId)).toEqual(["a"]);
  });

  it("ranks players on games won, then difference, then wins", () => {
    const table = americanoTable(
      ["a", "b", "c", "d"],
      [
        {
          slot1: ["a", "b"],
          slot2: ["c", "d"],
          slot1GamesWon: 6,
          slot2GamesWon: 4,
        },
        {
          slot1: ["a", "c"],
          slot2: ["b", "d"],
          slot1GamesWon: 5,
          slot2GamesWon: 5,
        },
      ],
    );
    expect(
      table.map((row) => [row.playerId, row.gamesWon, row.difference]),
    ).toEqual([
      ["a", 11, 2],
      ["b", 11, 2],
      ["c", 9, -2],
      ["d", 9, -2],
    ]);
    expect(table[0]).toMatchObject({
      place: 1,
      played: 2,
      won: 1,
      drawn: 1,
      lost: 0,
    });
    expect(table[3]).toMatchObject({ place: 4, won: 0, drawn: 1, lost: 1 });
  });

  it("lists players with no result at the bottom with zeros", () => {
    const table = americanoTable(["a", "b"], []);
    expect(table.map((row) => row.played)).toEqual([0, 0]);
  });
});

describe("americanoRoundsWithFixedPairs", () => {
  it("keeps the Rounds when there is no fixed pair", () => {
    expect(
      americanoRoundsWithFixedPairs({
        rounds: 10,
        picked: false,
        players: 12,
        fixedPairs: 0,
      }),
    ).toBe(10);
  });

  it("keeps a picked count, which the pairs must then fit", () => {
    expect(
      americanoRoundsWithFixedPairs({
        rounds: 10,
        picked: true,
        players: 12,
        fixedPairs: 2,
      }),
    ).toBe(10);
  });

  it("lowers a count nobody picked to what the rotating players allow", () => {
    expect(
      americanoRoundsWithFixedPairs({
        rounds: 10,
        picked: false,
        players: 12,
        fixedPairs: 2,
      }),
    ).toBe(7);
    expect(
      americanoRoundsWithFixedPairs({
        rounds: 5,
        picked: false,
        players: 12,
        fixedPairs: 2,
      }),
    ).toBe(5);
  });
});
