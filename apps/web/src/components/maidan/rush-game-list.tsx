"use client";

import { footballSections } from "@repo/domain/football-hub";
import { publicListing } from "@repo/domain/game-audience";
import { hubGameCardPlan } from "@repo/domain/game-card";
import { isPublicGame } from "@repo/domain/game-rating-scope";
import { gameViewerStatus } from "@repo/domain/game-summary-cta";
import { gamesHubEmptySeats } from "@repo/domain/games-hub-empty-states";
import type { Sport } from "@repo/domain/sport";
import { isTournamentMatchRow } from "@repo/domain/tournament-card";
import { isTournamentGamesCardRow } from "@repo/domain/tournament-games-card";
import {
  isDrawnTournament,
  poolRoundLabel,
} from "@repo/domain/tournament-rounds";

import { FootballGameCard } from "~/components/games/football-game-card";
import { GameSummaryCard } from "~/components/games/game-summary-card";
import { TournamentGamesCard } from "~/components/games/tournament-games-card";
import {
  TournamentMatchCard,
  TournamentSummaryCard,
} from "~/components/games/tournament-summary-card";
import { useLocale, useMessages } from "~/components/locale-provider";
import { OtherSportMayHave } from "~/components/sport-context/other-sport-may-have";
import { Hatch } from "~/components/ui/hatch";
import { Skeleton } from "~/components/ui/skeleton";
import { gameHomeHref } from "~/lib/dashboard-paths";
import { cardFrame } from "~/lib/page-layout";
import type { RouterOutputs } from "~/trpc/react";

export type RushGame = RouterOutputs["maidan"]["listRush"][number];

/**
 * Rush's games as the Games hub's Public tab draws the same rows: football in
 * its sections, padel one card after another, each saying where it comes from
 * and how a new player gets in.
 */
