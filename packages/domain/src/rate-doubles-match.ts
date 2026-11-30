import {
  classicExpectedScore,
  glicko2Step,
  type ClassicGlicko,
  type ClassicGlickoOpponent,
} from "./glicko2";
import { applyIdleInflation } from "./idle";
import {
  bandFromLevel,
  bandWithHysteresis,
  expectedScoreWithinProveIt,
  levelFromMu,
  PROVE_IT_LOSS_FACTOR,
  type LevelBand,
  type RatingGlickoState,
} from "./level";
import { holdAtCeiling } from "./level-ceiling";
import {
  ASSIGNABLE_DISPLAY_LEVEL_BANDS,
  displayLabelFromStoredBand,
  LEVEL_BANDS,
} from "./level-bands";

export type DoublesOutcome = "slot1" | "slot2" | "draw";

export type DoublesPlayerInput = {
  state: RatingGlickoState;
  lastRatedAt: Date | null | undefined;
  /**
   * How many times further a lost Match moves this player's μ, from their
   * Reliability (ADR-0095). 1 when left out.
   */
  lossFactor?: number;
  /**
   * Whether the Prove-it rule covers this player (ADR-0099): a lost Match
   * against a pair at about their level then moves them at least
   * `PROVE_IT_LOSS_FACTOR` times as far.
   */
  proveIt?: boolean;
  /**
   * Whether the Lower-band rule applies to this player (ADR-0117). Left out,
   * the step is today's.
   */
  lowerBand?: boolean;
  /**
   * The μ this player's Level may not rise past (ADR-0118), applied last.
   * Left out or null, the step is today's.
   */
  ceilingMu?: number | null;
};

export type DoublesPlayerResult = {
  before: RatingGlickoState;
  after: ClassicGlicko;
  score: 0 | 0.5 | 1;
  levelBand: LevelBand;
  /** The share of the μ move that low Reliability added to a loss; 0 or below. */
  reliabilityPart: number;
  /**
   * The share of the μ move the Prove-it rule added to a loss beyond what
   * Reliability did; 0 or below. With `reliabilityPart` it makes up the
   * whole extra, never more than the larger factor alone.
   */
  proveItPart: number;
  /**
   * The share of the μ move the Lower-band rule took (ADR-0117); 0 or below.
   * On a win, the gain it removed; on a loss, what it added beyond the larger
   * of Reliability and the Prove-it rule.
   */
  lowerBandPart: number;
  /** The share of the μ move the Level ceiling kept out (ADR-0118); 0 or below. */
  ceilingPart: number;
};

type Pair<T> = [T, T];

/**
 * The Lower-band rule (ADR-0117): from C+, a win over a pair whose average
 * Level reads a whole band letter below counts a quarter, and a loss to one
 * counts one and a half times. The same for every band from C+.
 */
export const LOWER_BAND_FROM_BAND: LevelBand = "C1";
export const LOWER_BAND_WIN_FACTOR = 0.25;
export const LOWER_BAND_LOSS_FACTOR = 1.5;

function letterIndex(band: LevelBand): number {
  return ASSIGNABLE_DISPLAY_LEVEL_BANDS.indexOf(
    displayLabelFromStoredBand(band),
  );
}

/**
 * Whether the Lower-band rule covers a player who shows `own.levelBand`
 * against a pair whose mean μ is `opposingPairMu`. The player's letter is the
 * one they show, or the one their own Level falls in while hysteresis still
 * shows them the band above, so a player at 4.15 showing B- is not a band
 * above a pair at 4.18. Their own partner plays no part.
 */
export function lowerBandCovers(
  own: RatingGlickoState,
  opposingPairMu: number,
): boolean {
  if (
    LEVEL_BANDS.indexOf(own.levelBand) <
    LEVEL_BANDS.indexOf(LOWER_BAND_FROM_BAND)
  ) {
    return false;
  }
  const ownLetter = Math.min(
    letterIndex(own.levelBand),
    letterIndex(bandFromLevel(levelFromMu(own.mu))),
  );
  return letterIndex(bandFromLevel(levelFromMu(opposingPairMu))) < ownLetter;
}

