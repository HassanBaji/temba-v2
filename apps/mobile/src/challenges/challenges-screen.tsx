import {
  challengesTabFromQuery,
  type ChallengesTab,
} from "@repo/domain/challenges-tab";
import { inSport } from "@repo/domain/sport-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import {
  ConfirmSheet,
  type ConfirmRequest,
} from "../game-details/confirm-sheet";
import { useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { MAIDAN_NEW_REQUEST_PATH } from "../maidan/maidan-model";
import { Screen } from "../primitives/screen";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { gamePath } from "../games/games-model";
import { newTeamPath, teamPath } from "../teams/teams-model";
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

export function ChallengesScreen() {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const utils = api.useUtils();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = challengesTabFromQuery(params.tab);
  const setTab = (next: ChallengesTab) =>
    router.setParams({ tab: next === "open" ? undefined : next });
  const [refreshing, setRefreshing] = useState(false);
  const { sport, canSwitch } = useSportContext();
  const [filterState, setFilterState] = useState<BoardFilterState | null>(null);
  const filters = boardFiltersIn(filterState, sport);
  const filtered = boardHasFilters(filters);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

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
  const teams = api.teams.mine.useQuery(undefined, REFETCH_ON_FOREGROUND);
  const pending = api.teams.pendingInvites.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const organized = api.games.listCreateGroups.useQuery(undefined, {
    enabled: tab === "teams",
  });

  const mineItems = useMemo(
    () => challenges.data && mineItemsInSport(challenges.data.items, sport),
    [challenges.data, sport],
  );
  const teamsInSport = useMemo(
    () => teams.data && inSport(teams.data, sport),
    [teams.data, sport],
  );
  const invitesInSport = useMemo(
    () => pending.data && inSport(pending.data, sport),
    [pending.data, sport],
  );
  const organizedInSport = useMemo(
    () => inSport(organized.data ?? [], sport),
    [organized.data, sport],
  );

  const viewer = api.users.profileDetails.useQuery(undefined, {
    enabled: tab === "teams" && teamsInSport?.length === 0,
  });

  const accept = api.teams.acceptInAppInvite.useMutation({
    onSuccess: async (result) => {
      toast.show(m.team.toast.joined);
      await Promise.all([
        utils.teams.pendingInvites.invalidate(),
        utils.teams.mine.invalidate(),
      ]);
      router.push(teamPath(result.teamId));
    },
    onError: (error) => toast.show(error.message),
  });

  const confirmProposal = api.challenges.confirmProposal.useMutation({
    onSuccess: async (result) => {
      toast.show(m.challenge.proposal.confirmed);
      await Promise.all([
        utils.challenges.invalidate(),
        utils.games.invalidate(),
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

  const refetchAll = useCallback(
    () =>
      Promise.all([
        challenges.refetch(),
        openInSport.refetch(),
        teams.refetch(),
        pending.refetch(),
        ...(tab === "open" && filtered ? [board.refetch()] : []),
      ]),
    [challenges, openInSport, teams, pending, board, tab, filtered],
  );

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
          teams: teamsInSport?.length ?? null,
        }}
        teams={slotOf({
          data: teamsInSport,
          error: teams.error,
          isLoading: teams.isLoading,
        })}
        invites={slotOf({
          data: invitesInSport,
          error: pending.error,
          isLoading: pending.isLoading,
        })}
        organizedGroups={organizedInSport}
        viewerName={viewer.data?.name ?? null}
        acceptingId={
          accept.isPending ? (accept.variables?.inviteId ?? null) : null
        }
        onOpenTeam={(teamId) => router.push(teamPath(teamId))}
        onCreate={(groupId) => router.push(newTeamPath(groupId))}
        onAccept={(inviteId) => accept.mutate({ inviteId })}
        onRetry={() => void refetchAll()}
        mine={{
          items: slotOf({
            data: mineItems,
            error: challenges.error,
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
        }}
        open={{
          board: slotOf(board),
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
          onPost: () => router.push(MAIDAN_NEW_REQUEST_PATH),
          onRetry: () => void board.refetch(),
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
