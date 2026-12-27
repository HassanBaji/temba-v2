"use client";

import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { use, useMemo, useState } from "react";
import { toast } from "sonner";

import { ChallengeOpenSegment } from "~/components/challenges/challenge-open-segment";
import { ChallengeMineSegment } from "~/components/challenges/challenge-mine-segment";
import {
  boardFiltersIn,
  boardQuery,
  mineItemsInSport,
  mineLiveCount,
  NO_BOARD_FILTERS,
  type BoardFilterState,
} from "~/components/challenges/challenges-sport-model";
import { ConfirmDialog } from "~/components/common/confirm-dialog";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ModePage } from "~/components/maidan/mode-page";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { SportPageEyebrow } from "~/components/sport-context/sport-page-eyebrow";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { gameHomeHref } from "~/lib/dashboard-paths";
import {
  MAIDAN_NEW_REQUEST_HREF,
  MAIDAN_VERSUS_HREF,
} from "~/lib/maidan-paths";
import {
  versusSegments,
  versusTabFromQuery,
  versusTabQuery,
} from "@repo/domain/challenges-tab";
import { api } from "~/trpc/react";
import { OWN_ERROR_UI } from "~/trpc/query-client";

/** Maidan › Play › Versus: the posted Challenges of the Sport context's sport, Open and Mine. */
export default function VersusPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const query = use(searchParams);
  const tabParam = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const tab = versusTabFromQuery(tabParam);
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname() ?? MAIDAN_VERSUS_HREF;
  const utils = api.useUtils();

  function setTab(next: string) {
    const resolved = versusTabFromQuery(next);
    if (resolved === tab) {
      return;
    }
    router.replace(`${pathname}${versusTabQuery(resolved)}`, {
      scroll: false,
    });
  }

  const { sport, ready } = useSportContext();
  const [filterState, setFilterState] = useState<BoardFilterState | null>(null);
  const filters = boardFiltersIn(filterState, sport);
  const hub = api.maidan.hub.useQuery({ sport }, { enabled: ready });
  const challenges = api.challenges.listMine.useQuery();
  const board = api.challenges.listOpen.useQuery(boardQuery(filters, sport), {
    enabled: tab === "open" && ready,
  });
  // `listMine` counts the Open board across both sports, so the segment's
  // count reads this sport's unfiltered board: the Open tab's own query until
  // a filter is picked.
  const openInSport = api.challenges.listOpen.useQuery(
    boardQuery(NO_BOARD_FILTERS, sport),
    { enabled: ready },
  );
  const mineItems = useMemo(
    () =>
      ready && challenges.data
        ? mineItemsInSport(challenges.data.items, sport)
        : undefined,
    [ready, challenges.data, sport],
  );

  const [declining, setDeclining] = useState<{
    id: string;
    teamName: string;
  } | null>(null);
  const decline = api.challenges.declineProposal.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      toast.success(m.challenge.proposal.declined);
      await Promise.all([
        utils.challenges.listMine.invalidate(),
        utils.challenges.byId.invalidate(),
        utils.challenges.listOpen.invalidate(),
      ]);
    },
  });

  const [confirming, setConfirming] = useState<{
    id: string;
    teamName: string;
  } | null>(null);
  const confirmProposal = api.challenges.confirmProposal.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async (result) => {
      toast.success(m.challenge.proposal.confirmed);
      await Promise.all([
        utils.challenges.invalidate(),
        utils.games.invalidate(),
        utils.maidan.invalidate(),
      ]);
      router.push(gameHomeHref(result.gameId));
    },
  });

  const segments = versusSegments(
    {
      open: openInSport.data?.challenges.length ?? null,
      mine: mineItems ? mineLiveCount(mineItems) : null,
    },
    locale,
  );
  const actsForTeam = ready && (hub.data?.team.askingCount ?? 0) > 0;

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      <ModePage
        title={m.maidan.versus.title}
        lead={ready ? m.maidan.versus.lead[sport] : null}
        eyebrow={<SportPageEyebrow />}
        action={
          actsForTeam ? (
            <Button
              asChild
              size="sm"
              className="text-meta h-10 min-h-10 font-semibold"
            >
              <Link href={MAIDAN_NEW_REQUEST_HREF}>
                <PlusIcon aria-hidden="true" />
                {m.maidan.play.request}
              </Link>
            </Button>
          ) : null
        }
      >
        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          <TabsList
            aria-label={m.maidan.versus.segmentsLabel}
            className="border-rule h-auto w-full justify-start gap-6 rounded-none border-b bg-transparent p-0"
          >
            {segments.map((segment) => (
              <TabsTrigger
                key={segment.key}
                value={segment.key}
                aria-label={segment.accessibilityLabel}
                className="text-body text-muted-foreground hover:text-foreground data-[state=active]:border-ink data-[state=active]:text-foreground -mb-px h-auto min-h-11 flex-none items-baseline gap-1.5 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 py-3 font-normal shadow-none data-[state=active]:border-b-2 data-[state=active]:border-solid data-[state=active]:bg-transparent data-[state=active]:font-semibold group-data-[variant=default]/tabs-list:data-[state=active]:shadow-none"
              >
                {segment.label}
                {segment.count != null ? (
                  <span className="text-muted-foreground font-normal">
                    {segment.count}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="open">
            <ChallengeOpenSegment
              board={ready ? board.data : undefined}
              sport={sport}
              loading={board.isLoading}
              error={board.error}
              filters={filters}
              onFilter={(key, value) =>
                setFilterState({
                  sport,
                  filters: {
                    ...filters,
                    [key]: filters[key] === value ? null : value,
                  },
                })
              }
              onClearFilters={() => setFilterState(null)}
              onRetry={() => {
                void board.refetch();
              }}
            />
          </TabsContent>
          <TabsContent value="mine">
            <ChallengeMineSegment
              items={mineItems}
              sport={sport}
              loading={challenges.isLoading || !ready}
              onConfirm={setConfirming}
              onDecline={setDeclining}
            />
          </TabsContent>
        </Tabs>
      </ModePage>
      <ConfirmDialog
        open={confirming != null}
        onOpenChange={(open) => {
          if (!open) {
            setConfirming(null);
          }
        }}
        title={m.challenge.proposal.confirmSheet.title}
        description={m.challenge.proposal.confirmSheet.description}
        confirmLabel={m.challenge.proposal.confirmSheet.confirm}
        pending={confirmProposal.isPending}
        onConfirm={async () => {
          if (confirming) {
            await confirmProposal.mutateAsync({ proposalId: confirming.id });
          }
        }}
      />
      <ConfirmDialog
        open={declining != null}
        onOpenChange={(open) => {
          if (!open) {
            setDeclining(null);
          }
        }}
        title={m.challenge.proposal.declineConfirm.title}
        description={m.challenge.proposal.declineConfirm.description}
        confirmLabel={m.challenge.proposal.declineConfirm.confirm}
        pending={decline.isPending}
        onConfirm={async () => {
          if (declining) {
            await decline.mutateAsync({ proposalId: declining.id });
          }
        }}
      />
    </DashboardShell>
  );
}
