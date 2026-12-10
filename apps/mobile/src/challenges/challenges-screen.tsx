import {
  versusTabFromQuery,
  type VersusTab,
} from "@repo/domain/challenges-tab";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import {
  ConfirmSheet,
  type ConfirmRequest,
} from "../game-details/confirm-sheet";
import { useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import {
  MAIDAN_NEW_REQUEST_PATH,
  MAIDAN_PLAY_PATH,
  MAIDAN_TEAM_PATH,
} from "../maidan/maidan-model";
import { useRefetchOnFocus } from "../maidan/use-refetch-on-focus";
import { Screen } from "../primitives/screen";
import { useLeaveScreen } from "../primitives/screen-header";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { gamePath } from "../games/games-model";
import { api } from "../trpc/react";
import {
  boardFiltersIn,
  boardHasFilters,
  boardQuery,
  challengeAcceptPath,
  challengePath,
  mineItemsInSport,
  mineLiveCount,
  NO_BOARD_FILTERS,
  setBoardFilter,
  type BoardFilterState,
} from "./challenges-model";
import { ChallengesView } from "./challenges-view";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/** Maidan › Play › Versus: the posted Challenges of the sport the App is in, Open and Mine. */
export function ChallengesScreen() {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const utils = api.useUtils();
  const leave = useLeaveScreen(MAIDAN_PLAY_PATH);
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = versusTabFromQuery(params.tab);
  const setTab = (next: VersusTab) =>
    router.setParams({ tab: next === "open" ? undefined : next });
  const [refreshing, setRefreshing] = useState(false);
  const { sport, canSwitch } = useSportContext();
  const [filterState, setFilterState] = useState<BoardFilterState | null>(null);
  const filters = boardFiltersIn(filterState, sport);
  const filtered = boardHasFilters(filters);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  const hub = api.maidan.hub.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const challenges = api.challenges.listMine.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const board = api.challenges.listOpen.useQuery(boardQuery(filters, sport), {
    ...REFETCH_ON_FOREGROUND,
    enabled: tab === "open",
  });
  // `listMine` counts the Open board across both sports, so the segment's
  // count reads this sport's unfiltered board. Until a filter is picked that
  // is the Open tab's own query, so only a filtered board refetches apart.
  const openInSport = api.challenges.listOpen.useQuery(
    boardQuery(NO_BOARD_FILTERS, sport),
    REFETCH_ON_FOREGROUND,
  );

  const mineItems = useMemo(
    () => challenges.data && mineItemsInSport(challenges.data.items, sport),
    [challenges.data, sport],
  );

  const confirmProposal = api.challenges.confirmProposal.useMutation({
    onSuccess: async (result) => {
      toast.show(m.challenge.proposal.confirmed);
      await Promise.all([
        utils.challenges.invalidate(),
        utils.games.invalidate(),
        utils.maidan.invalidate(),
      ]);
      router.push(gamePath(result.gameId));
    },
    onError: (error) => toast.show(error.message),
    onSettled: () => setConfirm(null),
  });

  const decline = api.challenges.declineProposal.useMutation({
    onSuccess: async () => {
      toast.show(m.challenge.proposal.declined);
      await Promise.all([
        utils.challenges.listMine.invalidate(),
        utils.challenges.byId.invalidate(),
        utils.challenges.listOpen.invalidate(),
      ]);
    },
    onError: (error) => toast.show(error.message),
    onSettled: () => setConfirm(null),
  });

  const { refetch: refetchHub } = hub;
  const { refetch: refetchMine } = challenges;
  const { refetch: refetchOpenInSport } = openInSport;
  const { refetch: refetchBoard } = board;
  const boardReadsApart = tab === "open" && filtered;
  const refetchAll = useCallback(
    (options?: { cancelRefetch: boolean }) =>
      Promise.all([
        refetchHub(options),
        refetchMine(options),
        refetchOpenInSport(options),
        ...(boardReadsApart ? [refetchBoard(options)] : []),
      ]),
    [
      refetchHub,
      refetchMine,
      refetchOpenInSport,
      refetchBoard,
      boardReadsApart,
    ],
  );
  useRefetchOnFocus(() => refetchAll({ cancelRefetch: false }));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  }, [refetchAll]);

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <ChallengesView
        tab={tab}
        onTabChange={setTab}
        sport={sport}
        canSwitch={canSwitch}
        counts={{
          open: openInSport.data?.challenges.length ?? null,
          mine: mineItems ? mineLiveCount(mineItems) : null,
        }}
        canRequest={(hub.data?.team.actingCount ?? 0) > 0}
        onRequest={() => router.push(MAIDAN_NEW_REQUEST_PATH)}
        onBack={leave}
        onOpenTeam={() => router.push(MAIDAN_TEAM_PATH)}
        mine={{
          items: slotOf({
            data: mineItems,
            error: challenges.data ? null : challenges.error,
            isLoading: challenges.isLoading,
          }),
          confirmingId: confirmProposal.isPending
            ? (confirmProposal.variables?.proposalId ?? null)
            : null,
          decliningId: decline.isPending
            ? (decline.variables?.proposalId ?? null)
            : null,
          onOpenGame: (gameId) => router.push(gamePath(gameId)),
          onConfirm: (proposal) =>
            setConfirm({
              title: m.challenge.proposal.confirmSheet.title,
              description: m.challenge.proposal.confirmSheet.description,
              details: [proposal.teamName],
              confirmLabel: m.challenge.proposal.confirmSheet.confirm,
              onConfirm: () =>
                confirmProposal.mutate({ proposalId: proposal.id }),
            }),
          onDecline: (proposal) =>
            setConfirm({
              title: m.challenge.proposal.declineConfirm.title,
              description: m.challenge.proposal.declineConfirm.description,
              details: [proposal.teamName],
              confirmLabel: m.challenge.proposal.declineConfirm.confirm,
              onConfirm: () => decline.mutate({ proposalId: proposal.id }),
            }),
          onRetry: () => void refetchMine(),
        }}
        open={{
          board: slotOf({
            data: board.data,
            error: board.data ? null : board.error,
            isLoading: board.isLoading,
          }),
          filters,
          onFilter: (key, value) =>
            setFilterState((current) => ({
              sport,
              filters: setBoardFilter(
                boardFiltersIn(current, sport),
                key,
                value,
              ),
            })),
          onClearFilters: () => setFilterState(null),
          onOpenChallenge: (id) => router.push(challengePath(id)),
          onAcceptChallenge: (id) => router.push(challengeAcceptPath(id)),
          onRetry: () => void refetchBoard(),
        }}
      />
      <ConfirmSheet
        request={confirm}
        pending={decline.isPending || confirmProposal.isPending}
        onClose={() => setConfirm(null)}
      />
    </Screen>
  );
}
