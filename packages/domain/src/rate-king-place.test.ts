import { describe, expect, it } from "vitest";

import { IDLE_PERIOD_MS } from "./idle";
import { muFromLevel, type LevelBand } from "./level";
import { padelCeilingMu } from "./level-ceiling";
import {
  rateDoublesMatch,
  type DoublesPlayerInput,
} from "./rate-doubles-match";
import {
  KING_PLACE_WINS,
  kingField,
  kingFieldPlayer,
  kingPlaceWins,
  rateKingPlace,
} from "./rate-king-place";

const now = new Date("2026-06-01T12:00:00Z");

function player(mu: number, phi = 200): DoublesPlayerInput {
  return {
    state: { mu, phi, sigma: 0.06, levelBand: "C2" },
    lastRatedAt: now,
  };
}

const pair: [DoublesPlayerInput, DoublesPlayerInput] = [
  player(1500),
  player(1500),
];
const field = { mu: 1500, phi: 200 };

function gain(wins: number, against = field, placed = pair) {
  const [first] = rateKingPlace({ pair: placed, field: against, wins, now });
  return first.after.mu - first.before.mu;
}

describe("kingPlaceWins", () => {
  it("counts first to fourth place as 2, 1, a half and a quarter of a win", () => {
    expect([1, 2, 3, 4].map(kingPlaceWins)).toEqual([...KING_PLACE_WINS]);
    expect(KING_PLACE_WINS).toEqual([2, 1, 0.5, 0.25]);
  });

  it("counts nothing below fourth or without a place", () => {
    expect(kingPlaceWins(5)).toBe(0);
    expect(kingPlaceWins(0)).toBe(0);
    expect(kingPlaceWins(null)).toBe(0);
  });
});

describe("kingField", () => {
  it("is the mean μ and φ of everyone on a court", () => {
    expect(kingField([player(1400, 100), player(1800, 300)], now)).toEqual({
      mu: 1600,
      phi: 200,
    });
  });

  it("is null with nobody on a court", () => {
    expect(kingField([], now)).toBeNull();
  });

  it("reads an idle player's φ after idle inflation", () => {
    const idle = {
      ...player(1500, 100),
      lastRatedAt: new Date(now.getTime() - 6 * IDLE_PERIOD_MS),
    };
    expect(kingField([idle], now)?.phi).toBeGreaterThan(100);
  });
});

describe("rateKingPlace", () => {
  it("moves one win exactly as a won Rated Match against the field", () => {
    const opponent = kingFieldPlayer(field);
    const match = rateDoublesMatch({
      slot1: pair,
      slot2: [opponent, opponent],
      outcome: "slot1",
      weight: 1,
      now,
    }).slot1[0];
    const [first] = rateKingPlace({ pair, field, wins: 1, now });

    expect(first.after).toEqual(match.after);
    expect(first.levelBand).toBe(match.levelBand);
  });

  it("gives each place less than the one above it", () => {
    const gains = KING_PLACE_WINS.map((wins) => gain(wins));

    expect(gains.every((value) => value > 0)).toBe(true);
    expect(gains).toEqual([...gains].sort((a, b) => b - a));
    expect(new Set(gains).size).toBe(4);
  });

  it("blends a part of a win by that part", () => {
    expect(gain(0.5)).toBeCloseTo(gain(1) / 2, 9);
    expect(gain(0.25)).toBeCloseTo(gain(1) / 4, 9);
  });

  it("takes two wins one after the other", () => {
    const [once] = rateKingPlace({ pair, field, wins: 1, now });
    const [again] = rateKingPlace({
      pair: [
        {
          state: { ...once.after, levelBand: once.levelBand },
          lastRatedAt: now,
        },
        {
          state: { ...once.after, levelBand: once.levelBand },
          lastRatedAt: now,
        },
      ],
      field,
      wins: 1,
      now,
    });
    const [twice] = rateKingPlace({ pair, field, wins: 2, now });

    expect(twice.after.mu).toBeCloseTo(again.after.mu, 9);
    expect(twice.before).toEqual(once.before);
  });

  it("gains more against a stronger field and less against a weaker one", () => {
    expect(gain(1, { mu: 1800, phi: 200 })).toBeGreaterThan(gain(1));
    expect(gain(1, { mu: 1200, phi: 200 })).toBeLessThan(gain(1));
    expect(gain(1, { mu: 1200, phi: 200 })).toBeGreaterThan(0);
  });

  it("moves a Provisional player further than a confirmed partner", () => {
    const [provisional, confirmed] = rateKingPlace({
      pair: [player(1500, 350), player(1500, 120)],
      field,
      wins: 1,
      now,
    });

    expect(provisional.after.mu - provisional.before.mu).toBeGreaterThan(
      confirmed.after.mu - confirmed.before.mu,
    );
  });

  it("gives the weaker player of a pair less than the stronger partner", () => {
    const [strong, weak] = rateKingPlace({
      pair: [player(1700), player(1300)],
      field,
      wins: 1,
      now,
    });

    expect(weak.after.mu - weak.before.mu).toBeLessThan(
      strong.after.mu - strong.before.mu,
    );
  });

  it("moves nothing for no wins", () => {
    const [first, second] = rateKingPlace({ pair, field, wins: 0, now });

    expect(first.after.mu).toBe(pair[0].state.mu);
    expect(second.after.phi).toBe(pair[1].state.phi);
  });
});

