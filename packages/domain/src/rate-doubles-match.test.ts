import { describe, expect, it } from "vitest";

import { glicko2Step } from "./glicko2";
import { IDLE_PERIOD_MS } from "./idle";
import {
  bandFromLevel,
  bandWithHysteresis,
  initialRatingFromChoice,
  levelFromMu,
  muFromLevel,
  type LevelBand,
  type SelfDeclareChoice,
} from "./level";
import { padelCeilingMu } from "./level-ceiling";
import {
  DOUBLES_PARTNER_WEIGHT,
  LOWER_BAND_LOSS_FACTOR,
  LOWER_BAND_WIN_FACTOR,
  lowerBandCovers,
  rateDoublesMatch,
  type DoublesOutcome,
  type DoublesPlayerInput,
} from "./rate-doubles-match";

const now = new Date("2026-06-01T12:00:00Z");

function player(mu: number, phi = 200): DoublesPlayerInput {
  return {
    state: { mu, phi, sigma: 0.06, levelBand: "C2" },
    lastRatedAt: now,
  };
}

const strong: [DoublesPlayerInput, DoublesPlayerInput] = [
  player(1700),
  player(1600),
];
const weak: [DoublesPlayerInput, DoublesPlayerInput] = [
  player(1400),
  player(1500),
];

describe("rateDoublesMatch", () => {
  it("raises the winners and lowers the losers at full weight", () => {
    const result = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot1",
      weight: 1,
      now,
    });

    expect(result.slot1.map((p) => p.score)).toEqual([1, 1]);
    expect(result.slot2.map((p) => p.score)).toEqual([0, 0]);
    for (const winner of result.slot1) {
      expect(winner.after.mu).toBeGreaterThan(winner.before.mu);
    }
    for (const loser of result.slot2) {
      expect(loser.after.mu).toBeLessThan(loser.before.mu);
    }
  });

  it("steps each player against the opposing pair shifted by half the gap to their partner", () => {
    const result = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot1",
      weight: 1,
      now,
    });

    expect(DOUBLES_PARTNER_WEIGHT).toBe(1);
    expect(result.slot1[0].after).toEqual(
      glicko2Step(strong[0].state, { mu: 1500, phi: 200 }, 1),
    );
    expect(result.slot1[1].after).toEqual(
      glicko2Step(strong[1].state, { mu: 1400, phi: 200 }, 1),
    );
    expect(result.slot2[0].after).toEqual(
      glicko2Step(weak[0].state, { mu: 1600, phi: 200 }, 0),
    );
    expect(result.slot2[1].after).toEqual(
      glicko2Step(weak[1].state, { mu: 1700, phi: 200 }, 0),
    );
  });

  it("moves four players of equal μ exactly as the opposing pair's mean did", () => {
    const even: [DoublesPlayerInput, DoublesPlayerInput] = [
      player(1500, 120),
      player(1500, 300),
    ];
    const others: [DoublesPlayerInput, DoublesPlayerInput] = [
      player(1500, 200),
      player(1500, 80),
    ];
    const result = rateDoublesMatch({
      slot1: even,
      slot2: others,
      outcome: "slot1",
      weight: 0.5,
      now,
    });

    const versusSlot2 = { mu: 1500, phi: 140 };
    const versusSlot1 = { mu: 1500, phi: 210 };
    const halfStep = (state: DoublesPlayerInput["state"], score: 0 | 1) => {
      const star = glicko2Step(
        state,
        score === 1 ? versusSlot2 : versusSlot1,
        score,
      );
      return {
        mu: state.mu + 0.5 * (star.mu - state.mu),
        phi: state.phi + 0.5 * (star.phi - state.phi),
        sigma: state.sigma + 0.5 * (star.sigma - state.sigma),
      };
    };
    expect(result.slot1[0].after).toEqual(halfStep(even[0].state, 1));
    expect(result.slot1[1].after).toEqual(halfStep(even[1].state, 1));
    expect(result.slot2[0].after).toEqual(halfStep(others[0].state, 0));
    expect(result.slot2[1].after).toEqual(halfStep(others[1].state, 0));
  });

  it("gives a weak player beside a strong partner less for a win, and the partner more", () => {
    const mixed: [DoublesPlayerInput, DoublesPlayerInput] = [
      player(1300),
      player(1700),
    ];
    const even: [DoublesPlayerInput, DoublesPlayerInput] = [
      player(1500),
      player(1500),
    ];
    const result = rateDoublesMatch({
      slot1: mixed,
      slot2: even,
      outcome: "slot1",
      weight: 1,
      now,
    });

    const pairMean = { mu: 1500, phi: 200 };
    const ignoringPartner = mixed.map(
      (p) => glicko2Step(p.state, pairMean, 1).mu - p.state.mu,
    );
    const gains = result.slot1.map((p) => p.after.mu - p.before.mu);

    expect(gains[0]).toBeGreaterThan(0);
    expect(gains[0]).toBeLessThan(ignoringPartner[0]!);
    expect(gains[1]).toBeGreaterThan(ignoringPartner[1]!);
    expect(gains[0]).toBeCloseTo(gains[1]!, 10);
  });

  it("scores a loss for slot1 when slot2 wins", () => {
    const result = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot2",
      weight: 1,
      now,
    });

    expect(result.slot1.map((p) => p.score)).toEqual([0, 0]);
    expect(result.slot2.map((p) => p.score)).toEqual([1, 1]);
    expect(result.slot1[0].after.mu).toBeLessThan(result.slot1[0].before.mu);
  });

  it("scores a draw as 0.5 and favours the weaker side", () => {
    const result = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "draw",
      weight: 1,
      now,
    });

    for (const p of [...result.slot1, ...result.slot2]) {
      expect(p.score).toBe(0.5);
    }
    expect(result.slot1[0].after.mu).toBeLessThan(result.slot1[0].before.mu);
    expect(result.slot2[0].after.mu).toBeGreaterThan(result.slot2[0].before.mu);
  });

  it("moves ratings half as far at half weight", () => {
    const full = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot1",
      weight: 1,
      now,
    });
    const half = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot1",
      weight: 0.5,
      now,
    });

    const before = strong[0].state;
    const fullDelta = full.slot1[0].after.mu - before.mu;
    const halfDelta = half.slot1[0].after.mu - before.mu;
    expect(halfDelta).toBeCloseTo(fullDelta / 2, 10);
    expect(half.slot1[0].after.phi - before.phi).toBeCloseTo(
      (full.slot1[0].after.phi - before.phi) / 2,
      10,
    );
  });

  it("inflates idle players before rating and reports the inflated state as before", () => {
    const idle: DoublesPlayerInput = {
      state: player(1500, 100).state,
      lastRatedAt: new Date(now.getTime() - 2 * IDLE_PERIOD_MS),
    };
    const result = rateDoublesMatch({
      slot1: [idle, player(1500, 100)],
      slot2: weak,
      outcome: "slot1",
      weight: 1,
      now,
    });

    expect(result.slot1[0].before.phi).toBeGreaterThan(100);
    expect(result.slot1[1].before.phi).toBe(100);
  });

  it("keeps the Level band inside hysteresis", () => {
    const result = rateDoublesMatch({
      slot1: strong,
      slot2: weak,
      outcome: "slot1",
      weight: 0.5,
      now,
    });

    expect(result.slot1[0].levelBand).toBe(
      bandWithHysteresis(levelFromMu(result.slot1[0].after.mu), "C2"),
    );
  });
});

