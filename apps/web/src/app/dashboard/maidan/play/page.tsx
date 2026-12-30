"use client";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  MaidanPlayFrame,
  MaidanPlayView,
} from "~/components/maidan/maidan-play-view";
import {
  SectionBlocksSkeleton,
  SectionPageSkeleton,
} from "~/components/maidan/section-page-skeleton";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { maidanModesView, maidanPlayActions } from "@repo/domain/maidan-play";
import { api } from "~/trpc/react";

/** Maidan › Play: the Game modes of the Sport context's sport, and the ways into them. */
export default function MaidanPlayPage() {
  const m = useMessages();
  const locale = useLocale();
  const { sport, ready } = useSportContext();
  const hub = api.maidan.hub.useQuery({ sport }, { enabled: ready });

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      {!ready ? (
        <SectionPageSkeleton />
      ) : hub.data ? (
        <MaidanPlayView
          actions={maidanPlayActions(hub.data, locale)}
          modes={maidanModesView(hub.data, locale)}
          sport={hub.data.sport}
        />
      ) : (
        <MaidanPlayFrame sport={sport}>
          {hub.error ? (
            <ErrorState
              title={m.maidan.hub.errorTitle}
              error={hub.error}
              onRetry={() => {
                void hub.refetch();
              }}
            />
          ) : (
            <SectionBlocksSkeleton />
          )}
        </MaidanPlayFrame>
      )}
    </DashboardShell>
  );
}