export function RushGameList({
  games,
  sport,
  pendingGameId,
  onJoinSeat,
  onJoinWaitlist,
  onRegister,
  onConfirmScore,
}: {
  /** The Sport context's sport: `games` holds only its rows. */
  games: RushGame[];
  sport: Sport;
  pendingGameId: string | null;
  onJoinSeat: (
    gameId: string,
    sideIndex: number,
    position: "left" | "right" | "either",
  ) => void;
  onJoinWaitlist: (game: RushGame) => void;
  onRegister: (gameId: string) => void;
  onConfirmScore: (gameId: string, matchId: string) => void;
}) {
  const locale = useLocale();

  if (sport === "football") {
    return (
      <div data-slot="rush-games" className="flex flex-col gap-6">
        {footballSections(games, new Date(), locale).map((section) => (
          <section
            key={section.key}
            aria-labelledby={`rush-section-${section.key}`}
            className="space-y-3"
          >
            <h2
              id={`rush-section-${section.key}`}
              className="flex items-baseline gap-2"
            >
              <span className="text-title font-semibold tracking-[-0.01em]">
                {section.title}
              </span>
              <span className="text-muted-foreground text-meta">
                {section.meta}
              </span>
            </h2>
            <ul className="flex flex-col gap-3">
              {section.rows.map((game) => (
                <FootballGameCard
                  key={game.id}
                  game={game}
                  listing={publicListing(game, locale)}
                  pending={pendingGameId === game.id}
                  onJoinWaitlist={() => {
                    onJoinWaitlist(game);
                  }}
                  onConfirm={(matchId) => {
                    onConfirmScore(game.id, matchId);
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <ul data-slot="rush-games" className="flex flex-col gap-3">
      {games.map((game, index) => {
        if (isTournamentGamesCardRow(game)) {
          return (
            <TournamentGamesCard
              key={game.id}
              game={{ ...game, myTournament: game.myTournament }}
              lifted={index === 0}
            />
          );
        }
        if (isTournamentMatchRow(game)) {
          return (
            <TournamentMatchCard
              key={game.matchId}
              game={game}
              href={gameHomeHref(game.id)}
            />
          );
        }
        if (
          isDrawnTournament(game.format, game.poolCount, game.tournamentShape)
        ) {
          return (
            <TournamentSummaryCard
              key={game.id}
              game={game}
              href={gameHomeHref(game.id)}
              listing={publicListing(game, locale)}
              actionPending={pendingGameId === game.id}
              onJoinSeat={(sideIndex, position) => {
                onJoinSeat(game.id, sideIndex, position);
              }}
              onJoinWaitlist={() => {
                onJoinWaitlist(game);
              }}
            />
          );
        }
        const { primaryAction, rosterSides, showPartnerJoin, challenge } =
          hubGameCardPlan(game);
        return (
          <GameSummaryCard
            key={game.matchId ?? game.id}
            gameId={game.id}
            name={game.name}
            hasCustomName={game.hasCustomName}
            startTime={game.startTime}
            groupName={game.groupName}
            format={game.format}
            sport={game.sport}
            registrationMode={game.registrationMode}
            canRegister={game.canRegister}
            windowStart={game.windowStart}
            windowEnd={game.windowEnd}
            venueName={game.venue?.name}
            location={game.venue?.city ?? game.venue?.name}
            registeredUserCount={game.registeredUserCount}
            playersAllowed={game.playersAllowed}
            pricePerPlayerFils={game.pricePerPlayerFils}
            levelMinTenths={game.levelMinTenths}
            levelMaxTenths={game.levelMaxTenths}
            sides={rosterSides}
            primaryAction={primaryAction}
            viewerStatus={gameViewerStatus(game)}
            actionPending={pendingGameId === game.id}
            href={gameHomeHref(game.id)}
            showPartnerJoin={showPartnerJoin}
            roundLabel={poolRoundLabel(
              game.roundNumber,
              game.roundCount,
              locale,
            )}
            courtName={game.courtName}
            rated={game.rated}
            ratingScope={game.ratingScope}
            publicGame={isPublicGame(game)}
            challenge={challenge}
            genderTag={game.genderTag}
            joinSettings={game}
            listing={publicListing(game, locale)}
            onJoinSeat={(sideIndex, position) => {
              onJoinSeat(game.id, sideIndex, position);
            }}
            onJoinWaitlist={() => {
              onJoinWaitlist(game);
            }}
            onRegister={() => {
              onRegister(game.id);
            }}
          />
        );
      })}
    </ul>
  );
}

/** Rush with no game of the active sport: an open game drawn with every seat hatched. */
export function RushEmpty({ sport }: { sport: Sport }) {
  const m = useMessages();
  return (
    <section data-slot="rush-empty" className={cardFrame}>
      <div className="flex flex-col gap-[18px] p-5">
        <div aria-hidden="true" className="flex flex-wrap gap-1.5">
          {Array.from({ length: gamesHubEmptySeats(sport) }, (_, index) => (
            <Hatch key={index} className="block size-[34px] rounded-[9px]" />
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-title font-semibold">
            {m.maidan.rush.emptyTitle}
          </h2>
          <p className="text-body text-muted-foreground">
            {m.maidan.rush.emptyCopy}
          </p>
          <OtherSportMayHave />
        </div>
      </div>
    </section>
  );
}

export function RushListSkeleton() {
  const m = useMessages();
  return (
    <div
      role="status"
      aria-busy="true"
      data-slot="rush-skeleton"
      className="flex flex-col gap-3"
    >
      <span className="sr-only">{m.common.loading}</span>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="bg-paper border-rule rounded-card flex flex-col gap-4 border p-5"
        >
          <div className="flex justify-between gap-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-28" />
          </div>
          <Skeleton className="h-12 w-28" />
          <div className="space-y-1">
            <Skeleton className="h-5 w-48 max-w-full" />
            <Skeleton className="h-4 w-32 max-w-full" />
          </div>
          <Skeleton className="h-[46px] w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}
