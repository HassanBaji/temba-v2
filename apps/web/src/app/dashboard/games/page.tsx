"use client";

import { usePathname, useRouter } from "next/navigation";
import { use } from "react";
import * as React from "react";
import { toast } from "sonner";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { FootballGameCard } from "~/components/games/football-game-card";
import { GameSummaryCard } from "~/components/games/game-summary-card";
import {
  GamesHubPlayedEmpty,
  GamesHubPublicEmpty,
  GamesHubUpcomingEmpty,
} from "~/components/games/games-hub-empty";
import { MatchHistoryCard } from "~/components/games/match-history-card";
import {
  TournamentGamesCard,
  TournamentPlayedCard,
} from "~/components/games/tournament-games-card";
import {
  TournamentMatchCard,
  TournamentSummaryCard,
} from "~/components/games/tournament-summary-card";
import { PageCreateAction } from "~/components/layout/page-create-action";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { registerResultToast } from "~/lib/register-result-toast";
import { publicListing } from "@repo/domain/game-audience";
import { isPublicGame } from "@repo/domain/game-rating-scope";
import {
  filterBySport,
  footballSections,
  sportFilters,
  type SportFilter,
} from "@repo/domain/football-hub";
import { gameJoinResultToast } from "@repo/domain/game-copy";
import {
  gamesHubTabFromQuery,
  gamesHubTabQuery,
} from "@repo/domain/games-hub-tab";
import { hubGameCardPlan, hubWaitlistJoinCall } from "@repo/domain/game-card";
import { gameViewerStatus } from "@repo/domain/game-summary-cta";
import {
  HISTORY_PAGE_SIZE,
  nextHistoryCursor,
} from "@repo/domain/match-history-card";
import { isTournamentMatchRow } from "@repo/domain/tournament-card";
import { AmericanoPlayedCard } from "~/components/games/tournament-americano-played-card";
import { KingPlayedCard } from "~/components/games/tournament-king-played-card";
import { isTournamentGamesCardRow } from "@repo/domain/tournament-games-card";
import {
  isDrawnTournament,
  poolRoundLabel,
} from "@repo/domain/tournament-rounds";
import { invalidateRatingReads } from "~/trpc/invalidate-rating-reads";
import { api, type RouterOutputs } from "~/trpc/react";

type HubGame = RouterOutputs["games"]["listMyGames"][number];
type HistoryRow = RouterOutputs["games"]["listMyMatchHistory"][number];

