"use client";

import { resolveSocialCourtCount } from "@repo/domain/social-courts";
import { socialPlayedEstimateLine } from "@repo/domain/social-estimate";
import {
  buildKnockoutTree,
  buildPoolKnockoutTree,
} from "@repo/domain/tournament-knockout";
import { hasPools, isKnockoutOnly } from "@repo/domain/tournament-rounds";
import { sizeTournamentRounds } from "@repo/domain/tournament-schedule";
import {
  clampQualifiersPerPool,
  DEFAULT_QUALIFIERS_PER_POOL,
  resolveRoundCount,
  sizeFriendlyTournament,
} from "@repo/domain/tournament-sizing";

import { useLocale, useMessages } from "~/components/locale-provider";
import { cn } from "~/lib/utils";

/** `games.byId` carries a Social's Court count (ADR-0117); design fixtures may not. */
export type WithSocialCourtCount = { courtCount?: number | null };

type SocialShape = {
  format: string;
  tournamentShape?: string | null;
  teamsAllowed: number | null;
  poolCount: number | null;
  qualifiersPerPool?: number | null;
};

/** Matches in each Knockout round that follows the groups; none for any other shape. */
export function poolKnockoutRoundMatches(game: SocialShape): number[] {
  if (
    game.tournamentShape !== "groups_then_knockout" ||
    game.poolCount == null
  ) {
    return [];
  }
  const sized = sizeFriendlyTournament(game.teamsAllowed ?? 0, game.poolCount);
  if (!sized.ok) {
    return [];
  }
  const qualifiersPerPool = clampQualifiersPerPool(
    sized.sizing.poolSizes,
    game.qualifiersPerPool ?? DEFAULT_QUALIFIERS_PER_POOL,
  );
  if (qualifiersPerPool == null) {
    return [];
  }
  return [
    ...(buildPoolKnockoutTree({ poolCount: game.poolCount, qualifiersPerPool })
      ?.matchesPerRound ?? []),
  ];
}

/**
 * Matches in each Round a Social plans before its draw, Pool Rounds then
 * Knockout rounds. Null for a shape with no fixed draw to estimate.
 */
export function plannedSocialRoundMatches(
  game: SocialShape & { roundCount: number | null },
): number[] | null {
  if (isKnockoutOnly(game.format, game.tournamentShape)) {
    const tree =
      game.teamsAllowed == null
        ? null
        : buildKnockoutTree({ entrantCount: game.teamsAllowed });
    return tree ? [...tree.matchesPerRound] : null;
  }
  if (!hasPools(game.format, game.poolCount) || game.poolCount == null) {
    return null;
  }
  const sized = sizeFriendlyTournament(game.teamsAllowed ?? 0, game.poolCount);
  if (!sized.ok) {
    return null;
  }
  const roundCount = resolveRoundCount(sized.sizing.poolSizes, game.roundCount);
  if (roundCount == null) {
    return null;
  }
  return [
    ...sizeTournamentRounds(sized.sizing.poolSizes, roundCount).roundMatches,
    ...poolKnockoutRoundMatches(game),
  ];
}

/** The Court count a Social's own screens count with, whatever its age. */
export function socialCourtCountOf(
  game: WithSocialCourtCount & {
    teamsAllowed: number | null;
    recordedCourts: readonly unknown[];
  },
) {
  return resolveSocialCourtCount({
    courtCount: game.courtCount,
    teamsAllowed: game.teamsAllowed,
    recordedCourtCount: game.recordedCourts.length,
  });
}

/**
 * The one line about time a Social's own screen carries (ADR-0117): how long
 * the play takes at its Game length. Nothing without a Game length.
 */
export function SocialEstimateLine({
  roundMatches,
  courtCount,
  matchMinutes,
  windowStart,
  windowEnd,
  className,
}: {
  roundMatches: readonly number[] | null;
  courtCount: number;
  matchMinutes: number | null | undefined;
  windowStart: Date | string | null | undefined;
  windowEnd: Date | string | null | undefined;
  className?: string;
}) {
  const m = useMessages();
  const locale = useLocale();
  const estimate = roundMatches
    ? socialPlayedEstimateLine(
        { roundMatches, courtCount, matchMinutes, windowStart, windowEnd },
        locale,
      )
    : null;
  if (!estimate) {
    return null;
  }
  return (
    <p className={cn("text-meta leading-relaxed", className)}>
      {estimate} {m.socialCreate.played.noClock}
    </p>
  );
}
