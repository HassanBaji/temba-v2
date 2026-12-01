import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import {
  formatOvr,
  formatOvrDelta,
  formatOvrPrecise,
  OVR_MAX,
  OVR_MIN,
  OVR_PART_WEIGHTS,
} from "./football-ovr";
import {
  gameRatingScopeLabel,
  groupRatingScopeNote,
  tembaRatingScopeNote,
  type GameRatingScope,
} from "./game-rating-scope";
import { formatPadelLevel, levelFromMu } from "./level";
import { displayLabelFromStoredBand, type LevelBand } from "./level-bands";
import { MIN_BALLOTS } from "./performance-rating";
import { levelMoveSteps } from "./rating-history";

export function unratedLabel(locale: Locale) {
  return messagesFor(locale).common.unrated;
}

export function unratedGameLine(locale: Locale) {
  return messagesFor(locale).game.rating.unratedGameLine;
}

/**
 * A Game's Rating scope (ADR-0053). An endpoint that does not return the
 * scope yet only says whether the Game moves the Temba Level.
 */
export function ratingScopeOf(game: {
  rated: boolean;
  ratingScope?: GameRatingScope | null;
}): GameRatingScope {
  return game.ratingScope ?? (game.rated ? "temba" : "unrated");
}

/**
 * The tag a Game card or row carries: its scope, none when a padel Game is
 * Temba rated. A football Game that counts says so (ADR-0069), and so does a
 * Public Game, which counts only once both sides confirm (ADR-0071).
 */
export function ratingScopeTag(
  game: {
    rated: boolean;
    ratingScope?: GameRatingScope | null;
    sport?: string | null;
    publicGame?: boolean;
  },
  locale: Locale,
): string | null {
  const scope = ratingScopeOf(game);
  if (scope === "temba" && game.publicGame) {
    return messagesFor(locale).rating.scope.temba;
  }
  return scope === "temba" && game.sport !== "football"
    ? null
    : gameRatingScopeLabel(scope, locale, game.sport);
}

/** A Game card names a scope only when the Game counts somewhere; an Unrated Game carries no tag. */
export function gameCardRatingTag(
  game: Parameters<typeof ratingScopeTag>[0],
  locale: Locale,
): string | null {
  return ratingScopeOf(game) === "unrated"
    ? null
    : ratingScopeTag(game, locale);
}

/**
 * The Game details notice for a Game that does not move the Temba Level, and
 * for a football Game or a Public Game that does.
 */
export function ratingScopeNotice(
  scope: GameRatingScope,
  locale: Locale,
  sport?: string | null,
  publicGame = false,
): { title: string; line: string } | null {
  if (scope === "temba" && publicGame) {
    const m = messagesFor(locale).rating;
    return { title: m.scope.temba, line: m.publicGame.countsNote };
  }
  if (scope === "temba" && sport !== "football") {
    return null;
  }
  return {
    title: gameRatingScopeLabel(scope, locale, sport),
    line:
      scope === "temba"
        ? tembaRatingScopeNote(locale, sport)
        : scope === "group"
          ? groupRatingScopeNote(locale, sport)
          : messagesFor(locale).game.rating.unratedGameLine,
  };
}

export type RatingImpactChangeDirection = "up" | "down" | "flat";

/** Absolute Level change, two decimals, sign-free (the arrow glyph carries sign). */
export function ratingImpactChangeMagnitude(levelChange: number): string {
  return Math.abs(levelChange).toFixed(2);
}

export function ratingImpactChangeDirection(
  levelChange: number,
): RatingImpactChangeDirection {
  if (levelChange > 0) {
    return "up";
  }
  if (levelChange < 0) {
    return "down";
  }
  return "flat";
}

/**
 * Standing-sentence copy for the padel Final-phase Rating impact block
 * (game-details redesign, TEM-182) — the block that explains why the
 * viewer's Home level card changed after this Match. Reuses the exact
 * Provisional/confirmed phrasing conventions already shipped on Home
 * (`.scratch/home-level-redesign/spec.md` §3.4, `home-level-block.tsx`)
 * rather than inventing new copy:
 * - the remaining count is exact: Rated Matches in a Verified Group
 *   (ADR-0080).
 * - "confirms"/"confirmed", never "locks in".
 *
 * The Level band renders through the shipped display remap (D / D+ / C /
 * … / A, PR #96), not the raw stored band, matching every other Level
 * surface (`home-level-block.tsx`, `game-lineup-section.tsx`).
 */
