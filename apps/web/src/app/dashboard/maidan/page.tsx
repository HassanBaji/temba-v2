"use client";

import { useState } from "react";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { MaidanHubSkeleton } from "~/components/maidan/maidan-hub-skeleton";
import {
  MaidanHubFrame,
  MaidanHubView,
} from "~/components/maidan/maidan-hub-view";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { SportPageEyebrow } from "~/components/sport-context/sport-page-eyebrow";
import { maidanHubView } from "@repo/domain/maidan";
import { api } from "~/trpc/react";

/** The Maidan hub (ADR-0125) of the Sport context's sport. */
export default function MaidanPage() {
  const m = useMessages();
  const locale = useLocale();
  const { sport, ready } = useSportContext();
  const [now] = useState(() => new Date());
  const hub = api.maidan.hub.useQuery({ sport }, { enabled: ready });

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      <MaidanHubFrame eyebrow={<SportPageEyebrow />}>
        {hub.data ? (
          <MaidanHubView
            view={maidanHubView(hub.data, now, locale)}
            sport={hub.data.sport}
          />
        ) : hub.error ? (
          <ErrorState
            title={m.maidan.hub.errorTitle}
            error={hub.error}
            onRetry={() => {
              void hub.refetch();
            }}
          />
        ) : (
          <MaidanHubSkeleton />
        )}
      </MaidanHubFrame>
    </DashboardShell>
  );
}