/**
 * How much of the gap to a partner shifts a player's opponent (ADR-0070). At 1
 * both partners share the pair-against-pair expectation; at 0 the partner is
 * ignored, as under ADR-0009.
 */
export const DOUBLES_PARTNER_WEIGHT = 1;

export type RateDoublesMatchInput = {
  slot1: Pair<DoublesPlayerInput>;
  slot2: Pair<DoublesPlayerInput>;
  outcome: DoublesOutcome;
  weight: number;
  now: Date;
};

export type RateDoublesMatchResult = {
  slot1: Pair<DoublesPlayerResult>;
  slot2: Pair<DoublesPlayerResult>;
};

function scoreForSlot(
  outcome: DoublesOutcome,
  slot: "slot1" | "slot2",
): 0 | 0.5 | 1 {
  if (outcome === "draw") {
    return 0.5;
  }
  return outcome === slot ? 1 : 0;
}

function compositeOpponent(
  first: RatingGlickoState,
  second: RatingGlickoState,
): ClassicGlickoOpponent {
  return {
    mu: (first.mu + second.mu) / 2,
    phi: (first.phi + second.phi) / 2,
  };
}

function partnerWeightedOpponent(
  opposingPair: ClassicGlickoOpponent,
  own: RatingGlickoState,
  partner: RatingGlickoState,
): ClassicGlickoOpponent {
  return {
    mu: opposingPair.mu - (DOUBLES_PARTNER_WEIGHT * (partner.mu - own.mu)) / 2,
    phi: opposingPair.phi,
  };
}

function blendWeightedStep(
  before: ClassicGlicko,
  star: ClassicGlicko,
  weight: number,
): ClassicGlicko {
  return {
    mu: before.mu + weight * (star.mu - before.mu),
    phi: before.phi + weight * (star.phi - before.phi),
    sigma: before.sigma + weight * (star.sigma - before.sigma),
  };
}

function inflate(player: DoublesPlayerInput, now: Date): RatingGlickoState {
  const inflated = applyIdleInflation(player.state, player.lastRatedAt, now);
  return {
    mu: inflated.mu,
    phi: inflated.phi,
    sigma: inflated.sigma,
    levelBand: player.state.levelBand,
  };
}

function ratePlayer(args: {
  before: RatingGlickoState;
  opponent: ClassicGlickoOpponent;
  score: 0 | 0.5 | 1;
  weight: number;
  lossFactor: number;
  proveIt: boolean;
  lowerBand: boolean;
  ceilingMu: number | null;
}): DoublesPlayerResult {
  const {
    before,
    opponent,
    score,
    weight,
    lossFactor,
    proveIt,
    lowerBand,
    ceilingMu,
  } = args;
  const star = glicko2Step(before, opponent, score);
  const stepped = blendWeightedStep(before, star, weight);
  const step = stepped.mu - before.mu;
  const reliabilityPart = score === 0 ? (lossFactor - 1) * step : 0;
  const proveItFactor =
    score === 0 &&
    proveIt &&
    expectedScoreWithinProveIt(classicExpectedScore(before.mu, opponent))
      ? PROVE_IT_LOSS_FACTOR
      : 1;
  const proveItPart =
    proveItFactor > lossFactor ? (proveItFactor - lossFactor) * step : 0;
  const earlierLossFactor = Math.max(lossFactor, proveItFactor);
  const lowerBandPart = !lowerBand
    ? 0
    : score === 1
      ? (LOWER_BAND_WIN_FACTOR - 1) * step
      : score === 0 && LOWER_BAND_LOSS_FACTOR > earlierLossFactor
        ? (LOWER_BAND_LOSS_FACTOR - earlierLossFactor) * step
        : 0;
  const earnedMu = stepped.mu + reliabilityPart + proveItPart + lowerBandPart;
  const heldMu =
    ceilingMu === null
      ? earnedMu
      : holdAtCeiling({ muBefore: before.mu, earnedMu, ceilingMu });
  const after = { ...stepped, mu: heldMu };
  return {
    before,
    after,
    score,
    levelBand: bandWithHysteresis(levelFromMu(after.mu), before.levelBand),
    reliabilityPart,
    proveItPart,
    lowerBandPart,
    ceilingPart: heldMu - earnedMu,
  };
}