describe("rateKingPlace under the Lower-band rule and the Level ceiling", () => {
  const ceilingMu = padelCeilingMu(null);
  const at = (
    level: number,
    levelBand: LevelBand,
    rules: Pick<DoublesPlayerInput, "lowerBand" | "ceilingMu"> = {},
  ): DoublesPlayerInput => ({
    state: { mu: muFromLevel(level), phi: 100, sigma: 0.06, levelBand },
    lastRatedAt: now,
    ...rules,
  });
  const rules = { lowerBand: true, ceilingMu };
  const cPlusField = { mu: muFromLevel(3.85), phi: 100 };
  const bMinusField = { mu: muFromLevel(4.55), phi: 100 };
  const place = (
    placed: [DoublesPlayerInput, DoublesPlayerInput],
    against: { mu: number; phi: number },
    wins: number,
  ) => rateKingPlace({ pair: placed, field: against, wins, now });

  it("gives a B- pair a quarter of a win in a field that reads C+", () => {
    const [today] = place([at(4.55, "B3"), at(4.55, "B3")], cPlusField, 1);
    const [ruled] = place(
      [at(4.55, "B3", rules), at(4.55, "B3", rules)],
      cPlusField,
      1,
    );
    const todayGain = today.after.mu - today.before.mu;

    expect(ruled.after.mu - ruled.before.mu).toBeCloseTo(todayGain / 4, 9);
    expect(ruled.lowerBandPart).toBeCloseTo(-0.75 * todayGain, 9);
    expect(ruled.ceilingPart).toBe(0);
    expect(ruled.after.phi).toBe(today.after.phi);
  });

  it("quarters every win of a first place in a C+ field", () => {
    const [today] = place([at(4.55, "B3"), at(4.55, "B3")], cPlusField, 2);
    const [ruled] = place(
      [at(4.55, "B3", rules), at(4.55, "B3", rules)],
      cPlusField,
      2,
    );
    const todayGain = today.after.mu - today.before.mu;
    const ruledGain = ruled.after.mu - ruled.before.mu;

    expect(ruledGain).toBeGreaterThan(0.24 * todayGain);
    expect(ruledGain).toBeLessThan(0.26 * todayGain);
    expect(ruled.lowerBandPart).toBeLessThan(0);
  });

  it("moves a B- pair in a B- field as today", () => {
    const [today] = place([at(4.55, "B3"), at(4.55, "B3")], bMinusField, 2);
    const [ruled] = place(
      [at(4.55, "B3", rules), at(4.55, "B3", rules)],
      bMinusField,
      2,
    );

    expect(ruled.after).toEqual(today.after);
    expect(ruled.lowerBandPart).toBe(0);
    expect(ruled.ceilingPart).toBe(0);
  });

  it("holds a B- pair in a B- field at 4.80", () => {
    const [today] = place([at(4.78, "B3"), at(4.78, "B3")], bMinusField, 2);
    const [ruled] = place(
      [at(4.78, "B3", rules), at(4.78, "B3", rules)],
      bMinusField,
      2,
    );

    expect(today.after.mu).toBeGreaterThan(ceilingMu);
    expect(ruled.after.mu).toBe(ceilingMu);
    expect(ruled.ceilingPart).toBeLessThan(0);
    expect(ruled.lowerBandPart).toBe(0);
  });

  it("keeps φ and σ of a held win as they were", () => {
    const [today] = place([at(4.78, "B3"), at(4.78, "B3")], bMinusField, 1);
    const [ruled] = place(
      [at(4.78, "B3", rules), at(4.78, "B3", rules)],
      bMinusField,
      1,
    );

    expect(today.after.mu).toBeGreaterThan(ceilingMu);
    expect(ruled.after).toEqual({ ...today.after, mu: ceilingMu });
    expect(ruled.ceilingPart).toBeCloseTo(ceilingMu - today.after.mu, 9);
  });

  it("reads coverage once, from the band shown before the award", () => {
    // At 4.30 hysteresis still shows C+, so a C+ field is not a band below;
    // the first win shows B-, which does not cover the second.
    const climbing = (rules: Pick<DoublesPlayerInput, "lowerBand"> = {}) => ({
      ...at(4.3, "C1", rules),
      state: { ...at(4.3, "C1").state, phi: 350 },
    });
    const [once] = place([climbing(), climbing()], cPlusField, 1);
    expect(once.levelBand).toBe("B3");

    const [today] = place([climbing(), climbing()], cPlusField, 2);
    const [ruled] = place(
      [climbing({ lowerBand: true }), climbing({ lowerBand: true })],
      cPlusField,
      2,
    );
    expect(ruled.after).toEqual(today.after);
    expect(ruled.lowerBandPart).toBe(0);
  });

  it("keeps a player covered at the first win covered on every win", () => {
    const [today] = place([at(4.55, "B3"), at(4.55, "B3")], cPlusField, 2);
    const [ruled] = place(
      [
        at(4.55, "B3", { lowerBand: true }),
        at(4.55, "B3", { lowerBand: true }),
      ],
      cPlusField,
      2,
    );
    const steps = [0, 1].reduce(
      (pair) => {
        const [first] = place([pair, pair], cPlusField, 1);
        return {
          ...pair,
          state: { ...first.after, levelBand: first.levelBand },
        };
      },
      at(4.55, "B3", { lowerBand: true }),
    );
    expect(ruled.after.mu).toBeCloseTo(steps.state.mu, 9);
    expect(ruled.after.mu - ruled.before.mu).toBeLessThan(
      0.3 * (today.after.mu - today.before.mu),
    );
  });

  it("rates each player from their own rules", () => {
    const [ruled, partner] = place(
      [at(4.55, "B3", rules), at(4.55, "B3")],
      cPlusField,
      1,
    );

    expect(ruled.lowerBandPart).toBeLessThan(0);
    expect(partner.lowerBandPart).toBe(0);
  });
});
