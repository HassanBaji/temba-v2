"use client";

import { notFound, useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { ChallengeAcceptDialog } from "~/components/challenges/challenge-accept-dialog";
import {
  ChallengeConfirmedDetail,
  challengeDetailTitle,
  ChallengeOpenDetail,
} from "~/components/challenges/challenge-detail-view";
import { ChallengePostedAcceptDialog } from "~/components/challenges/challenge-posted-accept-dialog";
import { ConfirmDialog } from "~/components/common/confirm-dialog";
import { ErrorState } from "~/components/common/error-state";
import { DetailPageSkeleton } from "~/components/common/page-skeleton";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { useEnterSport } from "~/components/sport-context/sport-context-provider";
import { MAIDAN_VERSUS_HREF } from "~/lib/maidan-paths";
import { acceptTeamToPropose } from "@repo/domain/challenge-accept";
import { challengeConfirmSheetDescription } from "@repo/domain/challenge-detail";
import { versusTabQuery } from "@repo/domain/challenges-tab";
import { isNotFoundError } from "@repo/domain/is-not-found-error";
import { api } from "~/trpc/react";
import { OWN_ERROR_UI } from "~/trpc/query-client";

/**
 * 2a: one Challenge in its open state, with Accept for a Team that may
 * propose; 2c: the viewer's pending Proposal; the poster's Proposal queue,
 * where one is confirmed into the Challenge Game; 2d: the confirmed state,
 * on ink. `?accept=1` opens the Accept sheet on arrival. A Challenge Temba
 * posted (ADR-0125) takes no Proposals: it shows its set terms, its owner
 * reads that it is on the board, and Accept makes it a Game for the first
 * Team that takes it.
 */
export default function ChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const utils = api.useUtils();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [accepting, setAccepting] = useState<{ teamId: string } | null>(null);
  const [acceptingPosted, setAcceptingPosted] = useState(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [declining, setDeclining] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const openedFromLink = useRef(false);
  const challenge = api.challenges.byId.useQuery({ id });
  useEnterSport(challenge.data?.sport);
  const withdraw = api.challenges.withdraw.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      toast.success(m.challenge.detail.withdrawn);
      await Promise.all([
        utils.challenges.byId.invalidate({ id }),
        utils.challenges.listOpen.invalidate(),
        utils.challenges.listMine.invalidate(),
        utils.challengeRequests.listMine.invalidate(),
        utils.challengeRequests.listCreateOptions.invalidate(),
        utils.maidan.hub.invalidate(),
      ]);
      router.push(`${MAIDAN_VERSUS_HREF}${versusTabQuery("mine")}`);
    },
  });
  const refreshProposals = () =>
    Promise.all([
      utils.challenges.byId.invalidate({ id }),
      utils.challenges.listProposeOptions.invalidate({ challengeId: id }),
      utils.challenges.listOpen.invalidate(),
      utils.challenges.listMine.invalidate(),
    ]);
  const withdrawProposal = api.challenges.withdrawProposal.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      toast.success(m.challenge.proposal.withdrawn);
      await refreshProposals();
    },
  });
  const confirmProposal = api.challenges.confirmProposal.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async (result) => {
      toast.success(m.challenge.proposal.confirmed);
      await Promise.all([refreshProposals(), utils.games.invalidate()]);
      router.push(`/dashboard/games/${result.gameId}`);
    },
  });
  const decline = api.challenges.declineProposal.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      toast.success(m.challenge.proposal.declined);
      await refreshProposals();
    },
  });
  const detail = m.challenge.detail;
  const proposalCopy = m.challenge.proposal;
  const data = challenge.data;
  const proposingTeam = data
    ? acceptTeamToPropose(data.viewerEligibleTeams, data.viewerProposals)
    : null;
  const proposingTeamId = data?.state === "open" ? proposingTeam?.id : null;
  const isPosted = data?.posted != null;

  useEffect(() => {
    if (
      !openedFromLink.current &&
      searchParams.get("accept") === "1" &&
      proposingTeamId
    ) {
      openedFromLink.current = true;
      if (isPosted) {
        setAcceptingPosted(true);
      } else {
        setAccepting({ teamId: proposingTeamId });
      }
    }
  }, [searchParams, proposingTeamId, isPosted]);

  if (isNotFoundError(challenge.error)) {
    notFound();
  }
  if (challenge.error) {
    return (
      <DashboardShell title={detail.title} isSubPage>
        <ErrorState
          headingLevel={2}
          title={detail.errorTitle}
          error={challenge.error}
          onRetry={() => {
            void challenge.refetch();
          }}
        />
      </DashboardShell>
    );
  }
  if (!data) {
    return (
      <DashboardShell title={detail.title} hidePageHeader isSubPage>
        <DetailPageSkeleton />
      </DashboardShell>
    );
  }

  const now = new Date();
  const title = challengeDetailTitle(data, now, locale);
  const open = data.state === "open";

  const dialogs = (
    <>
      <ConfirmDialog
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        title={detail.withdrawConfirm.title}
        description={detail.withdrawConfirm.description}
        confirmLabel={detail.withdrawConfirm.confirm}
        pending={withdraw.isPending}
        onConfirm={async () => {
          await withdraw.mutateAsync({ challengeId: id });
        }}
      />
      <ConfirmDialog
        open={withdrawing != null}
        onOpenChange={(next) => {
          if (!next) {
            setWithdrawing(null);
          }
        }}
        title={proposalCopy.withdrawConfirm.title}
        description={proposalCopy.withdrawConfirm.description}
        confirmLabel={proposalCopy.withdrawConfirm.confirm}
        pending={withdrawProposal.isPending}
        onConfirm={async () => {
          if (withdrawing) {
            await withdrawProposal.mutateAsync({ proposalId: withdrawing });
          }
        }}
      />
      <ConfirmDialog
        open={confirming != null}
        onOpenChange={(next) => {
          if (!next) {
            setConfirming(null);
          }
        }}
        title={proposalCopy.confirmSheet.title}
        description={challengeConfirmSheetDescription(data.sport, locale)}
        confirmLabel={proposalCopy.confirmSheet.confirm}
        pending={confirmProposal.isPending}
        onConfirm={async () => {
          if (confirming) {
            await confirmProposal.mutateAsync({ proposalId: confirming });
          }
        }}
      />
      <ConfirmDialog
        open={declining != null}
        onOpenChange={(next) => {
          if (!next) {
            setDeclining(null);
          }
        }}
        title={proposalCopy.declineConfirm.title}
        description={proposalCopy.declineConfirm.description}
        confirmLabel={proposalCopy.declineConfirm.confirm}
        pending={decline.isPending}
        onConfirm={async () => {
          if (declining) {
            await decline.mutateAsync({ proposalId: declining });
          }
        }}
      />
      <ChallengeAcceptDialog
        challengeId={id}
        open={accepting != null}
        teamId={accepting?.teamId}
        onOpenChange={(next) => {
          if (!next) {
            setAccepting(null);
          }
        }}
      />
      {data.posted ? (
        <ChallengePostedAcceptDialog
          challengeId={id}
          card={data}
          open={acceptingPosted && open}
          onOpenChange={setAcceptingPosted}
        />
      ) : null}
    </>
  );

  if (data.game) {
    return (
      <DashboardShell
        title={title}
        hidePageHeader
        hideMobileTopBar
        isSubPage
        hideNav
      >
        <ChallengeConfirmedDetail data={data} game={data.game} now={now} />
        {dialogs}
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title={title}
      hidePageHeader
      hideMobileTopBar
      isSubPage
      hideNav
    >
      <ChallengeOpenDetail
        data={data}
        now={now}
        withdrawingProposalId={
          withdrawProposal.isPending
            ? (withdrawProposal.variables?.proposalId ?? null)
            : null
        }
        onAccept={(team) => {
          if (data.posted) {
            setAcceptingPosted(true);
          } else {
            setAccepting({ teamId: team.id });
          }
        }}
        onChangeProposal={(proposal) =>
          setAccepting({ teamId: proposal.team.id })
        }
        onWithdrawProposal={(proposal) => setWithdrawing(proposal.id)}
        onConfirmProposal={(proposal) => setConfirming(proposal.id)}
        onDeclineProposal={(proposal) => setDeclining(proposal.id)}
        onWithdraw={() => setWithdrawOpen(true)}
      />
      {dialogs}
    </DashboardShell>
  );
}
