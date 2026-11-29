import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { formatGameClock } from "./format-game-start";
import { roundWaves } from "./social-courts";
import {
  americanoCourtCount,
  clampAmericanoRounds,
} from "./tournament-americano";

/**
 * How long a Social's Rounds take at its Game length: each Round turns the
 * Courts over once for every Court count of Matches in it. Null with no Game
 * length, since nothing then says how long a game is (ADR-0116).
 */
export function socialPlayMinutes(input: {
  roundMatches: readonly number[];
  courtCount: number;
  matchMinutes: number | null | undefined;
}): number | null {
  if (input.matchMinutes == null || input.courtCount < 1) {
    return null;
  }
  const waves = input.roundMatches.reduce(
    (total, matches) => total + roundWaves(matches, input.courtCount),
    0,
  );
  return waves > 0 ? waves * input.matchMinutes : null;
}

/** Rounds of the same size that fit a window at a Game length. */
export function socialRoundsThatFit(input: {
  windowMinutes: number;
  matchesPerRound: number;
  courtCount: number;
  matchMinutes: number;
}) {
  const roundMinutes =
    roundWaves(input.matchesPerRound, input.courtCount) * input.matchMinutes;
  if (roundMinutes <= 0) {
    return 0;
  }
  return Math.max(0, Math.floor(input.windowMinutes / roundMinutes));
}

/**
 * The Rounds an Americano plays. The Organizer's own number wins; without
 * one it is the Rounds that fit the window at the Game length, or the default
 * when there is no Game length to fit them by (ADR-0116).
 */
export function americanoPlannedRounds(input: {
  roundCount: number | null | undefined;
  players: number;
  courtCount: number;
  matchMinutes: number | null | undefined;
  windowStart: Date | string | null | undefined;
  windowEnd: Date | string | null | undefined;
}) {
  if (
    input.roundCount != null ||
    input.matchMinutes == null ||
    !input.windowStart ||
    !input.windowEnd
  ) {
    return clampAmericanoRounds(input.roundCount, input.players);
  }
  const fit = socialRoundsThatFit({
    windowMinutes: windowMinutesBetween(
      new Date(input.windowStart),
      new Date(input.windowEnd),
    ),
    matchesPerRound: americanoCourtCount(input.players),
    courtCount: input.courtCount,
    matchMinutes: input.matchMinutes,
  });
  return clampAmericanoRounds(Math.max(fit, 1), input.players);
}

export function windowMinutesBetween(windowStart: Date, windowEnd: Date) {
  return Math.max(
    0,
    Math.round((windowEnd.getTime() - windowStart.getTime()) / 60_000),
  );
}

/** "45 min", "2 h" or "2 h 30". */
export function socialDurationLabel(minutes: number, locale: Locale) {
  return messagesFor(locale).socialCreate.duration(
    Math.floor(minutes / 60),
    minutes % 60,
  );
}

export function gameLengthLabel(
  matchMinutes: number | null | undefined,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.gameLength;
  return matchMinutes == null ? m.notSet : m.minutes(matchMinutes);
}

export type SocialEstimate = {
  playMinutes: number;
  done: Date;
  /** Minutes past the finish; zero or less when the play fits. */
  overMinutes: number;
};

export function socialEstimate(input: {
  roundMatches: readonly number[];
  courtCount: number;
  matchMinutes: number | null | undefined;
  windowStart: Date;
  windowEnd: Date;
}): SocialEstimate | null {
  const playMinutes = socialPlayMinutes(input);
  if (playMinutes == null) {
    return null;
  }
  const done = new Date(input.windowStart.getTime() + playMinutes * 60_000);
  return {
    playMinutes,
    done,
    overMinutes: Math.round(
      (done.getTime() - input.windowEnd.getTime()) / 60_000,
    ),
  };
}

/**
 * The estimate under a fixed draw on the create flow. Running past the finish
 * is said, never refused.
 */
export function socialEstimateLine(
  estimate: SocialEstimate,
  input: { matchMinutes: number; windowEnd: Date },
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate;
  const length = m.gameLength.minutes(input.matchMinutes);
  const play = socialDurationLabel(estimate.playMinutes, locale);
  const finish = formatGameClock(input.windowEnd, locale);
  if (estimate.overMinutes === 0) {
    return m.summary.endsAtFinish(length, play, finish);
  }
  const done = formatGameClock(estimate.done, locale);
  return estimate.overMinutes > 0
    ? m.summary.runsPast(
        length,
        play,
        done,
        socialDurationLabel(estimate.overMinutes, locale),
        finish,
      )
    : m.summary.fits(length, play, done, finish);
}

/** The estimate under an open shape: how many of its Rounds the window holds. */
export function socialRoundsFitLine(
  input: {
    matchesPerRound: number;
    courtCount: number;
    matchMinutes: number;
    windowStart: Date;
    windowEnd: Date;
    roundMax?: number;
  },
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate;
  const length = m.gameLength.minutes(input.matchMinutes);
  const finish = formatGameClock(input.windowEnd, locale);
  const fit = socialRoundsThatFit({
    windowMinutes: windowMinutesBetween(input.windowStart, input.windowEnd),
    matchesPerRound: input.matchesPerRound,
    courtCount: input.courtCount,
    matchMinutes: input.matchMinutes,
  });
  const rounds = input.roundMax == null ? fit : Math.min(fit, input.roundMax);
  return rounds < 1
    ? m.summary.noRoundFits(length, finish)
    : m.summary.roundsFit(length, rounds, finish);
}

/** The one estimate line a Social's own screen carries, or null with no Game length. */
export function socialPlayedEstimateLine(
  input: {
    roundMatches: readonly number[];
    courtCount: number;
    matchMinutes: number | null | undefined;
    windowStart: Date | string | null | undefined;
    windowEnd: Date | string | null | undefined;
  },
  locale: Locale,
) {
  if (input.matchMinutes == null || !input.windowStart || !input.windowEnd) {
    return null;
  }
  const estimate = socialEstimate({
    roundMatches: input.roundMatches,
    courtCount: input.courtCount,
    matchMinutes: input.matchMinutes,
    windowStart: new Date(input.windowStart),
    windowEnd: new Date(input.windowEnd),
  });
  if (!estimate) {
    return null;
  }
  const m = messagesFor(locale).socialCreate;
  return m.played.estimate(
    socialDurationLabel(estimate.playMinutes, locale),
    m.gameLength.minutes(input.matchMinutes),
    formatGameClock(estimate.done, locale),
  );
}