describe("rateDoublesMatch with low Reliability (ADR-0095)", () => {
  const even = (lossFactor?: number): DoublesPlayerInput => ({
    ...player(1500, 150),
    lossFactor,
  });

  it("moves a loser further and leaves a winner alone", () => {
    const plain = rateDoublesMatch({
      slot1: [even(), even()],
      slot2: [even(), even()],
      outcome: "slot1",
      weight: 1,
      now,
    });
    const low = rateDoublesMatch({
      slot1: [even(1.5), even()],
      slot2: [even(1.5), even()],
      outcome: "slot1",
      weight: 1,
      now,
    });

    expect(low.slot1[0].after.mu).toBe(plain.slot1[0].after.mu);
    expect(low.slot1[0].reliabilityPart).toBe(0);

    const plainLoss = plain.slot2[0].after.mu - plain.slot2[0].before.mu;
    const lowLoss = low.slot2[0].after.mu - low.slot2[0].before.mu;
    expect(plainLoss).toBeLessThan(0);
    expect(lowLoss).toBeCloseTo(plainLoss * 1.5, 8);
    expect(low.slot2[0].reliabilityPart).toBeCloseTo(plainLoss * 0.5, 8);
    expect(low.slot2[1].after.mu).toBe(plain.slot2[1].after.mu);
    expect(low.slot2[0].after.phi).toBe(plain.slot2[0].after.phi);
  });

  it("never softens a loss", () => {
    const plain = rateDoublesMatch({
      slot1: [even(), even()],
      slot2: [even(), even()],
      outcome: "slot1",
      weight: 1,
      now,
    });
    const odd = rateDoublesMatch({
      slot1: [even(), even()],
      slot2: [even(0.2), even()],
      outcome: "slot1",
      weight: 1,
      now,
    });
    expect(odd.slot2[0].after.mu).toBe(plain.slot2[0].after.mu);
  });
});

describe("A new padel declarer's first even win against settled players", () => {
  function firstWinMove(choice: SelfDeclareChoice) {
    const start = initialRatingFromChoice(choice, "padel");
    const settled = (): DoublesPlayerInput => ({
      state: { ...start, phi: 100 },
      lastRatedAt: now,
    });
    const result = rateDoublesMatch({
      slot1: [{ state: start, lastRatedAt: now }, settled()],
      slot2: [settled(), settled()],
      outcome: "slot1",
      weight: 1,
      now,
    });
    return levelFromMu(result.slot1[0].after.mu) - levelFromMu(start.mu);
  }

  it("moves a D declarer about 0.11 Level, a C- about 0.17 and a C about 0.23", () => {
    expect(firstWinMove("D3")).toBeCloseTo(0.11, 2);
    expect(firstWinMove("C3")).toBeCloseTo(0.17, 2);
    expect(firstWinMove("C2")).toBeCloseTo(0.23, 2);
  });

  it('still moves "I don\'t know" about 0.35 Level', () => {
    expect(firstWinMove("unknown")).toBeCloseTo(0.35, 1);
  });
});

