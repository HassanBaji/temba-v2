import type { ChallengeRequestTeamAction } from "@repo/domain/challenge-request";
import {
  challengeRequestCardView,
  groupMyRequests,
  type ChallengeRequestCardView,
} from "@repo/domain/challenge-request-card";
import { inSport } from "@repo/domain/sport-context";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";

import {
  ConfirmSheet,
  type ConfirmRequest,
} from "../game-details/confirm-sheet";
import { useLocale, useMessages } from "../i18n/locale-provider";
import {
  MAIDAN_NEW_REQUEST_PATH,
  MAIDAN_PATH,
  MAIDAN_TEAM_PATH,
} from "../maidan/maidan-model";
import { useLeaveScreen } from "../primitives/screen-header";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import { RequestsView } from "./requests-view";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/**
 * Maidan › Requests: what the viewer's Teams of the sport asked Temba for.
 * A suggestion is answered here, a request still with Temba withdrawn, and
 * one on the board opens its Challenge.
 */
export function RequestsScreen() {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const locale = useLocale();
  const { sport } = useSportContext();
  const utils = api.useUtils();
  const leave = useLeaveScreen(MAIDAN_PATH);
  const [refreshing, setRefreshing] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const requests = api.challengeRequests.listMine.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const hub = api.maidan.hub.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const copy = m.challengeRequest.card;

  const settle = async (message: string) => {
    toast.show(message);
    await Promise.all([
      utils.challengeRequests.listMine.invalidate(),
      utils.challengeRequests.listCreateOptions.invalidate(),
      utils.maidan.hub.invalidate(),
    ]);
  };
  const refuse = (error: { message: string }) => {
    toast.show(error.message);
    void utils.challengeRequests.listMine.invalidate();
  };
  const accept = api.challengeRequests.acceptSuggestion.useMutation({
    onSuccess: () => settle(copy.toasts.accepted),
    onError: refuse,
  });
  const decline = api.challengeRequests.declineSuggestion.useMutation({
    onSuccess: () => settle(copy.toasts.declined),
    onError: refuse,
    onSettled: () => setConfirm(null),
  });
  const withdraw = api.challengeRequests.withdraw.useMutation({
    onSuccess: () => settle(copy.toasts.withdrawn),
    onError: refuse,
    onSettled: () => setConfirm(null),
  });

  const { refetch: refetchRequests } = requests;
  const { refetch: refetchHub } = hub;
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchRequests(), refetchHub()]);
    } finally {
      setRefreshing(false);
    }
  }, [refetchRequests, refetchHub]);

  function act(
    view: ChallengeRequestCardView,
    action: ChallengeRequestTeamAction,
  ) {
    const requestId = view.id;
    switch (action) {
      case "accept_suggestion":
        accept.mutate({ requestId });
        return;
      case "decline_suggestion":
        setConfirm({
          title: copy.declineConfirm.title,
          description: copy.declineConfirm.description,
          confirmLabel: copy.declineConfirm.confirm,
          cancelLabel: m.common.cancel,
          onConfirm: () => decline.mutate({ requestId }),
        });
        return;
      case "withdraw":
        setConfirm({
          title: copy.withdrawConfirm.title,
          description: copy.withdrawConfirm.description,
          confirmLabel: copy.withdrawConfirm.confirm,
          onConfirm: () => withdraw.mutate({ requestId }),
        });
    }
  }

  const now = new Date();
  const grouped = groupMyRequests(
    inSport(requests.data?.requests ?? [], sport),
    now,
  );
  const status =
    requests.isLoading || hub.isLoading
      ? "loading"
      : requests.error || !requests.data
        ? "error"
        : "ready";

  return (
    <>
      <RequestsView
        sport={sport}
        status={status}
        errorMessage={requests.error?.message ?? null}
        acts={hub.data ? hub.data.team.actingCount > 0 : true}
        open={grouped.open.map((row) =>
          challengeRequestCardView(row, now, locale),
        )}
        earlier={grouped.earlier.map((row) =>
          challengeRequestCardView(row, now, locale),
        )}
        acceptingId={
          accept.isPending ? (accept.variables?.requestId ?? null) : null
        }
        busy={accept.isPending || decline.isPending || withdraw.isPending}
        refreshing={refreshing}
        onRefresh={() => void onRefresh()}
        onRetry={() => void onRefresh()}
        onBack={leave}
        onRequest={() => router.push(MAIDAN_NEW_REQUEST_PATH)}
        onMyTeam={() => router.push(MAIDAN_TEAM_PATH)}
        onOpen={(link) => router.push(link.path)}
        onAction={act}
      />
      <ConfirmSheet
        request={confirm}
        pending={decline.isPending || withdraw.isPending}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}
