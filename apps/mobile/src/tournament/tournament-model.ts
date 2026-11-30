import { gameTeamDisplayName } from "@repo/domain/game-side-label";
import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import { resolveSocialCourtCount } from "@repo/domain/social-courts";
import { socialPlayedEstimateLine } from "@repo/domain/social-estimate";
import type {
  TournamentDetails,
  TournamentDetailsMatch,
} from "@repo/domain/tournament-details";
import {
  buildKnockoutTree,
  buildPoolKnockoutTree,
  knockoutMatchLabel,
  knockoutRoundName,
} from "@repo/domain/tournament-knockout";
import { knockoutHeading } from "@repo/domain/tournament-knockout-view";
import { hasKnockout, isKnockoutOnly } from "@repo/domain/tournament-rounds";
import { sizeTournamentRounds } from "@repo/domain/tournament-schedule";
import {
  clampQualifiersPerPool,
  DEFAULT_QUALIFIERS_PER_POOL,
  resolveRoundCount,
  sizeFriendlyTournament,
} from "@repo/domain/tournament-sizing";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

/** A Social as `games.byId` sends it: the details and its Court count (ADR-0117). */
export type SocialDetails = TournamentDetails & {
  courtCount: number | null;
  courtCountStored: boolean;
};

/**
 * The Court count a Social plays on. One from before the count was stored
 * reads the Courts it recorded, or what its size needs.
 */
export function socialCourtCountOf(
  game: Pick<SocialDetails, "courtCount" | "teamsAllowed" | "recordedCourts">,
) {
  return resolveSocialCourtCount({
    courtCount: game.courtCount,
    teamsAllowed: game.teamsAllowed,
    recordedCourtCount: game.recordedCourts.length,
  });
}

type PlannedRoundsGame = Pick<
  TournamentDetails,
  | "format"
  | "tournamentShape"
  | "teamsAllowed"
  | "poolCount"
  | "roundCount"
  | "qualifiersPerPool"
>;

/**
 * Every Round the draw will have before it is posted, as Matches a Round:
 * the Pool Rounds, then the Knockout rounds. Empty for a shape with no fixed
 * draw to count.
 */
export function plannedRoundMatches(game: PlannedRoundsGame): number[] {
  if (game.teamsAllowed == null) {
    return [];
  }
  if (isKnockoutOnly(game.format, game.tournamentShape)) {
    return [
      ...(buildKnockoutTree({ entrantCount: game.teamsAllowed })
        ?.matchesPerRound ?? []),
    ];
  }
  if (game.poolCount == null) {
    return [];
  }
  const sized = sizeFriendlyTournament(game.teamsAllowed, game.poolCount);
  if (!sized.ok) {
    return [];
  }
  const { poolSizes } = sized.sizing;
  const roundCount = resolveRoundCount(poolSizes, game.roundCount);
  if (roundCount == null) {
    return [];
  }
  const poolRounds = sizeTournamentRounds(poolSizes, roundCount).roundMatches;
  if (!hasKnockout(game.format, game.tournamentShape)) {
    return [...poolRounds];
  }
  const qualifiersPerPool = clampQualifiersPerPool(
    poolSizes,
    game.qualifiersPerPool ?? DEFAULT_QUALIFIERS_PER_POOL,
  );
  const knockout =
    qualifiersPerPool == null
      ? null
      : buildPoolKnockoutTree({
          poolCount: game.poolCount,
          qualifiersPerPool,
        });
  return [...poolRounds, ...(knockout?.matchesPerRound ?? [])];
}

/**
 * The one line about time a Social carries before its draw: the estimate at
 * its Game length, then that no Round has a clock time. Null without a Game
 * length, since nothing then says how long the play takes.
 */
export function socialPlayLine(
  game: PlannedRoundsGame &
    Pick<
      SocialDetails,
      | "courtCount"
      | "recordedCourts"
      | "matchMinutes"
      | "windowStart"
      | "windowEnd"
    >,
  locale: Locale,
) {
  const estimate = socialPlayedEstimateLine(
    {
      roundMatches: plannedRoundMatches(game),
      courtCount: socialCourtCountOf(game),
      matchMinutes: game.matchMinutes,
      windowStart: game.windowStart,
      windowEnd: game.windowEnd,
    },
    locale,
  );
  return estimate
    ? `${estimate} ${messagesFor(locale).socialCreate.played.noClock}`
    : null;
}

export type ScorableMatch = {
  id: string;
  heading: string;
  slot1Label: string;
  slot2Label: string;
  sets: TournamentDetailsMatch["sets"];
  needsDecidingSet: boolean;
  note: string | null;
  canEnter: boolean;
  /** The other team's pending score, for the viewer to confirm (ADR-0062). */
  scoreToConfirm: string | null;
  /** The viewer is a Verifier who may stamp the entered score (ADR-0072). */
  canStamp: boolean;
};

