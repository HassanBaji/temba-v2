import { GameDetailTiles } from "~/components/games/game-detail-tiles";
import { GameLevelRangePanel } from "~/components/games/game-level-range-panel";
import { GameOccupancyCard } from "~/components/games/game-occupancy-card";
import { GameVenueCard } from "~/components/games/game-venue-card";
import {
  plannedSocialRoundMatches,
  SocialEstimateLine,
  socialCourtCountOf,
} from "~/components/games/social-estimate-line";
import { useLocale, useMessages } from "~/components/locale-provider";
import { SeriesFactRows } from "~/components/series/series-fact-rows";
import { Card } from "~/components/ui/card";
import { tournamentRoundCount } from "@repo/domain/tournament-home";
import { tournamentRoundSummary } from "@repo/domain/tournament-rounds";
import { type RouterOutputs } from "~/trpc/react";

type GameDetail = RouterOutputs["games"]["byId"];

export function GameOverviewPanel({ game }: { game: GameDetail }) {
  const locale = useLocale();
  const m = useMessages();
  const firstMatch = game.matches[0];
  const courtNames = [
    ...new Set([
      ...game.recordedCourts.map((court) => court.name),
      ...game.matches.flatMap((match) =>
        match.courtName ? [match.courtName] : [],
      ),
    ]),
  ];
  const teamOnly = game.registrationMode === "team_only";
  const registeredCount = teamOnly
    ? game.registeredTeamCount
    : game.registeredUserCount;
  const allowed = teamOnly
    ? (game.teamsAllowed ?? 2)
    : (game.playersAllowed ?? 4);

  const rounds = tournamentRoundSummary({
    roundCount: tournamentRoundCount(game),
    windowStart: game.windowStart,
    windowEnd: game.windowEnd,
    locale,
  });

  return (
    <div className="space-y-6">
      <GameDetailTiles
        windowStart={game.windowStart}
        windowEnd={game.windowEnd}
        durationInMinutes={firstMatch?.durationInMinutes}
        pricePerPlayerFils={game.pricePerPlayerFils}
        levelMinTenths={game.levelMinTenths}
        levelMaxTenths={game.levelMaxTenths}
      />

      <GameOccupancyCard
        unit={teamOnly ? "team" : "player"}
        registeredCount={registeredCount}
        allowed={allowed}
        waitlistCount={game.waitlist.length}
        people={game.registeredPlayers}
      />

      {rounds ? (
        <Card variant="raised" className="gap-2">
          <p className="text-eyebrow text-muted-foreground font-medium uppercase tracking-[0.06em]">
            {m.webGame.overview.rounds}
          </p>
          <p className="text-h2 font-bold tabular-nums">
            {rounds.roundCount}
            <span className="text-muted-foreground text-lead font-semibold">
              {" "}
              {m.webGame.overview.roundUnit(rounds.roundCount)}
            </span>
          </p>
          {rounds.dateLines.length > 0 ? (
            <ul className="text-meta text-muted-foreground">
              {rounds.dateLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}
          <SocialEstimateLine
            roundMatches={plannedSocialRoundMatches(game)}
            courtCount={socialCourtCountOf(game)}
            matchMinutes={game.matchMinutes}
            windowStart={game.windowStart}
            windowEnd={game.windowEnd}
            className="text-muted-foreground"
          />
        </Card>
      ) : null}

      <GameVenueCard venue={game.venue} courtNames={courtNames} />

      <SeriesFactRows series={game.series} />

      <GameLevelRangePanel game={game} />
    </div>
  );
}