describe("rateDoublesMatch under the Prove-it rule (ADR-0099)", () => {
  const at = (
    mu: number,
    extra: Partial<DoublesPlayerInput> = {},
  ): DoublesPlayerInput => ({ ...player(mu, 150), ...extra });

  function play(
    loser: DoublesPlayerInput,
    options: {
      partner?: DoublesPlayerInput;
      winners?: [DoublesPlayerInput, DoublesPlayerInput];
      outcome?: "slot1" | "slot2" | "draw";
      weight?: number;
    } = {},
  ) {
    return rateDoublesMatch({
      slot1: options.winners ?? [at(1500), at(1500)],
      slot2: [loser, options.partner ?? at(1500)],
      outcome: options.outcome ?? "slot1",
      weight: options.weight ?? 1,
      now,
    });
  }

  function moveOf(result: { before: { mu: number }; after: { mu: number } }) {
    return result.after.mu - result.before.mu;
  }

  it("moves a covered player who lost to a pair at their level one and a half times as far", () => {
    const plain = play(at(1500));
    const proven = play(at(1500, { proveIt: true }));

    const plainLoss = moveOf(plain.slot2[0]);
    expect(plainLoss).toBeLessThan(0);
    expect(moveOf(proven.slot2[0])).toBeCloseTo(plainLoss * 1.5, 8);
    expect(proven.slot2[0].proveItPart).toBeCloseTo(plainLoss * 0.5, 8);
    expect(proven.slot2[0].reliabilityPart).toBeCloseTo(0, 12);
    expect(proven.slot2[0].after.phi).toBe(plain.slot2[0].after.phi);
    expect(proven.slot2[0].after.sigma).toBe(plain.slot2[0].after.sigma);
  });

  it("moves the partner and both opponents exactly as without the rule", () => {
    const plain = play(at(1500));
    const proven = play(at(1500, { proveIt: true }));

    expect(proven.slot2[1]).toEqual(plain.slot2[1]);
    expect(proven.slot1).toEqual(plain.slot1);
  });

  it("adds nothing on a win or a draw", () => {
    for (const outcome of ["slot2", "draw"] as const) {
      const plain = play(at(1500), { outcome });
      const proven = play(at(1500, { proveIt: true }), { outcome });
      expect(proven.slot2[0].after).toEqual(plain.slot2[0].after);
      expect(proven.slot2[0].proveItPart).toBe(0);
    }
  });

  it("adds nothing when the pair's expected score is below 0.25 or above 0.75", () => {
    const outside: [DoublesPlayerInput, DoublesPlayerInput][] = [
      [at(1800), at(1800)],
      [at(1200), at(1200)],
    ];
    for (const winners of outside) {
      const plain = play(at(1500), { winners });
      const proven = play(at(1500, { proveIt: true }), { winners });
      expect(proven.slot2[0].after).toEqual(plain.slot2[0].after);
      expect(proven.slot2[0].proveItPart).toBe(0);
    }
  });

  it("applies near the edge of the band of even Matches", () => {
    const winners: [DoublesPlayerInput, DoublesPlayerInput] = [
      at(1650),
      at(1650),
    ];
    const proven = play(at(1500, { proveIt: true }), { winners });
    expect(proven.slot2[0].proveItPart).toBeLessThan(0);
  });

  it("reads the pair's shared expected score, not the player's own gap", () => {
    const partner = at(1750);
    const plain = play(at(1250), { partner });
    const proven = play(at(1250, { proveIt: true }), { partner });
    expect(moveOf(proven.slot2[0])).toBeCloseTo(
      moveOf(plain.slot2[0]) * 1.5,
      8,
    );
  });

  it("adds nothing for a player it does not cover", () => {
    const plain = play(at(1500));
    const uncovered = play(at(1500, { proveIt: false }));
    expect(uncovered).toEqual(plain);
  });

  it("takes the larger of its factor and Reliability's, never the product, and the two parts add up", () => {
    const plain = play(at(1500));
    const plainLoss = moveOf(plain.slot2[0]);

    const lowReliability = play(at(1500, { proveIt: true, lossFactor: 1.2 }));
    const covered = lowReliability.slot2[0];
    expect(moveOf(covered)).toBeCloseTo(plainLoss * 1.5, 8);
    expect(covered.reliabilityPart).toBeCloseTo(plainLoss * 0.2, 8);
    expect(covered.proveItPart).toBeCloseTo(plainLoss * 0.3, 8);
    expect(covered.reliabilityPart + covered.proveItPart).toBeCloseTo(
      plainLoss * 0.5,
      8,
    );

    const noReliability = play(at(1500, { proveIt: true, lossFactor: 1.5 }));
    expect(moveOf(noReliability.slot2[0])).toBeCloseTo(plainLoss * 1.5, 8);
    expect(noReliability.slot2[0].proveItPart).toBe(0);
    expect(noReliability.slot2[0].reliabilityPart).toBeCloseTo(
      plainLoss * 0.5,
      8,
    );
  });

  it("scales with the Game's weight", () => {
    const plain = play(at(1500), { weight: 0.5 });
    const proven = play(at(1500, { proveIt: true }), { weight: 0.5 });
    expect(moveOf(proven.slot2[0])).toBeCloseTo(
      moveOf(plain.slot2[0]) * 1.5,
      8,
    );
  });
});

