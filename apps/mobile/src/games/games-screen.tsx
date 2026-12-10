import type { HubGameRow, HubHistoryRow } from "@repo/domain/hub-game-row";
import {
  HISTORY_PAGE_SIZE,
  nextHistoryCursor,
} from "@repo/domain/match-history-card";
import { gamesHubTabFromQuery } from "@repo/domain/games-hub-tab";
import { inSport } from "@repo/domain/sport-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useMessages } from "../i18n/locale-provider";
import { Screen } from "../primitives/screen";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { invalidateRatingReads } from "../trpc/invalidate-rating-reads";
import { api } from "../trpc/react";
import type { Slot } from "../home/home-model";
import { slotOf } from "../lib/slot-of";
import {
  addPhotosPath,
  aloneJoinPath,
  footballJoinPath,
  footballScorePath,
  gamePath,
  joinsAlone,
  registerRequest,
  seatJoinRequest,
  waitlistJoinRequest,
  type GamesTab,
} from "./games-model";
import { GamesView } from "./games-view";
import { useGameJoin } from "./use-game-join";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

export function GamesScreen() {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const utils = api.useUtils();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<GamesTab>(gamesHubTabFromQuery(params.tab));
  useEffect(() => {
    if (params.tab) {
      setTab(gamesHubTabFromQuery(params.tab));
    }
  }, [params.tab]);
  const { sport, canSwitch } = useSportContext();
  const [pickerGame, setPickerGame] = useState<HubGameRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const myGames = api.games.listMyGames.useQuery(
    { groupTournaments: true },
    REFETCH_ON_FOREGROUND,
  );
  const publicGames = api.games.listPublicPickup.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const history = api.games.listMyMatchHistory.useInfiniteQuery(
    {
      limit: HISTORY_PAGE_SIZE,
      sport,
      groupTournaments: true,
      kingOfTheCourt: true,
    },
    { ...REFETCH_ON_FOREGROUND, getNextPageParam: nextHistoryCursor },
  );
  const historyRows = useMemo(() => history.data?.pages.flat(), [history.data]);
  const myGamesInSport = useMemo(
    () => myGames.data && inSport(myGames.data, sport),
    [myGames.data, sport],
  );
  const publicGamesInSport = useMemo(
    () => publicGames.data && inSport(publicGames.data, sport),
    [publicGames.data, sport],
  );

  const { join, pendingGameId } = useGameJoin();
  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: () => toast.show(m.mobileTournament.games.scoreConfirmed),
    onError: (error) => toast.show(error.message),
    onSettled: () =>
      Promise.all([
        utils.games.listMyGames.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        invalidateRatingReads(utils),
      ]),
  });
  const confirmingGameId = confirmScore.isPending
    ? (confirmScore.variables?.gameId ?? null)
    : null;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        myGames.refetch(),
        publicGames.refetch(),
        history.refetch(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [myGames, publicGames, history]);

  const loadMore = useCallback(() => {
    if (history.hasNextPage && !history.isFetchingNextPage) {
      void history.fetchNextPage();
    }
  }, [history]);

  const historySlot: Slot<HubHistoryRow[]> = slotOf({
    data: historyRows,
    error: history.data ? null : history.error,
    isLoading: history.isLoading,
  });

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={onRefresh}
      onNearEnd={tab === "history" ? loadMore : undefined}
    >
      <GamesView
        tab={tab}
        onTabChange={setTab}
        sport={sport}
        canSwitch={canSwitch}
        myGames={slotOf({
          data: myGamesInSport,
          error: myGames.error,
          isLoading: myGames.isLoading,
        })}
        publicGames={slotOf({
          data: publicGamesInSport,
          error: publicGames.error,
          isLoading: publicGames.isLoading,
        })}
        history={historySlot}
        historyHasMore={history.hasNextPage}
        historyLoadingMore={history.isFetchingNextPage}
        historyLoadMoreFailed={
          history.isFetchNextPageError ? history.error.message : null
        }
        pendingGameId={pendingGameId ?? confirmingGameId}
        pickerGame={pickerGame}
        onOpenPicker={(game) =>
          game && joinsAlone(game)
            ? router.push(aloneJoinPath(game.id))
            : setPickerGame(game)
        }
        onOpen={(gameId) => router.push(gamePath(gameId))}
        onAddPhotos={(gameId) => router.push(addPhotosPath(gameId))}
        onJoinSeat={(gameId, sideIndex, position) =>
          join(seatJoinRequest(gameId, sideIndex, position))
        }
        onJoinWaitlist={(game) => join(waitlistJoinRequest(game))}
        onRegister={(gameId) => join(registerRequest(gameId))}
        football={{
          onJoin: (gameId) => router.push(footballJoinPath(gameId)),
          onEnterScore: (gameId) => router.push(footballScorePath(gameId)),
          onConfirm: (gameId, matchId) =>
            confirmScore.mutate({ gameId, matchId }),
        }}
        onLoadMore={loadMore}
        onCreate={() => router.push("/games/new")}
        onFindGroup={() =>
          router.push({ pathname: "/groups", params: { tab: "public" } })
        }
        onRetry={() => void onRefresh()}
      />
    </Screen>
  );
}