function pendingScore(match: TournamentDetailsMatch) {
  const [set] = match.sets;
  if (
    !match.canConfirmScore ||
    set?.slot1GamesWon == null ||
    set.slot2GamesWon == null
  ) {
    return null;
  }
  return `${set.slot1GamesWon}–${set.slot2GamesWon}`;
}

function teamLabel(
  game: TournamentDetails,
  gameTeamId: string | null,
  locale: Locale,
) {
  const team = game.gameTeams.find((entry) => entry.id === gameTeamId);
  return team
    ? gameTeamDisplayName(team, locale)
    : messagesFor(locale).tournament.details.open;
}

function knockoutRoundCount(game: Pick<TournamentDetails, "matches">) {
  return game.matches.reduce(
    (highest, match) => Math.max(highest, match.knockoutRound ?? 0),
    0,
  );
}

export function matchHeading(
  game: Pick<TournamentDetails, "matches">,
  match: Pick<
    TournamentDetailsMatch,
    "roundNumber" | "knockoutRound" | "knockoutPosition"
  >,
  locale: Locale,
) {
  const m = messagesFor(locale);
  if (match.knockoutRound != null) {
    const roundCount = knockoutRoundCount(game);
    if (match.knockoutPosition != null && roundCount > 0) {
      const label = knockoutMatchLabel(
        match.knockoutRound,
        match.knockoutPosition,
        roundCount,
        locale,
        "short",
      );
      const roundName = knockoutRoundName(
        match.knockoutRound,
        roundCount,
        locale,
      );
      return label === roundName
        ? roundName
        : m.mobileTournament.model.knockoutHeading(roundName, label);
    }
    return knockoutHeading(locale);
  }
  return match.roundNumber != null
    ? m.tournament.details.roundN(match.roundNumber)
    : m.mobileTournament.model.matchFallback;
}

export function scorableMatches(
  game: TournamentDetails,
  locale: Locale,
): ScorableMatch[] {
  const decidingSet = messagesFor(locale).tournament.knockoutView.decidingSet;
  return game.matches
    .filter(
      (match) =>
        match.canScoreSets ||
        pendingScore(match) != null ||
        match.canStamp === true,
    )
    .map((match) => {
      const needsDecidingSet =
        match.knockoutRound != null && match.outcome.result === "draw";
      return {
        id: match.id,
        heading: matchHeading(game, match, locale),
        slot1Label: teamLabel(game, match.slot1GameTeamId, locale),
        slot2Label: teamLabel(game, match.slot2GameTeamId, locale),
        sets: match.sets,
        needsDecidingSet,
        note: needsDecidingSet ? decidingSet : null,
        canEnter: match.canScoreSets,
        scoreToConfirm: pendingScore(match),
        canStamp: match.canStamp === true,
      };
    });
}

export type TournamentPlayer = {
  userId: string;
  name: string;
  image: string | null;
  level: string | null;
  guest: boolean;
  phoneNumber: string | null;
};

/**
 * A seated or drawn player on the Tournament, looked up by user id; on an
 * Alone-only Social before posting, a player on the list.
 */
export function tournamentPlayer(
  game: Pick<TournamentDetails, "sides" | "gameTeams"> & {
    registeredPlayers?: TournamentDetails["registeredPlayers"];
  },
  userId: string,
): TournamentPlayer | null {
  for (const side of game.sides) {
    for (const occupant of [side.left, side.right]) {
      if (occupant?.userId === userId) {
        return {
          userId,
          name: occupant.name,
          image: occupant.image ?? null,
          level: occupant.levelBand
            ? displayLabelFromStoredBand(occupant.levelBand)
            : null,
          guest: "guest" in occupant && occupant.guest === true,
          phoneNumber: occupant.phoneNumber ?? null,
        };
      }
    }
  }
  for (const team of game.gameTeams) {
    const member = team.members.find((candidate) => candidate.id === userId);
    if (member) {
      return {
        userId,
        name: member.name,
        image: member.image,
        level: null,
        guest: "guest" in member && member.guest === true,
        phoneNumber: member.phoneNumber ?? null,
      };
    }
  }
  const registered = game.registeredPlayers?.find(
    (player) => player.id === userId,
  );
  if (registered) {
    return {
      userId,
      name: registered.name,
      image: registered.image,
      level: null,
      guest: "guest" in registered && registered.guest === true,
      phoneNumber:
        "phoneNumber" in registered &&
        typeof registered.phoneNumber === "string"
          ? registered.phoneNumber
          : null,
    };
  }
  return null;
}