describe("rateDoublesMatch under the Lower-band rule (ADR-0120)", () => {
  type Seat = { level: number; band?: LevelBand; phi?: number };
  type Extra = Partial<Omit<DoublesPlayerInput, "state" | "lastRatedAt">>;

  function seat(
    { level, band, phi = 100 }: Seat,
    extra: Extra = { lowerBand: true },
  ): DoublesPlayerInput {
    return {
      state: {
        mu: muFromLevel(level),
        phi,
        sigma: 0.06,
        levelBand: band ?? bandFromLevel(level),
      },
      lastRatedAt: now,
      ...extra,
    };
  }

  function play(
    own: [Seat, Seat],
    other: [Seat, Seat],
    outcome: DoublesOutcome,
    extra: Extra = { lowerBand: true },
    weight = 1,
  ) {
    return rateDoublesMatch({
      slot1: [seat(own[0], extra), seat(own[1], extra)],
      slot2: [seat(other[0], extra), seat(other[1], extra)],
      outcome,
      weight,
      now,
    });
  }

  function levelMove(result: {
    before: { mu: number };
    after: { mu: number };
  }) {
    return Number(((result.after.mu - result.before.mu) / 500).toFixed(3));
  }

  const pair = (level: number): [Seat, Seat] => [{ level }, { level }];

  // Section 7 of `.scratch/padel-level-ceiling/spec.md`: weight 1, two equal
  // partners, everyone confirmed at φ 100. Moves in Level.
  const rows: {
    name: string;
    own: [Seat, Seat];
    other: [Seat, Seat];
    outcome: DoublesOutcome;
    weight?: number;
    now: number;
    next: number;
  }[] = [
    {
      name: "C+ beats C at weight 0.5",
      own: pair(3.85),
      other: pair(3.15),
      outcome: "slot1",
      weight: 0.5,
      now: 0.007,
      next: 0.002,
    },
    {
      name: "C+ loses to C at weight 0.5",
      own: pair(3.85),
      other: pair(3.15),
      outcome: "slot2",
      weight: 0.5,
      now: -0.047,
      next: -0.07,
    },
    {
      name: "Provisional C+ at φ 250 beats a confirmed C pair",
      own: [
        { level: 3.85, phi: 250 },
        { level: 3.85, phi: 250 },
      ],
      other: pair(3.15),
      outcome: "slot1",
      now: 0.073,
      next: 0.018,
    },
    {
      name: "Provisional C+ at φ 250 loses to a confirmed C pair",
      own: [
        { level: 3.85, phi: 250 },
        { level: 3.85, phi: 250 },
      ],
      other: pair(3.15),
      outcome: "slot2",
      now: -0.495,
      next: -0.743,
    },
    {
      name: "C beats C-, below C+",
      own: pair(3.15),
      other: pair(2.45),
      outcome: "slot1",
      now: 0.014,
      next: 0.014,
    },
    {
      name: "C+ beats C",
      own: pair(3.85),
      other: pair(3.15),
      outcome: "slot1",
      now: 0.014,
      next: 0.003,
    },
    {
      name: "C+ loses to C",
      own: pair(3.85),
      other: pair(3.15),
      outcome: "slot2",
      now: -0.094,
      next: -0.14,
    },
    {
      name: "C+ beats C+",
      own: pair(3.85),
      other: pair(3.85),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
    },
    {
      name: "C+ loses to C+",
      own: pair(3.85),
      other: pair(3.85),
      outcome: "slot2",
      now: -0.052,
      next: -0.052,
    },
    {
      name: "C+ 4.15 beats C+ 3.55, same band though far apart",
      own: pair(4.15),
      other: pair(3.55),
      outcome: "slot1",
      now: 0.017,
      next: 0.017,
    },
    {
      name: "C+ 3.55 beats C 3.45, the edge",
      own: pair(3.55),
      other: pair(3.45),
      outcome: "slot1",
      now: 0.045,
      next: 0.011,
    },
    {
      name: "C+ 3.55 loses to C 3.45, the edge",
      own: pair(3.55),
      other: pair(3.45),
      outcome: "slot2",
      now: -0.059,
      next: -0.088,
    },
    {
      name: "B- beats C+",
      own: pair(4.55),
      other: pair(3.85),
      outcome: "slot1",
      now: 0.014,
      next: 0.003,
    },
    {
      name: "B- loses to C+",
      own: pair(4.55),
      other: pair(3.85),
      outcome: "slot2",
      now: -0.094,
      next: -0.14,
    },
    {
      name: "B- 4.25 beats C+ 4.15, the edge",
      own: pair(4.25),
      other: pair(4.15),
      outcome: "slot1",
      now: 0.045,
      next: 0.011,
    },
    {
      name: "B- 4.25 loses to C+ 4.15, the edge",
      own: pair(4.25),
      other: pair(4.15),
      outcome: "slot2",
      now: -0.059,
      next: -0.088,
    },
    {
      name: "B- beats B-",
      own: pair(4.55),
      other: pair(4.55),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
    },
    {
      name: "B- loses to B-",
      own: pair(4.55),
      other: pair(4.55),
      outcome: "slot2",
      now: -0.052,
      next: -0.052,
    },
    {
      name: "B- 4.76 beats B- 4.55",
      own: pair(4.76),
      other: pair(4.55),
      outcome: "slot1",
      now: 0.037,
      next: 0.037,
    },
    {
      name: "B- 4.80 loses to C+",
      own: pair(4.8),
      other: pair(3.85),
      outcome: "slot2",
      now: -0.101,
      next: -0.152,
    },
    {
      name: "B- with a D+ partner beats two C+",
      own: [{ level: 4.55 }, { level: 1.75 }],
      other: pair(3.85),
      outcome: "slot1",
      now: 0.094,
      next: 0.023,
    },
    {
      name: "B- with a D+ partner loses to two C+",
      own: [{ level: 4.55 }, { level: 1.75 }],
      other: pair(3.85),
      outcome: "slot2",
      now: -0.014,
      next: -0.021,
    },
    {
      name: "B- with a C partner beats two C+",
      own: [{ level: 4.55 }, { level: 3.15 }],
      other: pair(3.85),
      outcome: "slot1",
      now: 0.052,
      next: 0.013,
    },
    {
      name: "B- with a C partner loses to two C+",
      own: [{ level: 4.55 }, { level: 3.15 }],
      other: pair(3.85),
      outcome: "slot2",
      now: -0.052,
      next: -0.077,
    },
    {
      name: "B 5.25 beats B- 4.70",
      own: pair(5.25),
      other: pair(4.7),
      outcome: "slot1",
      now: 0.019,
      next: 0.005,
    },
    {
      name: "B 5.25 loses to B- 4.70",
      own: pair(5.25),
      other: pair(4.7),
      outcome: "slot2",
      now: -0.087,
      next: -0.13,
    },
    {
      name: "B 5.25 beats B 5.25",
      own: pair(5.25),
      other: pair(5.25),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
    },
    {
      name: "B- 4.60 beats B- 4.60",
      own: pair(4.6),
      other: pair(4.6),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
    },
    {
      name: "4.85 showing B- beats B- 4.60",
      own: [
        { level: 4.85, band: "B3" },
        { level: 4.85, band: "B3" },
      ],
      other: pair(4.6),
      outcome: "slot1",
      now: 0.035,
      next: 0.035,
    },
  ];

  it.each(rows)("$name: $now today, $next under the rule", (row) => {
    const today = play(row.own, row.other, row.outcome, {}, row.weight);
    const ruled = play(
      row.own,
      row.other,
      row.outcome,
      { lowerBand: true },
      row.weight,
    );
    expect(levelMove(today.slot1[0])).toBe(row.now);
    expect(levelMove(ruled.slot1[0])).toBe(row.next);
  });

  it("uses the same factors for C+, B-, B, B+ and A", () => {
    const cases: [number, number][] = [
      [3.85, 3.15],
      [4.55, 3.85],
      [5.25, 4.55],
      [5.95, 5.25],
      [6.65, 5.95],
    ];
    for (const [own, other] of cases) {
      for (const [outcome, factor] of [
        ["slot1", LOWER_BAND_WIN_FACTOR],
        ["slot2", LOWER_BAND_LOSS_FACTOR],
      ] as const) {
        const today = play(pair(own), pair(other), outcome, {}).slot1[0];
        const ruled = play(pair(own), pair(other), outcome).slot1[0];
        const step = today.after.mu - today.before.mu;
        expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(step * factor, 8);
        expect(ruled.lowerBandPart).toBeCloseTo(step * (factor - 1), 8);
      }
    }
    expect(LOWER_BAND_WIN_FACTOR).toBe(0.25);
    expect(LOWER_BAND_LOSS_FACTOR).toBe(1.5);
  });

  it("does not grow with the gap", () => {
    for (const other of [3.45, 3.15, 2.45, 1.05]) {
      const today = play(pair(3.55), pair(other), "slot2", {}).slot1[0];
      const ruled = play(pair(3.55), pair(other), "slot2").slot1[0];
      expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(
        (today.after.mu - today.before.mu) * 1.5,
        8,
      );
    }
  });

  it("moves a player below C+, a draw, a pair in the same band and a caller that leaves it out as today", () => {
    const cases: [[Seat, Seat], [Seat, Seat], DoublesOutcome][] = [
      [pair(3.15), pair(2.45), "slot1"],
      [pair(3.15), pair(2.45), "slot2"],
      [pair(3.85), pair(3.15), "draw"],
      [pair(4.55), pair(4.25), "slot1"],
      [pair(4.55), pair(4.25), "slot2"],
    ];
    for (const [own, other, outcome] of cases) {
      const today = play(own, other, outcome, {});
      const ruled = play(own, other, outcome);
      expect(ruled.slot1[0].after).toEqual(today.slot1[0].after);
      expect(ruled.slot1[0].lowerBandPart).toBe(0);
    }
    const leftOut = play(pair(3.85), pair(3.15), "slot2", {});
    const off = play(pair(3.85), pair(3.15), "slot2", { lowerBand: false });
    expect(leftOut).toEqual(off);
    expect(leftOut.slot1[0].lowerBandPart).toBe(0);
  });

  it("reads the letter a player's Level falls in while hysteresis still shows the band above", () => {
    const showingBMinus = {
      mu: muFromLevel(4.15),
      phi: 100,
      sigma: 0.06,
      levelBand: "B3" as const,
    };
    expect(lowerBandCovers(showingBMinus, muFromLevel(4.18))).toBe(false);
    expect(lowerBandCovers(showingBMinus, muFromLevel(3.45))).toBe(true);

    const ruled = play(
      [
        { level: 4.15, band: "B3" },
        { level: 4.15, band: "B3" },
      ],
      pair(4.18),
      "slot2",
    );
    expect(ruled.slot1[0].lowerBandPart).toBe(0);
  });

  it("reads the band a player shows when hysteresis still shows the band below", () => {
    const showingCPlus = {
      mu: muFromLevel(4.25),
      phi: 100,
      sigma: 0.06,
      levelBand: "C1" as const,
    };
    expect(lowerBandCovers(showingCPlus, muFromLevel(3.85))).toBe(false);
    expect(lowerBandCovers(showingCPlus, muFromLevel(3.45))).toBe(true);
  });

  it("covers 3.55 against 3.45 and not 4.15 against 3.55", () => {
    const at = (level: number) => ({
      mu: muFromLevel(level),
      phi: 100,
      sigma: 0.06,
      levelBand: bandFromLevel(level),
    });
    expect(lowerBandCovers(at(3.55), muFromLevel(3.45))).toBe(true);
    expect(lowerBandCovers(at(4.15), muFromLevel(3.55))).toBe(false);
  });

  it("costs a covered loss at Reliability 0 one and a half times, not 2.25", () => {
    const today = play(pair(3.85), pair(3.15), "slot2", {}).slot1[0];
    const ruled = play(pair(3.85), pair(3.15), "slot2", {
      lowerBand: true,
      lossFactor: 1.5,
    }).slot1[0];
    const step = today.after.mu - today.before.mu;
    expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(step * 1.5, 8);
    expect(ruled.reliabilityPart).toBeCloseTo(step * 0.5, 8);
    expect(ruled.lowerBandPart).toBe(0);
  });

  it("adds only what is beyond Reliability when Reliability is partly down", () => {
    const today = play(pair(3.85), pair(3.15), "slot2", {}).slot1[0];
    const ruled = play(pair(3.85), pair(3.15), "slot2", {
      lowerBand: true,
      lossFactor: 1.2,
    }).slot1[0];
    const step = today.after.mu - today.before.mu;
    expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(step * 1.5, 8);
    expect(ruled.reliabilityPart).toBeCloseTo(step * 0.2, 8);
    expect(ruled.lowerBandPart).toBeCloseTo(step * 0.3, 8);
  });

  it("leaves the extra to the Prove-it rule when both cover one loss", () => {
    const today = play(pair(3.55), pair(3.45), "slot2", {}).slot1[0];
    const ruled = play(pair(3.55), pair(3.45), "slot2", {
      lowerBand: true,
      proveIt: true,
    }).slot1[0];
    const step = today.after.mu - today.before.mu;
    expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(step * 1.5, 8);
    expect(ruled.proveItPart).toBeCloseTo(step * 0.5, 8);
    expect(ruled.lowerBandPart).toBe(0);
  });

  it("moves the partner and both opponents exactly as without the rule", () => {
    const own: [Seat, Seat] = [{ level: 4.55 }, { level: 3.15 }];
    for (const outcome of ["slot1", "slot2"] as const) {
      const today = play(own, pair(3.85), outcome, {});
      const ruled = play(own, pair(3.85), outcome);
      expect(ruled.slot1[0].lowerBandPart).toBeLessThan(0);
      expect(ruled.slot1[1]).toEqual(today.slot1[1]);
      expect(ruled.slot2).toEqual(today.slot2);
    }
  });

  it("keeps φ, σ and the band's hysteresis as the step leaves them", () => {
    const today = play(pair(3.85), pair(3.15), "slot2", {}).slot1[0];
    const ruled = play(pair(3.85), pair(3.15), "slot2").slot1[0];
    expect(ruled.after.phi).toBe(today.after.phi);
    expect(ruled.after.sigma).toBe(today.after.sigma);
    expect(ruled.levelBand).toBe(
      bandWithHysteresis(levelFromMu(ruled.after.mu), ruled.before.levelBand),
    );
  });
});

