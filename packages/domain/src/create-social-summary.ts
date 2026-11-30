import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import type { CreateTournamentShape } from "./create-game-flow";
import type { FriendlyTournamentPlan } from "./create-game-submit";
import { formatGameClock } from "./format-game-start";
import { socialCourtCount } from "./social-courts";
import {
  gameLengthLabel,
  socialDurationLabel,
  socialEstimate,
  socialEstimateLine,
  socialRoundsFitLine,
  type SocialEstimate,
} from "./social-estimate";

export type CreateSocialWindow = { windowStart: Date; windowEnd: Date };

type SummaryInput = {
  plan: FriendlyTournamentPlan;
  tournamentShape: CreateTournamentShape;
  teamCount: number;
  venueCourtCount: number;
  /** Null when the Game length is not set. */
  matchMinutes: number | null;
  /** Null until step 2 has a valid day, start and finish. */
  window: CreateSocialWindow | null;
};

/** Every Round of a fixed draw, Pool Rounds then Knockout rounds, as Matches a Round. */
function fixedRoundMatches(plan: FriendlyTournamentPlan): number[] | null {
  if (plan.knockoutTree) {
    return [...plan.knockoutTree.matchesPerRound];
  }
  if (!plan.rounds || plan.roundsShape) {
    return null;
  }
  return [
    ...plan.rounds.roundMatches,
    ...(plan.poolKnockoutTree?.matchesPerRound ?? []),
  ];
}

/** An open shape plays Rounds of one size for as long as the day lasts. */
function openMatchesPerRound(plan: FriendlyTournamentPlan): number | null {
  if (plan.americano) {
    return plan.americano.matchesPerRound;
  }
  return plan.roundsShape
    ? Math.max(...(plan.rounds?.roundMatches ?? [0]))
    : null;
}

function sum(counts: readonly number[]) {
  return counts.reduce((total, count) => total + count, 0);
}

/** The estimate of a fixed draw at its Game length, or null for an open shape or no Game length. */
export function createSocialEstimate(
  input: SummaryInput,
): SocialEstimate | null {
  const roundMatches = fixedRoundMatches(input.plan);
  if (!roundMatches || !input.window) {
    return null;
  }
  return socialEstimate({
    roundMatches,
    courtCount: socialCourtCount(input),
    matchMinutes: input.matchMinutes,
    ...input.window,
  });
}

export type CreateSocialSummary = {
  title: string;
  line: string;
  /** What the Game length says of the finish; null while it is not set. */
  estimate: string | null;
  /** The play runs past the finish. Said, never refused. */
  runsPast: boolean;
};

/**
 * The card under step 3: what the format and size give, and, with a Game
 * length, whether it fits before the finish.
 */
export function createSocialSummary(
  input: SummaryInput,
  locale: Locale,
): CreateSocialSummary | null {
  const m = messagesFor(locale).socialCreate.summary;
  const { plan } = input;
  const courtCount = socialCourtCount(input);
  const finish = input.window
    ? formatGameClock(input.window.windowEnd, locale)
    : null;

  if (plan.kingOfTheCourt) {
    return {
      title: m.king(courtCount),
      line: finish
        ? m.kingLine(finish)
        : messagesFor(locale).tournamentKing.shape.description,
      estimate: null,
      runsPast: false,
    };
  }

  const openPerRound = openMatchesPerRound(plan);
  if (openPerRound != null) {
    return {
      title: m.matchesARound(openPerRound),
      line: plan.americano ? m.americano(plan.americano.roundMax) : m.rounds,
      estimate:
        input.matchMinutes != null && input.window
          ? socialRoundsFitLine(
              {
                matchesPerRound: openPerRound,
                courtCount,
                matchMinutes: input.matchMinutes,
                ...input.window,
                roundMax: plan.americano?.roundMax,
              },
              locale,
            )
          : null,
      runsPast: false,
    };
  }

  const roundMatches = fixedRoundMatches(plan);
  if (!roundMatches) {
    return null;
  }
  const estimate = createSocialEstimate(input);
  const estimateLine =
    estimate && input.matchMinutes != null && input.window
      ? socialEstimateLine(
          estimate,
          {
            matchMinutes: input.matchMinutes,
            windowEnd: input.window.windowEnd,
          },
          locale,
        )
      : null;
  const poolMatches = plan.rounds?.poolMatches ?? 0;
  const knockoutMatches = sum(plan.poolKnockoutTree?.matchesPerRound ?? []);
  const title = plan.knockoutTree
    ? m.matchesInRounds(sum(roundMatches), roundMatches.length)
    : plan.groupsThenKnockout && knockoutMatches > 0
      ? m.groupsThenKnockout(poolMatches, knockoutMatches)
      : m.matchesInRounds(poolMatches, plan.rounds?.roundCount ?? 0);
  const line = plan.knockoutTree
    ? m.knockoutOnly
    : plan.groupsThenKnockout
      ? m.groupsThenKnockoutLine
      : (plan.sizing?.poolCount ?? 1) === 1
        ? m.oneGroup
        : m.groupsOnly;
  return {
    title,
    line,
    estimate: estimateLine,
    runsPast: (estimate?.overMinutes ?? 0) > 0,
  };
}

/** Matches the whole draw has, or null for an open shape. */
export function createSocialMatchCount(plan: FriendlyTournamentPlan) {
  const roundMatches = fixedRoundMatches(plan);
  return roundMatches ? sum(roundMatches) : null;
}

/** "teams, 6 courts" beside the big number on steps 3 and 4. */
export function createSocialHeaderUnit(
  input: Pick<
    SummaryInput,
    "tournamentShape" | "teamCount" | "venueCourtCount"
  >,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.size;
  const courtCount = socialCourtCount(input);
  return input.tournamentShape === "americano"
    ? m.headerPlayers(input.teamCount * 2, courtCount)
    : m.headerTeams(input.teamCount, courtCount);
}

/** What the Play row reads for a shape with no fixed number of Matches. */
function openPlayValue(input: SummaryInput, locale: Locale) {
  const m = messagesFor(locale).socialCreate.summary;
  const perRound = openMatchesPerRound(input.plan);
  return perRound == null
    ? m.king(socialCourtCount(input))
    : m.matchesARound(perRound);
}

/** The review's Game length and Play rows. */
export function createSocialReviewPlay(input: SummaryInput, locale: Locale) {
  const m = messagesFor(locale).socialCreate.review;
  const matchCount = createSocialMatchCount(input.plan);
  const estimate = createSocialEstimate(input);
  return {
    gameLength: input.plan.kingOfTheCourt
      ? null
      : gameLengthLabel(input.matchMinutes, locale),
    play:
      matchCount == null
        ? openPlayValue(input, locale)
        : estimate
          ? m.playEstimate(
              matchCount,
              socialDurationLabel(estimate.playMinutes, locale),
              formatGameClock(estimate.done, locale),
            )
          : m.playMatches(matchCount),
  };
}