export function ratingImpactStandingSentence(args: {
  newLevelBand: LevelBand;
  isProvisional: boolean;
  ratedMatchesRemainingToConfirm: number | null;
  locale: Locale;
}): string {
  const m = messagesFor(args.locale).game.rating;
  const bandLabel = displayLabelFromStoredBand(args.newLevelBand);

  if (args.isProvisional) {
    return m.stillProvisional.padel(bandLabel, remainingToConfirm(args));
  }

  return m.stillConfirmed(bandLabel);
}

function remainingToConfirm(impact: {
  ratedMatchesRemainingToConfirm: number | null;
}) {
  return Math.max(1, impact.ratedMatchesRemainingToConfirm ?? 1);
}

/**
 * Where a counting football Match left the viewer: the OVR it reached, then
 * the verified Matches still to confirm it, or that it is confirmed. Never a
 * band (ADR-0087).
 */
function ovrStandingSentence(args: {
  ovrAfter: number;
  isProvisional: boolean;
  ratedMatchesRemainingToConfirm: number | null;
  locale: Locale;
}): string {
  const m = messagesFor(args.locale).game.rating;
  const ovr = formatOvr(args.ovrAfter);
  return args.isProvisional
    ? m.ovrProvisional(ovr, remainingToConfirm(args))
    : m.ovrConfirmed(ovr);
}

/**
 * What the Prove-it rule added to the viewer's lost padel Match, in μ points,
 * and the band they declared (ADR-0099).
 */
export type ProveItImpact = { part: number; declaredBand: LevelBand };

/** The played Game's line when the Prove-it rule made a loss cost more. */
export function proveItLine(
  proveIt: ProveItImpact | null | undefined,
  locale: Locale,
): string | null {
  if (!proveIt) {
    return null;
  }
  return messagesFor(locale).rating.proveIt.line(
    displayLabelFromStoredBand(proveIt.declaredBand),
  );
}

/**
 * What the Lower-band rule took from the viewer's padel Match, in μ points,
 * and the band they showed before it (ADR-0120).
 */
export type LowerBandImpact = {
  part: number;
  outcome: "won" | "lost";
  band: LevelBand;
};

/** Whether a stored Lower-band share cut a win or added to a loss; null when it took nothing. */
export function lowerBandOutcome(
  part: number | null,
  outcomeScore: number,
): LowerBandImpact["outcome"] | null {
  if (part === null || outcomeScore === 0.5) {
    return null;
  }
  return outcomeScore === 1 ? "won" : "lost";
}

/** A stored Lower-band share as the played Game reads it; null when it took nothing. */
export function lowerBandImpact(event: {
  part: number | null;
  outcomeScore: number;
  band: LevelBand;
}): LowerBandImpact | null {
  const outcome = lowerBandOutcome(event.part, event.outcomeScore);
  return event.part === null || outcome === null
    ? null
    : { part: event.part, outcome, band: event.band };
}

/** The played Game's line when the Lower-band rule cut a win or made a loss cost more. */
export function lowerBandLine(
  lowerBand: LowerBandImpact | null | undefined,
  locale: Locale,
): string | null {
  if (!lowerBand) {
    return null;
  }
  const m = messagesFor(locale).rating.lowerBand;
  const band = displayLabelFromStoredBand(lowerBand.band);
  return lowerBand.outcome === "won" ? m.win(band) : m.loss(band);
}

/** The played Game's line when the Level ceiling held the Match (ADR-0118). */
export function heldAtLine(
  heldAt: LevelBand | null | undefined,
  locale: Locale,
): string | null {
  return heldAt
    ? messagesFor(locale).rating.ceiling.held(
        displayLabelFromStoredBand(heldAt),
      )
    : null;
}

/**
 * What a rated padel Match did to the viewer's Level, read as the padel
 * Level reads everywhere: two decimals, never below 1.00.
 */
