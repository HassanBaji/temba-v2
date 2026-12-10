"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { MaidanTeamView } from "~/components/maidan/maidan-team-view";
import { SectionPage } from "~/components/maidan/section-page";
import { SectionPageSkeleton } from "~/components/maidan/section-page-skeleton";
import { TeamInvites } from "~/components/maidan/team-invites";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { teamHref } from "~/lib/maidan-paths";
import { maidanTeamView } from "@repo/domain/maidan-team";
import { inSport } from "@repo/domain/sport-context";
import { api } from "~/trpc/react";

/**
 * Maidan › My team (padel: My pair): the hub's primary Team of the Sport
 * context's sport as its own page reads it, the viewer's other Teams of that
 * sport, and the Team invites waiting for an answer.
 */
export default function MaidanTeamPage() {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const utils = api.useUtils();
  const { sport, ready } = useSportContext();
  const [now] = useState(() => new Date());

  const hub = api.maidan.hub.useQuery({ sport }, { enabled: ready });
  const primaryId = hub.data?.team.primary?.id ?? null;
  const primary = api.teams.byId.useQuery(
    { id: primaryId ?? "" },
    { enabled: primaryId != null },
  );
  const mine = api.teams.mine.useQuery();
  const pending = api.teams.pendingInvites.useQuery();

  const others = useMemo(
    () =>
      mine.data
        ? inSport(mine.data, sport).filter((team) => team.id !== primaryId)
        : undefined,
    [mine.data, sport, primaryId],
  );
  const invites = useMemo(
    () => (pending.data ? inSport(pending.data, sport) : undefined),
    [pending.data, sport],
  );

  const accept = api.teams.acceptInAppInvite.useMutation({
    onSuccess: async (result) => {
      toast.success(m.team.toast.joined);
      await Promise.all([
        utils.teams.pendingInvites.invalidate(),
        utils.teams.mine.invalidate(),
        utils.maidan.hub.invalidate(),
      ]);
      router.push(teamHref(result.teamId));
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const primaryTeam = primaryId == null ? null : primary.data;
  const failed =
    hub.error && !hub.data
      ? { title: m.maidan.hub.errorTitle, query: hub }
      : primary.error && primaryTeam === undefined
        ? { title: m.team.teamErrorTitle, query: primary }
        : mine.error && !mine.data
          ? { title: m.team.errorTitle, query: mine }
          : null;

  if (!ready) {
    return (
      <DashboardShell hidePageHeader hideMobileTopBar>
        <SectionPageSkeleton />
      </DashboardShell>
    );
  }

  if (failed) {
    return (
      <DashboardShell hidePageHeader hideMobileTopBar>
        <SectionPage
          section="team"
          sport={sport}
          title={m.maidanTeam.title[sport]}
          pictureLabel={m.maidan.sections.team.picture[sport]}
        >
          <ErrorState
            title={failed.title}
            error={failed.query.error}
            onRetry={() => {
              void failed.query.refetch();
            }}
          />
        </SectionPage>
      </DashboardShell>
    );
  }

  if (!hub.data || primaryTeam === undefined || !others) {
    return (
      <DashboardShell hidePageHeader hideMobileTopBar>
        <SectionPageSkeleton />
      </DashboardShell>
    );
  }

  const view = maidanTeamView(
    { sport, primary: primaryTeam, others },
    now,
    locale,
  );

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      <MaidanTeamView
        view={view}
        sport={sport}
        invites={
          <TeamInvites
            title={view.invitesTitle}
            invites={invites}
            error={pending.error}
            acceptingId={
              accept.isPending ? (accept.variables?.inviteId ?? null) : null
            }
            onAccept={(inviteId) => accept.mutate({ inviteId })}
            onRetry={() => {
              void pending.refetch();
            }}
          />
        }
      />
    </DashboardShell>
  );
}
