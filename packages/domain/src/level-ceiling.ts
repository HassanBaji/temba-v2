import { BAND_LOWER_HUNDREDTHS, clampLevel, INITIAL_MU } from "./level";
import {
  ASSIGNABLE_DISPLAY_LEVEL_BANDS,
  displayLabelFromStoredBand,
  LEVEL_BANDS,
  nextDistinctDisplayRung,
  storedBandFromDisplayLabel,
  type AssignableDisplayLevelBand,
  type LevelBand,
  type SelfDeclareChoice,
} from "./level-bands";
import { LEVEL_BAND_MAX_TENTHS } from "./level-range";
import type { Sport } from "./sport";

/**
 * The Level ceiling (ADR-0118): no padel Level rises past the top of its
 * ceiling band by Games. The default is B-; a Rating may carry a higher one
 * (`ratings.ceiling_band`).
 */
export const PADEL_LEVEL_CEILING_BAND: LevelBand = "B3";

/**
 * A padel declaration stops at the default ceiling band: only an Operator
 * places a player above it.
 */
export function padelDeclarationAllowed(choice: SelfDeclareChoice): boolean {
  return (
    choice === "unknown" ||
    LEVEL_BANDS.indexOf(choice) <= LEVEL_BANDS.indexOf(PADEL_LEVEL_CEILING_BAND)
  );
}

export const PADEL_DECLARABLE_BANDS: readonly AssignableDisplayLevelBand[] =
  ASSIGNABLE_DISPLAY_LEVEL_BANDS.filter((band) =>
    padelDeclarationAllowed(storedBandFromDisplayLabel(band)),
  );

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

/**
 * What a Level read sends about its ceiling: the padel Rating's own ceiling
 * band or the default, and whether its Level has reached it. Football has no
 * ceiling.
 */
export function ratingCeiling(args: {
  sport: Sport;
  mu: number;
  ceilingBand: LevelBand | null | undefined;
}): { ceilingBand: LevelBand | null; atCeiling: boolean } {
  if (args.sport !== "padel") {
    return { ceilingBand: null, atCeiling: false };
  }
  return {
    ceilingBand: padelCeilingBand(args.ceilingBand),
    atCeiling: args.mu >= padelCeilingMu(args.ceilingBand),
  };
}

export type LevelCeilingProgress = {
  /** The band the player shows, whose top they can reach and no more. */
  band: AssignableDisplayLevelBand;
  /**
   * The ceiling's Level, while the player shows their ceiling band; null for
   * a Rating kept above its ceiling, which has no top of its band to reach.
   */
  top: number | null;
  /** The way from the bottom of the band shown to the ceiling. */
  percent: number;
  atCeiling: boolean;
  /** The band that comes with official tournaments. */
  next: AssignableDisplayLevelBand;
};

function displayIndex(band: LevelBand) {
  return ASSIGNABLE_DISPLAY_LEVEL_BANDS.indexOf(
    displayLabelFromStoredBand(band),
  );
}

/**
 * The Level card's way up for a player showing their ceiling band or one
 * above it: the next band comes with official tournaments and the ring fills
 * to the ceiling. Null for a player showing a band under their ceiling band,
 * in the top band, or with no ceiling (football): they read the way to the
 * next band as before.
 */
export function levelCeilingProgress(args: {
  levelValue: number;
  levelBand: LevelBand;
  ceilingBand?: LevelBand | null;
  atCeiling?: boolean | null;
}): LevelCeilingProgress | null {
  if (args.ceilingBand == null) {
    return null;
  }
  const next = nextDistinctDisplayRung(args.levelBand);
  if (
    next == null ||
    displayIndex(args.levelBand) < displayIndex(args.ceilingBand)
  ) {
    return null;
  }
  const band = displayLabelFromStoredBand(args.levelBand);
  if (displayIndex(args.levelBand) > displayIndex(args.ceilingBand)) {
    return {
      band,
      top: null,
      percent: 100,
      atCeiling: args.atCeiling === true,
      next,
    };
  }
  const top = ceilingLevelOfBand(args.ceilingBand);
  const lower = Math.min(
    ...LEVEL_BANDS.filter(
      (stored) => displayLabelFromStoredBand(stored) === band,
    ).map((stored) => BAND_LOWER_HUNDREDTHS[stored]),
  );
  const width = Math.round(top * 100) - lower;
  const level = Math.round(clampLevel(args.levelValue) * 100 + 1e-8);
  const percent =
    args.atCeiling === true
      ? 100
      : Math.min(100, Math.max(0, Math.round(((level - lower) / width) * 100)));
  return { band, top, percent, atCeiling: percent >= 100, next };
}