export function ratingImpactView(
  ratingImpact: {
    muBefore: number;
    muAfter: number;
    newLevelBand: LevelBand;
    isProvisional: boolean;
    ratedMatchesRemainingToConfirm: number | null;
    proveIt?: ProveItImpact | null;
    lowerBand?: LowerBandImpact | null;
    heldAt?: LevelBand | null;
  },
  locale: Locale,
) {
  const m = messagesFor(locale).game.rating;
  const change =
    levelMoveSteps("padel", ratingImpact.muBefore, ratingImpact.muAfter) / 100;
  const direction = ratingImpactChangeDirection(change);
  const magnitude = ratingImpactChangeMagnitude(change);
  return {
    direction,
    magnitude,
    newLevelLabel: formatPadelLevel(levelFromMu(ratingImpact.muAfter), 2),
    sentence: ratingImpactStandingSentence({ ...ratingImpact, locale }),
    proveItLine: proveItLine(ratingImpact.proveIt, locale),
    lowerBandLine: lowerBandLine(ratingImpact.lowerBand, locale),
    heldAtLine: heldAtLine(ratingImpact.heldAt, locale),
    directionText:
      direction === "up"
        ? m.increasedBy(magnitude)
        : direction === "down"
          ? m.decreasedBy(magnitude)
          : m.unchanged,
  };
}

/** What a counting football Match did to the viewer's OVR. */
export type OvrImpact = {
  before: number;
  after: number;
  resultPart: number;
  outcome: "won" | "drew" | "lost";
  /** The other side's mean OVR before the Match. */
  opponentAverage: number;
  /**
   * The four parts of the move, in OVR points. A part is null on a Match
   * counted before it was written.
   */
  parts: {
    result: number;
    performance: number | null;
    goals: number | null;
    mvp: number | null;
  };
  /** Whether enough players rated the viewer for the ratings part to count. */
  rated: boolean;
  /** The viewer's own goals and their side's goals conceded. */
  goals: { scored: number; conceded: number } | null;
  /** Whether the viewer, someone else or nobody was voted MVP. */
  mvp: "you" | "other" | "none";
};

export type OvrImpactRow = {
  title: string;
  detail: string;
  delta: string;
  spoken: string;
};

export type OvrImpactView = {
  tag: string;
  title: string;
  /** "74 to 75", in whole OVR. */
  aside: string;
  rows: OvrImpactRow[];
  total: OvrImpactRow;
  /** "Keeping ratings honest", once the ratings are part of the move. */
  footnote: string | null;
};

function percentOf(share: number) {
  return Math.round(share * 100);
}

/**
 * Each part in tenths of OVR, rounded so the shown parts add up to the shown
 * move. What rounding leaves over goes to the part with the largest size, and
 * no part is ever shown with a sign the player did not earn: a part gives up
 * tenths only down to zero, then the next largest takes the rest.
 */
export function shownOvrParts(parts: readonly number[], move: number) {
  const tenths = parts.map((part) => Math.round(part * 10));
  let gap =
    Math.round(move * 10) - tenths.reduce((sum, value) => sum + value, 0);
  const largestFirst = parts
    .map((_, index) => index)
    .sort((a, b) => Math.abs(parts[b]!) - Math.abs(parts[a]!));
  for (const index of largestFirst) {
    if (gap === 0) {
      break;
    }
    const part = parts[index]!;
    if (part === 0) {
      continue;
    }
    const step =
      Math.sign(part) === Math.sign(gap)
        ? gap
        : Math.sign(gap) * Math.min(Math.abs(gap), Math.abs(tenths[index]!));
    tenths[index]! += step;
    gap -= step;
  }
  return tenths.map((value) => value / 10 + 0);
}

const OVR_BOUND_TOLERANCE = 1e-6;

/**
 * Where OVR's 40 floor or 99 ceiling cut a move short: the stored parts are
 * what the player earned, and the stored move is what OVR had room for.
 * Null when the move was not cut by at least a tenth.
 */
export function ovrMoveHeldAt(
  ovr: Pick<OvrImpact, "before" | "after" | "parts">,
) {
  const earned =
    ovr.parts.result +
    (ovr.parts.performance ?? 0) +
    (ovr.parts.goals ?? 0) +
    (ovr.parts.mvp ?? 0);
  const heldBack = ovr.after - ovr.before - earned;
  if (Math.round(Math.abs(heldBack) * 10) === 0) {
    return null;
  }
  if (heldBack > 0 && ovr.after <= OVR_MIN + OVR_BOUND_TOLERANCE) {
    return OVR_MIN;
  }
  if (heldBack < 0 && ovr.after >= OVR_MAX - OVR_BOUND_TOLERANCE) {
    return OVR_MAX;
  }
  return null;
}

