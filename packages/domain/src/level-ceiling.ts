import { INITIAL_MU } from "./level";
import type { LevelBand } from "./level-bands";
import { LEVEL_BAND_MAX_TENTHS } from "./level-range";

/**
 * The Level ceiling (ADR-0118): no padel Level rises past the top of its
 * ceiling band by Games. The default is B-; a Rating may carry a higher one
 * (`ratings.ceiling_band`).
 */
export const PADEL_LEVEL_CEILING_BAND: LevelBand = "B3";

export function padelCeilingBand(
  ceilingBand: LevelBand | null | undefined,
): LevelBand {
  return ceilingBand ?? PADEL_LEVEL_CEILING_BAND;
}

/**
 * The top of a band is the highest Level every reader calls that band: a
 * Game Level range compares tenths, so B- tops out at 4.80, not 4.89.
 */
export function ceilingLevelOfBand(band: LevelBand): number {
  return LEVEL_BAND_MAX_TENTHS[band] / 10;
}

/** In whole tenths, so 4.80 is μ 2400 exactly rather than a float under it. */
export function ceilingMuOfBand(band: LevelBand): number {
  return INITIAL_MU + (LEVEL_BAND_MAX_TENTHS[band] - 30) * 50;
}

export function padelCeilingMu(
  ceilingBand: LevelBand | null | undefined,
): number {
  return ceilingMuOfBand(padelCeilingBand(ceilingBand));
}

/** The band whose top a ceiling μ is; null when it is no band's top. */
export function bandOfCeilingMu(ceilingMu: number): LevelBand | null {
  const entry = (
    Object.entries(LEVEL_BAND_MAX_TENTHS) as [LevelBand, number][]
  ).find(([band]) => ceilingMuOfBand(band) === ceilingMu);
  return entry ? entry[0] : null;
}

/**
 * A move held at the ceiling: it never rises past it and never lowers a
 * Level, so a Rating already above it can fall but not rise.
 */
export function holdAtCeiling(args: {
  muBefore: number;
  earnedMu: number;
  ceilingMu: number;
}): number {
  return Math.min(args.earnedMu, Math.max(args.muBefore, args.ceilingMu));
}

/**
 * The band a held Match was held at the top of: the band whose top the move
 * stopped on, or, when a Rating already above its ceiling was kept where it
 * was, the Rating's ceiling band.
 */
export function heldAtBand(args: {
  muAfter: number;
  ceilingBand: LevelBand | null | undefined;
}): LevelBand {
  const ceilingBand = padelCeilingBand(args.ceilingBand);
  return args.muAfter <= ceilingMuOfBand(ceilingBand)
    ? (bandOfCeilingMu(args.muAfter) ?? ceilingBand)
    : ceilingBand;
}
