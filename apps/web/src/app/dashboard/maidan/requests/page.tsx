"use client";

import { use, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  seenTerms,
  type SeenTerms,
} from "~/components/challenge-requests/requests-model";
import {
  RequestsBody,
  RequestsSkeleton,
} from "~/components/challenge-requests/requests-view";
import { ConfirmDialog } from "~/components/common/confirm-dialog";
import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { SectionPage } from "~/components/maidan/section-page";
import { SectionPageSkeleton } from "~/components/maidan/section-page-skeleton";
import {
  useEnterSport,
  useSportContext,
} from "~/components/sport-context/sport-context-provider";
import type { ChallengeRequestTeamAction } from "@repo/domain/challenge-request";
import {
  challengeRequestCardView,
  groupMyRequests,
  type ChallengeRequestCardView,
} from "@repo/domain/challenge-request-card";
import { inSport } from "@repo/domain/sport-context";
import { OWN_ERROR_UI } from "~/trpc/query-client";
import { api } from "~/trpc/react";

type Asking = {
  kind: Exclude<ChallengeRequestTeamAction, "accept_suggestion">;
  requestId: string;
  /** The terms on the card when it was pressed, not when the dialog is confirmed. */
  seen: SeenTerms | undefined;
};

/**
 * Maidan › Requests (design 3c): the Challenge requests of the Teams the
 * viewer acts for in the Sport context's sport, where each stands, and the
 * answers to a new time Temba suggested.
 */
export default function MaidanRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ request?: string | string[] }>;
}) {
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const { sport, ready } = useSportContext();
  const copy = m.challengeRequest;
  // What is asked stays after the dialog closes, so its copy holds while it leaves.
  const [asking, setAsking] = useState<Asking | null>(null);
  const [confirming, setConfirming] = useState(false);

  const mine = api.challengeRequests.listMine.useQuery();
  const hub = api.maidan.hub.useQuery({ sport }, { enabled: ready });
  // A Notification names one request: its sport is the one to show.
  const { request: opened } = use(searchParams);
  const openedId = Array.isArray(opened) ? opened[0] : opened;
  useEnterSport(
    mine.data?.requests.find((request) => request.id === openedId)?.sport,
  );

  // The cards are read at the moment the list was: a start that has passed
  // since then shows on the next refetch, with the rows that changed.
  const now = useMemo(() => new Date(mine.dataUpdatedAt), [mine.dataUpdatedAt]);
  const lists = useMemo(() => {
    if (!mine.data) {
      return undefined;
    }
    const { open, earlier } = groupMyRequests(
      inSport(mine.data.requests, sport),
      now,
    );
    const view = (row: (typeof open)[number]) =>
      challengeRequestCardView(row, now, locale);
    return { open: open.map(view), earlier: earlier.map(view) };
  }, [mine.data, sport, now, locale]);

  async function refresh() {
    await Promise.all([
      utils.challengeRequests.listMine.invalidate(),
      utils.challengeRequests.listCreateOptions.invalidate(),
      utils.maidan.hub.invalidate(),
    ]);
  }

  const accept = api.challengeRequests.acceptSuggestion.useMutation({
    onSuccess: async () => {
      toast.success(copy.card.toasts.accepted);
      await refresh();
    },
    onError: (error) => {
      toast.error(error.message);
      void refresh();
    },
  });
  const decline = api.challengeRequests.declineSuggestion.useMutation({
    meta: OWN_ERROR_UI,
  });
  const withdraw = api.challengeRequests.withdraw.useMutation({
    meta: OWN_ERROR_UI,
  });

  function onAction(
    view: ChallengeRequestCardView,
    action: ChallengeRequestTeamAction,
  ) {
    const row = mine.data?.requests.find((request) => request.id === view.id);
    const seen = row ? seenTerms(row) : undefined;
    if (action === "accept_suggestion") {
      accept.mutate({ requestId: view.id, seen });
      return;
    }
    setAsking({ kind: action, requestId: view.id, seen });
    setConfirming(true);
  }

  /** `ConfirmDialog` shows the server's message when this throws, and stays open. */
  async function confirmAsked() {
    if (!asking) {
      return;
    }
    const { requestId, seen } = asking;
    try {
      if (asking.kind === "withdraw") {
        await withdraw.mutateAsync({ requestId });
        toast.success(copy.card.toasts.withdrawn);
      } else {
        await decline.mutateAsync({ requestId, seen });
        toast.success(copy.card.toasts.declined);
      }
    } catch (error) {
      void refresh();
      throw error;
    }
    await refresh();
  }

  if (!ready) {
    return (
      <DashboardShell hidePageHeader hideMobileTopBar>
        <SectionPageSkeleton />
      </DashboardShell>
    );
  }

  const confirm =
    asking?.kind === "decline_suggestion"
      ? copy.card.declineConfirm
      : copy.card.withdrawConfirm;

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      <SectionPage
        section="requests"
        sport={sport}
        title={copy.page.title}
        lead={copy.page.lead[sport]}
        pictureLabel={m.maidan.sections.requests.picture}
      >
        {mine.error ? (
          <ErrorState
            title={copy.page.errorTitle}
            error={mine.error}
            onRetry={() => {
              void mine.refetch();
            }}
          />
        ) : lists && !hub.isPending ? (
          <RequestsBody
            sport={sport}
            acts={hub.data ? hub.data.team.actingCount > 0 : true}
            open={lists.open}
            earlier={lists.earlier}
            acceptingId={
              accept.isPending ? (accept.variables?.requestId ?? null) : null
            }
            busy={accept.isPending || decline.isPending || withdraw.isPending}
            onAction={onAction}
          />
        ) : (
          <RequestsSkeleton />
        )}
      </SectionPage>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={confirm.title}
        description={confirm.description}
        confirmLabel={confirm.confirm}
        pending={decline.isPending || withdraw.isPending}
        onConfirm={confirmAsked}
      />
    </DashboardShell>
  );
}