/**
 * "What moved your OVR": one row per part the Match wrote, then the move in
 * one decimal with where the Level stands. The shown rows add up
 * to the shown move. A move cut at the 40 floor or the 99 ceiling shows each
 * part as earned and one more row for what the bound held back.
 */
export function ovrImpactView(
  impact: {
    ovr: OvrImpact;
    isProvisional: boolean;
    ratedMatchesRemainingToConfirm: number | null;
  },
  locale: Locale,
): OvrImpactView {
  const copy = messagesFor(locale).rating.ovrImpact;
  const { ovr } = impact;
  const move = ovr.after - ovr.before;
  const opponents = formatOvr(ovr.opponentAverage);

  const rows: { title: string; detail: string; part: number }[] = [
    {
      title: copy.result(percentOf(OVR_PART_WEIGHTS.result)),
      detail: copy.outcome[ovr.outcome](opponents),
      part: ovr.parts.result,
    },
  ];
  if (ovr.parts.performance !== null) {
    rows.push({
      title: copy.ratings(percentOf(OVR_PART_WEIGHTS.performance)),
      detail: ovr.rated ? copy.rated : copy.noRating(MIN_BALLOTS),
      part: ovr.parts.performance,
    });
  }
  if (ovr.parts.goals !== null) {
    rows.push({
      title: copy.goals(percentOf(OVR_PART_WEIGHTS.goals)),
      detail: copy.goalsLine(ovr.goals?.scored ?? 0, ovr.goals?.conceded ?? 0),
      part: ovr.parts.goals,
    });
  }
  if (ovr.parts.mvp !== null) {
    rows.push({
      title: copy.mvp(percentOf(OVR_PART_WEIGHTS.mvp)),
      detail:
        ovr.mvp === "you"
          ? copy.mvpYou
          : ovr.mvp === "other"
            ? copy.mvpOther
            : copy.mvpNone,
      part: ovr.parts.mvp,
    });
  }
  const earned = rows.map((row) => row.part);
  const heldAt = ovrMoveHeldAt(ovr);
  const asEarned = earned.map((part) => Math.round(part * 10) / 10);
  const heldBack =
    (Math.round(move * 10) -
      asEarned.reduce((sum, part) => sum + Math.round(part * 10), 0)) /
    10;
  const held =
    heldAt !== null && Math.sign(heldBack) === (heldAt === OVR_MIN ? 1 : -1)
      ? { at: heldAt, amount: heldBack }
      : null;
  const shown = held ? asEarned : shownOvrParts(earned, move);

  const totalTitle = copy.move(
    formatOvrPrecise(ovr.before),
    formatOvrPrecise(ovr.after),
  );
  const totalDelta = formatOvrDelta(move);
  const shownRows = rows.map((row, index) => ({
    title: row.title,
    detail: row.detail,
    delta: formatOvrDelta(shown[index] ?? 0),
  }));
  if (held) {
    const bound = formatOvr(held.at);
    shownRows.push({
      title: copy.heldAt(bound),
      detail:
        held.at === OVR_MIN ? copy.heldFloor(bound) : copy.heldCeiling(bound),
      delta: formatOvrDelta(held.amount),
    });
  }
  return {
    tag: gameRatingScopeLabel("temba", locale, "football"),
    title: copy.title,
    aside: copy.move(formatOvr(ovr.before), formatOvr(ovr.after)),
    rows: shownRows.map((row) => ({
      ...row,
      spoken: copy.spoken(row.title, row.delta),
    })),
    total: {
      title: totalTitle,
      detail: ovrStandingSentence({
        ovrAfter: ovr.after,
        isProvisional: impact.isProvisional,
        ratedMatchesRemainingToConfirm: impact.ratedMatchesRemainingToConfirm,
        locale,
      }),
      delta: totalDelta,
      spoken: copy.spoken(totalTitle, totalDelta),
    },
    footnote: ovr.parts.performance === null ? null : copy.honest,
  };
}
