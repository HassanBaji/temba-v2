"use client";

import { Inbox } from "lucide-react";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import {
  OperatorDeclineDialog,
  OperatorPostDialog,
  OperatorSuggestDialog,
} from "~/components/challenge-requests/operator-dialogs";
import { OperatorQueue } from "~/components/challenge-requests/operator-queue";
import type { OperatorVenues } from "~/components/challenge-requests/operator-queue-model";
import {
  seenTerms,
  standsOn,
  type SeenTerms,
} from "~/components/challenge-requests/requests-model";
import { EmptyState } from "~/components/common/empty-state";
import { ErrorState } from "~/components/common/error-state";
import { ListPageSkeleton } from "~/components/common/page-skeleton";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { maidanChallengeHref } from "~/lib/maidan-paths";
import { api } from "~/trpc/react";
import type { ChallengeRequestOperatorAction } from "@repo/domain/challenge-request";
import {
  groupOperatorQueue,
  operatorRequestRowView,
} from "@repo/domain/challenge-request-card";

type Asking = {
  action: Exclude<ChallengeRequestOperatorAction, "agree">;
  requestId: string;
  /** When the dialog opened: the window of a start is read from then. */
  at: Date;
  /** The terms the dialog opened on. */
  seen: SeenTerms;
};

const NO_VENUES: OperatorVenues = { padel: [], football: [] };

export default function OperatorRequestsPage() {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const o = m.challengeRequest.operator;
  const utils = api.useUtils();
  const [asking, setAsking] = React.useState<Asking | null>(null);

  const listed = api.challengeRequests.listForOperator.useQuery();
  const now = React.useMemo(
    () => new Date(listed.dataUpdatedAt),
    [listed.dataUpdatedAt],
  );
  const requests = listed.data?.requests;
  const venues = listed.data?.venues ?? NO_VENUES;
  const sections = React.useMemo(
    () =>
      requests
        ? groupOperatorQueue(requests, now, locale).map((section) => ({
            ...section,
            rows: section.rows.map((row) =>
              operatorRequestRowView(row, now, locale),
            ),
          }))
        : null,
    [requests, now, locale],
  );

  // A request that moved on while its dialog was open, to another state or to
  // other terms, no longer takes the answer, so the dialog closes with it.
  const answering = React.useMemo(() => {
    const row = asking
      ? requests?.find((request) => request.id === asking.requestId)
      : undefined;
    if (!asking || !row || !standsOn(row, asking.seen)) {
      return null;
    }
    const view = operatorRequestRowView(row, now, locale);
    return view.actions.includes(asking.action) ? { row, view } : null;
  }, [asking, requests, now, locale]);

  const refresh = () =>
    Promise.all([
      utils.challengeRequests.listForOperator.invalidate(),
      utils.maidan.hub.invalidate(),
    ]);
  const onError = (error: { message: string }) => {
    toast.error(error.message);
    void refresh();
  };

  const agree = api.challengeRequests.agree.useMutation({
    onSuccess: async () => {
      toast.success(o.toasts.agreed);
      await refresh();
    },
    onError,
  });
  const suggest = api.challengeRequests.suggest.useMutation({
    onSuccess: async () => {
      setAsking(null);
      toast.success(o.toasts.suggested);
      await refresh();
    },
    onError,
  });
  const post = api.challengeRequests.post.useMutation({
    onSuccess: async ({ challengeId }) => {
      setAsking(null);
      toast.success(o.toasts.posted, {
        action: {
          label: o.openChallenge,
          onClick: () => router.push(maidanChallengeHref(challengeId)),
        },
      });
      await Promise.all([refresh(), utils.challenges.listOpen.invalidate()]);
    },
    onError,
  });
  const decline = api.challengeRequests.decline.useMutation({
    onSuccess: async () => {
      setAsking(null);
      toast.success(o.toasts.declined);
      await refresh();
    },
    onError,
  });
  const busy =
    agree.isPending || suggest.isPending || post.isPending || decline.isPending;
  const close = () => setAsking(null);

  return (
    <DashboardShell title={o.title} description={o.lead}>
      {listed.isLoading ? <ListPageSkeleton rows={4} /> : null}

      {listed.error ? (
        <ErrorState
          title={o.errorTitle}
          error={listed.error}
          onRetry={() => {
            void listed.refetch();
          }}
        />
      ) : null}

      {sections?.length === 0 ? (
        <EmptyState icon={Inbox} title={o.empty} />
      ) : null}

      {sections && sections.length > 0 ? (
        <OperatorQueue
          sections={sections}
          agreeingId={agree.isPending ? agree.variables.requestId : null}
          busy={busy}
          onAction={(view, action) => {
            if (action === "agree") {
              agree.mutate({ requestId: view.id });
              return;
            }
            const row = requests?.find((request) => request.id === view.id);
            if (row) {
              setAsking({
                action,
                requestId: row.id,
                at: new Date(),
                seen: seenTerms(row),
              });
            }
          }}
        />
      ) : null}

      <OperatorSuggestDialog
        request={asking?.action === "suggest" ? answering : null}
        venues={venues}
        now={asking?.at ?? now}
        pending={suggest.isPending}
        onClose={close}
        onSubmit={(input) => suggest.mutate(input)}
      />
      <OperatorPostDialog
        request={asking?.action === "post" ? answering : null}
        venues={venues}
        pending={post.isPending}
        onClose={close}
        onSubmit={(input) => post.mutate(input)}
      />
      <OperatorDeclineDialog
        request={asking?.action === "decline" ? answering : null}
        pending={decline.isPending}
        onClose={close}
        onSubmit={(input) => decline.mutate(input)}
      />
    </DashboardShell>
  );
}