describe("rateDoublesMatch held at the Level ceiling (ADR-0118)", () => {
  type Seat = {
    level: number;
    band?: LevelBand;
    phi?: number;
    ceilingBand?: LevelBand | null;
  };

  function seat(
    { level, band, phi = 100, ceilingBand = null }: Seat,
    rules: boolean,
  ): DoublesPlayerInput {
    return {
      state: {
        mu: muFromLevel(level),
        phi,
        sigma: 0.06,
        levelBand: band ?? bandFromLevel(level),
      },
      lastRatedAt: now,
      ...(rules
        ? { lowerBand: true, ceilingMu: padelCeilingMu(ceilingBand) }
        : {}),
    };
  }

  function play(
    own: [Seat, Seat],
    other: [Seat, Seat],
    outcome: DoublesOutcome,
    rules = true,
  ) {
    return rateDoublesMatch({
      slot1: [seat(own[0], rules), seat(own[1], rules)],
      slot2: [seat(other[0], rules), seat(other[1], rules)],
      outcome,
      weight: 1,
      now,
    });
  }

  function levelMove(result: {
    before: { mu: number };
    after: { mu: number };
  }) {
    return Number(((result.after.mu - result.before.mu) / 500).toFixed(3));
  }

  const pair = (level: number): [Seat, Seat] => [{ level }, { level }];
  const placed = (level: number, band?: LevelBand): [Seat, Seat] => [
    { level, band, ceilingBand: "B2" },
    { level, band, ceilingBand: "B2" },
  ];

  // Section 7 of `.scratch/padel-level-ceiling/spec.md`: weight 1, two equal
  // partners, everyone confirmed at φ 100. Moves in Level.
  const rows: {
    name: string;
    own: [Seat, Seat];
    other: [Seat, Seat];
    outcome: DoublesOutcome;
    now: number;
    next: number;
    held: number;
  }[] = [
    {
      name: "B- at 4.76 beats a B- pair at 4.55",
      own: pair(4.76),
      other: pair(4.55),
      outcome: "slot1",
      now: 0.037,
      next: 0.037,
      held: 0,
    },
    {
      name: "B- at the ceiling beats a B- pair at 4.60",
      own: pair(4.8),
      other: pair(4.6),
      outcome: "slot1",
      now: 0.038,
      next: 0,
      held: -0.038,
    },
    {
      name: "B- at the ceiling loses to a B- pair at 4.60",
      own: pair(4.8),
      other: pair(4.6),
      outcome: "slot2",
      now: -0.066,
      next: -0.066,
      held: 0,
    },
    {
      name: "B- at the ceiling loses to a C+ pair at 3.85",
      own: pair(4.8),
      other: pair(3.85),
      outcome: "slot2",
      now: -0.101,
      next: -0.152,
      held: 0,
    },
    {
      name: "placed B at 5.25 beats a B- pair at 4.70",
      own: placed(5.25),
      other: pair(4.7),
      outcome: "slot1",
      now: 0.019,
      next: 0.005,
      held: 0,
    },
    {
      name: "placed B at 5.25 loses to a B- pair at 4.70",
      own: placed(5.25),
      other: pair(4.7),
      outcome: "slot2",
      now: -0.087,
      next: -0.13,
      held: 0,
    },
    {
      name: "placed B at 5.25 beats another placed B pair",
      own: placed(5.25),
      other: placed(5.25),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
      held: 0,
    },
    {
      name: "placed B at 5.48 beats another placed B pair",
      own: placed(5.48),
      other: placed(5.25),
      outcome: "slot1",
      now: 0.036,
      next: 0.02,
      held: -0.016,
    },
    {
      name: "placed B fallen to 4.60 beats a B- pair at 4.60",
      own: placed(4.6, "B3"),
      other: pair(4.6),
      outcome: "slot1",
      now: 0.052,
      next: 0.052,
      held: 0,
    },
    {
      name: "placed B back at 4.85 beats a B- pair at 4.60",
      own: placed(4.85, "B3"),
      other: pair(4.6),
      outcome: "slot1",
      now: 0.035,
      next: 0.035,
      held: 0,
    },
  ];

  for (const row of rows) {
    it(`holds section 7: ${row.name}`, () => {
      const today = play(row.own, row.other, row.outcome, false).slot1[0];
      const ruled = play(row.own, row.other, row.outcome).slot1[0];
      expect(levelMove(today)).toBe(row.now);
      expect(levelMove(ruled)).toBe(row.next);
      expect(Number((ruled.ceilingPart / 500).toFixed(3)) + 0).toBe(row.held);
    });
  }

  it("ends a win from 4.76 at or under 4.80", () => {
    const ruled = play(pair(4.76), pair(4.55), "slot1").slot1[0];
    expect(ruled.after.mu).toBeLessThanOrEqual(padelCeilingMu(null));
    expect(levelFromMu(ruled.after.mu)).toBeLessThanOrEqual(4.8);
  });

  it("moves a win at 4.80 exactly 0 and keeps what it held out", () => {
    const today = play(pair(4.8), pair(4.6), "slot1", false).slot1[0];
    const ruled = play(pair(4.8), pair(4.6), "slot1").slot1[0];
    expect(ruled.after.mu).toBe(ruled.before.mu);
    expect(ruled.ceilingPart).toBeLessThan(0);
    expect(ruled.after.mu - ruled.ceilingPart).toBeCloseTo(today.after.mu, 9);
  });

  it("leaves a loss at 4.80 unchanged", () => {
    const today = play(pair(4.8), pair(4.6), "slot2", false).slot1[0];
    const ruled = play(pair(4.8), pair(4.6), "slot2").slot1[0];
    expect(ruled.after).toEqual(today.after);
    expect(ruled.ceilingPart).toBe(0);
  });

  it("lets a Rating above its ceiling fall on a loss and never rise on a win", () => {
    const above = pair(5.2);
    const won = play(above, pair(5.2), "slot1").slot1[0];
    expect(won.after.mu).toBe(won.before.mu);
    expect(won.ceilingPart).toBeLessThan(0);
    const lost = play(above, pair(5.2), "slot2");
    const lostToday = play(above, pair(5.2), "slot2", false);
    expect(lost.slot1[0].after).toEqual(lostToday.slot1[0].after);
    expect(lost.slot1[0].after.mu).toBeLessThan(lost.slot1[0].before.mu);
  });

  it("never lowers a Level", () => {
    for (const level of [4.5, 4.79, 4.8, 4.81, 5.5, 6.5]) {
      for (const outcome of ["slot1", "slot2", "draw"] as const) {
        const today = play(pair(level), pair(level), outcome, false).slot1[0];
        const ruled = play(pair(level), pair(level), outcome).slot1[0];
        expect(ruled.after.mu).toBeGreaterThanOrEqual(
          Math.min(today.after.mu, ruled.before.mu),
        );
        expect(ruled.ceilingPart).toBeLessThanOrEqual(0);
      }
    }
  });

  it("raises a Rating with a B ceiling to 5.50 and holds it there", () => {
    const rising = play(placed(5.47), placed(5.47), "slot1").slot1[0];
    expect(rising.after.mu).toBe(padelCeilingMu("B2"));
    expect(levelFromMu(rising.after.mu)).toBe(5.5);
    expect(rising.ceilingPart).toBeLessThan(0);
    const atTop = play(placed(5.5), placed(5.0), "slot1").slot1[0];
    expect(atTop.after.mu).toBe(atTop.before.mu);
  });

  it("still narrows φ on a held win, and keeps σ and the band as the step leaves them", () => {
    const today = play(pair(4.8), pair(4.6), "slot1", false).slot1[0];
    const ruled = play(pair(4.8), pair(4.6), "slot1").slot1[0];
    expect(ruled.after.phi).toBe(today.after.phi);
    expect(ruled.after.phi).toBeLessThan(ruled.before.phi);
    expect(ruled.after.sigma).toBe(today.after.sigma);
    expect(ruled.levelBand).toBe("B3");
  });

  it("is applied after the Lower-band rule, so a quartered win near the ceiling is then held", () => {
    const quartered = rateDoublesMatch({
      slot1: [seat({ level: 4.79 }, false), seat({ level: 4.79 }, false)].map(
        (input) => ({ ...input, lowerBand: true }),
      ) as [DoublesPlayerInput, DoublesPlayerInput],
      slot2: [seat({ level: 3.5 }, false), seat({ level: 3.5 }, false)],
      outcome: "slot1",
      weight: 1,
      now,
    }).slot1[0];
    const held = play(pair(4.79), pair(3.5), "slot1").slot1[0];
    expect(held.lowerBandPart).toBe(quartered.lowerBandPart);
    expect(held.after.mu).toBe(
      Math.min(quartered.after.mu, padelCeilingMu(null)),
    );
    expect(held.ceilingPart).toBeCloseTo(held.after.mu - quartered.after.mu, 9);
  });

  it("moves the partner and both opponents exactly as their own ceilings say", () => {
    const today = play(pair(4.5), pair(4.5), "slot1", false);
    const ruled = play(pair(4.5), pair(4.5), "slot1");
    expect(ruled).toEqual(today);
  });

  it("is today's step when the ceiling is left out or null", () => {
    const today = play(pair(4.8), pair(4.6), "slot1", false);
    const nulled = rateDoublesMatch({
      slot1: [seat(pair(4.8)[0], false), seat(pair(4.8)[1], false)].map(
        (input) => ({ ...input, ceilingMu: null }),
      ) as [DoublesPlayerInput, DoublesPlayerInput],
      slot2: [seat(pair(4.6)[0], false), seat(pair(4.6)[1], false)],
      outcome: "slot1",
      weight: 1,
      now,
    });
    expect(nulled).toEqual(today);
    expect(today.slot1[0].ceilingPart).toBe(0);
  });
});
