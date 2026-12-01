import type { ClassicGlicko } from "./glicko2";
import { applyIdleInflation } from "./idle";
import {
  bandFromLevel,
  INITIAL_SIGMA,
  levelFromMu,
  type LevelBand,
  type RatingGlickoState,
} from "./level";
import {
  lowerBandCovers,
  rateDoublesMatch,
  type DoublesPlayerInput,
} from "./rate-doubles-match";

/**
 * What each place in a King of the court Final order counts for, first place
 * first: that many wins against the field (ADR-0089). A place below the list
 * moves nothing.
 */
export const KING_PLACE_WINS = [2, 1, 0.5, 0.25] as const;

export function kingPlaceWins(place: number | null | undefined): number {
  return place == null ? 0 : (KING_PLACE_WINS[place - 1] ?? 0);
}

export type KingField = { mu: number; phi: number };

/**
 * The field a Place award is won against: the mean μ and φ of everyone on a
 * court, after idle RD inflation. Null for an empty field.
 */
export function kingField(
  players: readonly DoublesPlayerInput[],
  now: Date,
): KingField | null {
  if (players.length === 0) {
    return null;
  }
  const inflated = players.map((player) =>
    applyIdleInflation(player.state, player.lastRatedAt, now),
  );
  const mean = (pick: (state: ClassicGlicko) => number) =>
    inflated.reduce((sum, state) => sum + pick(state), 0) / inflated.length;
  return { mu: mean((state) => state.mu), phi: mean((state) => state.phi) };
}

/** The field as one player, to stand opposite a placed pair or in for a missing partner. */
export function kingFieldPlayer(field: KingField): DoublesPlayerInput {
  return {
    state: {
      mu: field.mu,
      phi: field.phi,
      sigma: INITIAL_SIGMA,
      levelBand: bandFromLevel(levelFromMu(field.mu)),
    },
    lastRatedAt: null,
  };
}

export type KingPlaceResult = {
  before: RatingGlickoState;
  after: ClassicGlicko;
  levelBand: LevelBand;
  /** What the Lower-band rule took from the award, over every step (ADR-0120); 0 or below. */
  lowerBandPart: number;
  /** What the Level ceiling kept out of the award, over every step (ADR-0118); 0 or below. */
  ceilingPart: number;
};

type Pair<T> = [T, T];

/**
 * Rates a placed pair as `wins` wins against the field, pair against pair as
 * a Rated Match is (ADR-0070). Each whole win is one full step, taken one
 * after the other, and a part of a win is one step blended by that part.
 * Each player keeps their own ceiling on every step. Whether the Lower-band
 * rule covers them is read once, from the band they show before the award
 * against the field's mean as the other pair, and holds for every step, so a
 * step that lifts them a band does not change it (ADR-0120, ADR-0118).
 */
export function rateKingPlace(input: {
  pair: Pair<DoublesPlayerInput>;
  field: KingField;
  wins: number;
  now: Date;
}): Pair<KingPlaceResult> {
  const { now } = input;
  const opponent = kingFieldPlayer(input.field);
  const next = (
    player: DoublesPlayerInput,
    step: { after: ClassicGlicko; levelBand: LevelBand },
  ): DoublesPlayerInput => ({
    ...player,
    state: { ...step.after, levelBand: step.levelBand },
    lastRatedAt: now,
  });
  const coveredOnce = (player: DoublesPlayerInput): DoublesPlayerInput => ({
    ...player,
    lowerBand:
      (player.lowerBand ?? false) &&
      lowerBandCovers(player.state, input.field.mu),
  });
  let pair: Pair<DoublesPlayerInput> = [
    coveredOnce(input.pair[0]),
    coveredOnce(input.pair[1]),
  ];
  let before: Pair<RatingGlickoState> = [pair[0].state, pair[1].state];
  const lowerBandParts: Pair<number> = [0, 0];
  const ceilingParts: Pair<number> = [0, 0];
  let stepped = false;
  let remaining = input.wins;

  while (remaining > 0) {
    const weight = Math.min(1, remaining);
    remaining -= weight;
    const [first, second] = rateDoublesMatch({
      slot1: pair,
      slot2: [opponent, opponent],
      outcome: "slot1",
      weight,
      now,
    }).slot1;
    if (!stepped) {
      before = [first.before, second.before];
      stepped = true;
    }
    lowerBandParts[0] += first.lowerBandPart;
    lowerBandParts[1] += second.lowerBandPart;
    ceilingParts[0] += first.ceilingPart;
    ceilingParts[1] += second.ceilingPart;
    pair = [next(pair[0], first), next(pair[1], second)];
  }

  const result = (index: 0 | 1): KingPlaceResult => {
    const { levelBand, ...after } = pair[index].state;
    return {
      before: before[index],
      after,
      levelBand,
      lowerBandPart: lowerBandParts[index],
      ceilingPart: ceilingParts[index],
    };
  };
  return [result(0), result(1)];
}