/**
 * Each player faces the opposing pair as one composite opponent, shifted by
 * half the gap to their partner so the pair shares one expected score, steps
 * once in Glicko-2 by their own φ, and the step is blended by `weight`. Idle
 * RD inflation runs per player before composites are built. A player who
 * lost moves `lossFactor` times as far, or `PROVE_IT_LOSS_FACTOR` times
 * when the Prove-it rule covers them and that is larger (ADR-0099). A
 * player the Lower-band rule covers gains a quarter of a win and loses
 * `LOWER_BAND_LOSS_FACTOR` times, the largest loss factor applying, never
 * the product (ADR-0117). Last, a player with a `ceilingMu` is held there:
 * a win never lifts them past it and nothing is lowered (ADR-0118).
 */
export function rateDoublesMatch(
  input: RateDoublesMatchInput,
): RateDoublesMatchResult {
  const { outcome, weight, now } = input;
  const slot1 = input.slot1.map((player) =>
    inflate(player, now),
  ) as Pair<RatingGlickoState>;
  const slot2 = input.slot2.map((player) =>
    inflate(player, now),
  ) as Pair<RatingGlickoState>;
  const slot1Composite = compositeOpponent(slot1[0], slot1[1]);
  const slot2Composite = compositeOpponent(slot2[0], slot2[1]);
  const slot1Score = scoreForSlot(outcome, "slot1");
  const slot2Score = scoreForSlot(outcome, "slot2");
  const lossFactorOf = (player: DoublesPlayerInput) =>
    Math.max(1, player.lossFactor ?? 1);

  return {
    slot1: [
      ratePlayer({
        before: slot1[0],
        opponent: partnerWeightedOpponent(slot2Composite, slot1[0], slot1[1]),
        score: slot1Score,
        weight,
        lossFactor: lossFactorOf(input.slot1[0]),
        proveIt: input.slot1[0].proveIt ?? false,
        lowerBand:
          (input.slot1[0].lowerBand ?? false) &&
          lowerBandCovers(slot1[0], slot2Composite.mu),
        ceilingMu: input.slot1[0].ceilingMu ?? null,
      }),
      ratePlayer({
        before: slot1[1],
        opponent: partnerWeightedOpponent(slot2Composite, slot1[1], slot1[0]),
        score: slot1Score,
        weight,
        lossFactor: lossFactorOf(input.slot1[1]),
        proveIt: input.slot1[1].proveIt ?? false,
        lowerBand:
          (input.slot1[1].lowerBand ?? false) &&
          lowerBandCovers(slot1[1], slot2Composite.mu),
        ceilingMu: input.slot1[1].ceilingMu ?? null,
      }),
    ],
    slot2: [
      ratePlayer({
        before: slot2[0],
        opponent: partnerWeightedOpponent(slot1Composite, slot2[0], slot2[1]),
        score: slot2Score,
        weight,
        lossFactor: lossFactorOf(input.slot2[0]),
        proveIt: input.slot2[0].proveIt ?? false,
        lowerBand:
          (input.slot2[0].lowerBand ?? false) &&
          lowerBandCovers(slot2[0], slot1Composite.mu),
        ceilingMu: input.slot2[0].ceilingMu ?? null,
      }),
      ratePlayer({
        before: slot2[1],
        opponent: partnerWeightedOpponent(slot1Composite, slot2[1], slot2[0]),
        score: slot2Score,
        weight,
        lossFactor: lossFactorOf(input.slot2[1]),
        proveIt: input.slot2[1].proveIt ?? false,
        lowerBand:
          (input.slot2[1].lowerBand ?? false) &&
          lowerBandCovers(slot2[1], slot1Composite.mu),
        ceilingMu: input.slot2[1].ceilingMu ?? null,
      }),
    ],
  };
}