function GamesHubTabPanel({
  isLoading,
  errorMessage,
  onRetry,
  games: allGames,
  emptyState,
  onJoinSeat,
  onJoinWaitlist,
  onRegister,
  onConfirmScore,
  sportFilter,
  pendingGameId,
  publicTab = false,
}: {
  isLoading: boolean;
  errorMessage?: string;
  onRetry: () => void;
  games?: HubGame[];
  emptyState: React.ReactNode;
  onConfirmScore: (gameId: string, matchId: string) => void;
  sportFilter: SportFilter;
  onJoinSeat: (
    gameId: string,
    sideIndex: number,
    position: "left" | "right" | "either",
  ) => void;
  onJoinWaitlist: (game: HubGame) => void;
  onRegister: (gameId: string) => void;
  pendingGameId: string | null;
  /** The Public tab says where each Game comes from and how a new player gets in. */
  publicTab?: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  if (isLoading) {
    return (
      <div aria-busy="true" aria-live="polite" className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="bg-paper border-rule rounded-card flex flex-col gap-4 overflow-hidden border p-5"
          >
            <div className="flex justify-between gap-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <Skeleton className="h-12 w-28" />
              <Skeleton className="h-5 w-10" />
              <Skeleton className="ms-auto h-4 w-16" />
            </div>
            <div className="space-y-1">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="h-4 w-32 max-w-full" />
            </div>
            <Skeleton className="h-px w-full" />
            <div className="flex gap-4">
              <div className="flex-1 space-y-1">
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-3 w-16" />
              </div>
              <div className="flex-1 space-y-1">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
            <Skeleton className="h-px w-full" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-[46px] flex-1 rounded-lg" />
              <Skeleton className="h-[46px] flex-1 rounded-lg" />
              <Skeleton className="h-3 w-4" />
              <Skeleton className="h-[46px] flex-1 rounded-lg" />
              <Skeleton className="h-[46px] flex-1 rounded-lg" />
            </div>
            <Skeleton className="h-px w-full" />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-24 max-w-full" />
              </div>
              <Skeleton className="h-10 w-24 rounded-sm" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <ErrorState
        title={m.webDashboard.games.errorTitle}
        message={errorMessage}
        onRetry={onRetry}
      />
    );
  }

  if (!allGames) {
    return null;
  }

  const games = filterBySport(allGames, sportFilter);
  if (games.length === 0) {
    return emptyState;
  }

  function footballCard(game: HubGame) {
    return (
      <FootballGameCard
        key={game.id}
        game={game}
        listing={publicTab ? publicListing(game, locale) : null}
        pending={pendingGameId === game.id}
        onJoinWaitlist={() => {
          onJoinWaitlist(game);
        }}
        onConfirm={(matchId) => {
          onConfirmScore(game.id, matchId);
        }}
      />
    );
  }

  if (sportFilter === "football") {
    return (
      <div className="flex flex-col gap-6">
        {footballSections(games, new Date(), locale).map((section) => (
          <section
            key={section.key}
            aria-labelledby={`football-section-${section.key}`}
            className="space-y-3"
          >
            <h2
              id={`football-section-${section.key}`}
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
              {section.rows.map(footballCard)}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {games.map((game, index) => {
        if (game.football) {
          return footballCard(game);
        }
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
              href={`/dashboard/games/${game.id}`}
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
              href={`/dashboard/games/${game.id}`}
              listing={publicTab ? publicListing(game, locale) : null}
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
            href={`/dashboard/games/${game.id}`}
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
            listing={publicTab ? publicListing(game, locale) : null}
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

function HistoryTabPanel({
  isLoading,
  errorMessage,
  onRetry,
  rows,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  emptyState,
}: {
  isLoading: boolean;
  errorMessage?: string;
  onRetry: () => void;
  rows?: HistoryRow[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  emptyState: React.ReactNode;
}) {
  const m = useMessages();
  if (isLoading) {
    return (
      <div aria-busy="true" aria-live="polite" className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="bg-paper border-rule rounded-card flex flex-col gap-4 overflow-hidden border p-5"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="mt-0.5 size-6 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-6 w-40 max-w-full" />
                <Skeleton className="h-4 w-48 max-w-full" />
              </div>
              <Skeleton className="mt-1 h-3 w-16 shrink-0" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-[52px] w-full rounded-lg" />
              <Skeleton className="h-[52px] w-full rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (errorMessage) {
    return (
      <ErrorState
        title={m.webDashboard.games.errorTitle}
        message={errorMessage}
        onRetry={onRetry}
      />
    );
  }

  if (!rows) {
    return null;
  }

  if (rows.length === 0) {
    return emptyState;
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {rows.map((row) =>
          row.americano ? (
            <AmericanoPlayedCard
              key={row.matchId}
              game={{ ...row, americano: row.americano }}
            />
          ) : row.kingOfTheCourt ? (
            <KingPlayedCard
              key={row.matchId}
              game={{ ...row, kingOfTheCourt: row.kingOfTheCourt }}
            />
          ) : isTournamentGamesCardRow(row) ? (
            <TournamentPlayedCard
              key={row.matchId}
              game={{ ...row, myTournament: row.myTournament }}
            />
          ) : (
            <MatchHistoryCard key={row.matchId} row={row} />
          ),
        )}
      </ul>
      <LoadMoreSentinel
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        onLoadMore={onLoadMore}
      />
    </>
  );
}

function LoadMoreSentinel({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}) {
  const m = useMessages();
  const ref = React.useRef<HTMLDivElement>(null);
  const onLoadMoreRef = React.useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !hasNextPage || isFetchingNextPage) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        onLoadMoreRef.current();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage]);

  if (!hasNextPage) {
    return null;
  }

  return (
    <div ref={ref} className="mt-3 flex justify-center">
      <Button
        variant="outline"
        disabled={isFetchingNextPage}
        onClick={onLoadMore}
      >
        {isFetchingNextPage ? m.common.loading : m.webDashboard.games.loadMore}
      </Button>
    </div>
  );
}

function SportFilterButtons({
  sportFilter,
  onSportFilter,
}: {
  sportFilter: SportFilter;
  onSportFilter: (filter: SportFilter) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <div
      role="radiogroup"
      aria-label={m.team.sportLabel}
      className="flex flex-wrap gap-2"
    >
      {sportFilters(locale).map((entry) => (
        <Button
          key={entry.key}
          type="button"
          size="sm"
          role="radio"
          aria-checked={entry.key === sportFilter}
          variant={entry.key === sportFilter ? "default" : "outline"}
          onClick={() => onSportFilter(entry.key)}
        >
          {entry.label}
        </Button>
      ))}
    </div>
  );
}

function TabCount({ count }: { count: number | undefined }) {
  if (!count) {
    return null;
  }

  return (
    <span className="text-muted-foreground group-data-[state=active]/tab:text-on-control-muted">
      {count}
    </span>
  );
}

export default function GamesHubPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const query = use(searchParams);
  const tabParam = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const tab = gamesHubTabFromQuery(tabParam);
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? "/dashboard/games";

  function setTab(next: string) {
    const resolved = gamesHubTabFromQuery(next);
    if (resolved === tab) {
      return;
    }
    router.replace(`${pathname}${gamesHubTabQuery(resolved)}`, {
      scroll: false,
    });
  }

  const myGames = api.games.listMyGames.useQuery({ groupTournaments: true });
  const history = api.games.listMyMatchHistory.useInfiniteQuery(
    {
      limit: HISTORY_PAGE_SIZE,
      groupTournaments: true,
      kingOfTheCourt: true,
      americano: true,
    },
    {
      getNextPageParam: nextHistoryCursor,
    },
  );
  const historyRows = React.useMemo(
    () => history.data?.pages.flat(),
    [history.data],
  );
  const utils = api.useUtils();

  async function refreshLists() {
    await Promise.all([
      utils.games.listMyGames.invalidate(),
      utils.games.listMyMatchHistory.invalidate(),
      utils.games.listPublicPickup.invalidate(),
      utils.users.home.invalidate(),
      utils.games.byId.invalidate(),
    ]);
  }

  const registerSeat = api.games.registerSeat.useMutation({
    onSuccess: async (result) => {
      toast.success(gameJoinResultToast(result, locale));
      await refreshLists();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await refreshLists();
    },
  });

  const register = api.games.register.useMutation({
    onSuccess: async (result) => {
      toast.success(registerResultToast(result, locale));
      await refreshLists();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await refreshLists();
    },
  });

  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: async () => {
      toast.success(m.webDashboard.games.scoreConfirmedToast);
      await Promise.all([refreshLists(), invalidateRatingReads(utils)]);
    },
    onError: toastGlobalFormError,
  });
  const [sportFilter, setSportFilter] = React.useState<SportFilter>("all");
  const publicGames = api.games.listPublicPickup.useQuery();

  const pendingGameId =
    (registerSeat.isPending ? registerSeat.variables?.gameId : null) ??
    (register.isPending ? register.variables?.gameId : null) ??
    (confirmScore.isPending ? confirmScore.variables?.gameId : null) ??
    null;

  function onJoinSeat(
    gameId: string,
    sideIndex: number,
    position: "left" | "right" | "either",
  ) {
    registerSeat.mutate({ gameId, sideIndex, position });
  }

  function onJoinWaitlist(game: HubGame) {
    if (
      hubWaitlistJoinCall(game.format, game.sport, game.tournamentShape) ===
      "register"
    ) {
      register.mutate({ gameId: game.id });
      return;
    }
    registerSeat.mutate({ gameId: game.id });
  }

  function onRegister(gameId: string) {
    register.mutate({ gameId });
  }

  return (
    <DashboardShell
      title={m.common.games}
      action={
        <PageCreateAction
          href="/dashboard/games/new"
          label={m.webDashboard.games.createAction}
        />
      }
    >
      <Tabs value={tab} onValueChange={setTab} className="mt-4 gap-4">
        <TabsList variant="segmented">
          <TabsTrigger value="my-games" className="group/tab">
            {m.webDashboard.games.tabs.upcoming}
            <TabCount count={myGames.data?.length} />
          </TabsTrigger>
          <TabsTrigger value="public" className="group/tab">
            {m.webDashboard.games.tabs.public}
            <TabCount count={publicGames.data?.length} />
          </TabsTrigger>
          <TabsTrigger value="history" className="group/tab">
            {m.webDashboard.games.tabs.played}
            <TabCount
              count={history.hasNextPage ? undefined : historyRows?.length}
            />
          </TabsTrigger>
        </TabsList>
        <TabsContent value="my-games" className="space-y-4">
          <SportFilterButtons
            sportFilter={sportFilter}
            onSportFilter={setSportFilter}
          />
          <GamesHubTabPanel
            isLoading={myGames.isLoading}
            errorMessage={myGames.error?.message}
            onRetry={() => {
              void myGames.refetch();
            }}
            games={myGames.data}
            emptyState={<GamesHubUpcomingEmpty sportFilter={sportFilter} />}
            onJoinSeat={onJoinSeat}
            onJoinWaitlist={onJoinWaitlist}
            onRegister={onRegister}
            onConfirmScore={(gameId, matchId) =>
              confirmScore.mutate({ gameId, matchId })
            }
            sportFilter={sportFilter}
            pendingGameId={pendingGameId}
          />
        </TabsContent>
        <TabsContent value="public" className="space-y-4">
          <SportFilterButtons
            sportFilter={sportFilter}
            onSportFilter={setSportFilter}
          />
          <GamesHubTabPanel
            isLoading={publicGames.isLoading}
            errorMessage={publicGames.error?.message}
            onRetry={() => {
              void publicGames.refetch();
            }}
            games={publicGames.data}
            emptyState={<GamesHubPublicEmpty sportFilter={sportFilter} />}
            onJoinSeat={onJoinSeat}
            onJoinWaitlist={onJoinWaitlist}
            onRegister={onRegister}
            onConfirmScore={(gameId, matchId) =>
              confirmScore.mutate({ gameId, matchId })
            }
            sportFilter={sportFilter}
            pendingGameId={pendingGameId}
            publicTab
          />
        </TabsContent>
        <TabsContent value="history">
          <HistoryTabPanel
            isLoading={history.isLoading}
            errorMessage={history.error?.message}
            onRetry={() => {
              void history.refetch();
            }}
            rows={historyRows}
            hasNextPage={history.hasNextPage}
            isFetchingNextPage={history.isFetchingNextPage}
            onLoadMore={() => {
              void history.fetchNextPage();
            }}
            emptyState={<GamesHubPlayedEmpty />}
          />
        </TabsContent>
      </Tabs>
    </DashboardShell>
  );
}
