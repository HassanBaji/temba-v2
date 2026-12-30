"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { BackButton } from "~/components/ui/nav-icon-button";
import { Surface } from "~/components/ui/surface";
import { MAIDAN_VERSUS_HREF } from "~/lib/maidan-paths";
import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";
import {
  acceptTeamToPropose,
  postedAcceptView,
  type PostedAcceptInput,
} from "@repo/domain/challenge-accept";
import {
  challengeCardView,
  type ChallengeCardInput,
} from "@repo/domain/challenge-card";
import {
  challengeConfirmedView,
  challengeDetailFooter,
  challengeDetailRows,
  challengeDetailStatusLine,
  challengePostedFooter,
  challengePostedOwnerLine,
  challengeTeamFaceView,
  type ChallengeConfirmedInput,
  type ChallengeTeamFace,
} from "@repo/domain/challenge-detail";
import type { Locale } from "@repo/i18n/locale";

import {
  ChallengeFootnote,
  ChallengeInfoRows,
  ChallengeNote,
  ChallengeTag,
  ChallengeTeamVsTeam,
} from "./challenge-detail-parts";
import { ProposalQueue, ViewerProposals } from "./challenge-proposals";

type Proposal = ComponentProps<typeof ProposalQueue>["proposals"][number];

/** What the detail reads of `challenges.byId`, so fixtures can stand in for it. */
export type ChallengeDetailInput = Omit<ChallengeCardInput, "team" | "viewer"> &
  Parameters<typeof challengeDetailRows>[0] & {
    state: Parameters<typeof challengeDetailStatusLine>[0]["state"];
    team: ChallengeCardInput["team"] & {
      id: string;
      teamLevel: ChallengeTeamFace["teamLevel"];
    };
    teamFaces: readonly ChallengeTeamFace[];
    viewer: PostedAcceptInput["viewer"] &
      ChallengeCardInput["viewer"] & { actsForPoster: boolean };
    viewerEligibleTeams: PostedAcceptInput["viewer"]["eligibleTeams"];
    viewerProposals: readonly Proposal[];
    proposalQueue: readonly Proposal[];
    viewerCanDecide: boolean;
    viewerCanWithdraw: boolean;
  };

/** The Challenge Game of a settled Challenge, as `challenges.byId` returns it. */
export type ChallengeDetailGame = Omit<ChallengeConfirmedInput, "sport"> & {
  id: string;
  sport?: string | null;
  proposedBy: ChallengeConfirmedInput["proposedBy"] & {
    teamId?: string | null;
  };
  sides: readonly { teamId: string | null; displayName: string | null }[];
};

/** Edge to edge on phones, matching the mobile App; a card from `md` up. */
const HERO_BLEED =
  "-mx-4 px-4 py-[22px] min-[430px]:-mx-5 min-[430px]:px-5 md:mx-0 md:rounded-xl md:p-[22px]";

function faceFor(
  data: Pick<ChallengeDetailInput, "teamFaces">,
  teamId: string | null | undefined,
): ChallengeTeamFace | null {
  return data.teamFaces.find((face) => face.id === teamId) ?? null;
}

function posterFace(
  data: Pick<ChallengeDetailInput, "teamFaces" | "team" | "sport">,
): ChallengeTeamFace {
  return (
    faceFor(data, data.team.id) ?? {
      id: data.team.id,
      displayName: data.team.displayName,
      sport: data.sport,
      rosterCount: data.team.rosterCount,
      teamLevel: data.team.teamLevel,
      members: data.team.members.map((member) => ({
        name: member.name,
        isViewer: false,
      })),
    }
  );
}

function cardOf(data: ChallengeDetailInput) {
  return {
    ...data,
    viewer: { ineligibleReason: data.viewer.ineligibleReason },
  };
}

/** The Challenge's name, as the page's shell and its hidden heading read it. */
export function challengeDetailTitle(
  data: ChallengeDetailInput,
  now: Date,
  locale: Locale,
) {
  return challengeCardView(cardOf(data), locale, now).title;
}

/**
 * "2 proposals so far" and Accept, pinned to the bottom on phones. With an
 * `href` the action is a link: the way to a Team for a viewer who has none.
 */
function AcceptBar({
  title,
  hint,
  label,
  accessibilityLabel,
  disabled = false,
  href,
  onAccept,
}: {
  title: string;
  hint: string;
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  href?: string;
  onAccept?: () => void;
}) {
  return (
    <div
      className={cn(
        "bg-background border-rule flex items-center gap-3.5",
        "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-40 max-lg:border-t max-lg:px-[22px] max-lg:pb-[max(28px,env(safe-area-inset-bottom))] max-lg:pt-3",
        "lg:bg-paper lg:rounded-card lg:border lg:p-4",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">{title}</p>
        <p className="text-meta text-muted-foreground">{hint}</p>
      </div>
      {href ? (
        <Button asChild size="lg" className="h-[52px] px-[34px] font-semibold">
          <Link href={href}>{label}</Link>
        </Button>
      ) : (
        <Button
          type="button"
          size="lg"
          className="h-[52px] px-[34px] font-semibold"
          aria-label={accessibilityLabel}
          disabled={disabled}
          onClick={onAccept}
        >
          {label}
        </Button>
      )}
    </div>
  );
}

function PaperHeader({ status }: { status: string }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <BackButton href={MAIDAN_VERSUS_HREF} />
        <ChallengeTag />
      </div>
      <p role="status" className="text-meta text-muted-foreground mt-3.5">
        {status}
      </p>
    </div>
  );
}

/**
 * 2a: one Challenge in its open state, with Accept for a Team that may
 * propose; 2c: the viewer's pending Proposal; the poster's Proposal queue. A
 * Challenge Temba posted (ADR-0125) takes no Proposals: it shows its set
 * terms, its owner reads that it is on the board, and Accept is for the first
 * Team that takes it. A Challenge that closed with no Game reads the same
 * way, without its actions.
 */
export function ChallengeOpenDetail({
  data,
  now,
  withdrawingProposalId,
  onAccept,
  onChangeProposal,
  onWithdrawProposal,
  onConfirmProposal,
  onDeclineProposal,
  onWithdraw,
}: {
  data: ChallengeDetailInput;
  now: Date;
  withdrawingProposalId: string | null;
  /** Accept, for the Team it opens on. */
  onAccept: (team: { id: string }) => void;
  onChangeProposal: (proposal: Proposal) => void;
  onWithdrawProposal: (proposal: Proposal) => void;
  onConfirmProposal: (proposal: Proposal) => void;
  onDeclineProposal: (proposal: Proposal) => void;
  onWithdraw: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const card = challengeCardView(cardOf(data), locale, now);
  const open = data.state === "open";
  const poster = challengeTeamFaceView(posterFace(data), locale);
  const viewerProposal = data.viewerProposals[0] ?? null;
  const proposerFace = viewerProposal
    ? faceFor(data, viewerProposal.team.id)
    : null;
  const status = challengeDetailStatusLine(
    {
      state: data.state,
      expiresAt: data.expiresAt,
      posterName: data.team.displayName,
      hasViewerProposal: viewerProposal != null,
      gameCancelled: false,
      posted: data.posted,
    },
    now,
    locale,
  );
  const rows = challengeDetailRows(data, locale);
  const footer = data.posted
    ? challengePostedFooter(
        { sport: data.sport, posted: data.posted },
        now,
        locale,
      )
    : challengeDetailFooter(data.proposalCount, locale);
  const noTeam = postedAcceptView(data, locale)?.noTeam ?? null;
  const proposingTeam = acceptTeamToPropose(
    data.viewerEligibleTeams,
    data.viewerProposals,
  );
  const actsForPoster = data.viewer.actsForPoster;
  const showAcceptBar =
    open && !actsForPoster && data.viewerProposals.length === 0;
  const missing = {
    name: actsForPoster
      ? m.challenge.card.opponentSeats
      : m.challenge.detailScreen.opponentName,
    line: m.challenge.detailScreen.opponentLine,
  };
  return (
    <>
      <h1 className="sr-only">{card.title}</h1>
      <div
        className={cn(
          "space-y-[22px] pt-[22px] md:pt-0",
          showAcceptBar && "max-lg:pb-28",
        )}
      >
        <div className="space-y-[18px]">
          <PaperHeader status={status} />
          <ChallengeTeamVsTeam
            left={poster}
            right={
              proposerFace ? challengeTeamFaceView(proposerFace, locale) : null
            }
            missing={missing}
          />
        </div>
        {data.viewerProposals.length > 0 ? (
          <ViewerProposals
            proposals={data.viewerProposals}
            posterTeamName={data.team.displayName}
            sport={data.sport}
            withdrawingId={withdrawingProposalId}
            onChange={onChangeProposal}
            onWithdraw={onWithdrawProposal}
          />
        ) : null}
        {data.viewerCanDecide ? (
          <ProposalQueue
            proposals={data.proposalQueue}
            posterTeamName={data.team.displayName}
            onConfirm={onConfirmProposal}
            onDecline={onDeclineProposal}
          />
        ) : null}
        {data.posted && open && actsForPoster ? (
          <p className="border-rule rounded-card text-meta text-muted-foreground border px-[18px] py-4">
            {challengePostedOwnerLine(data.sport, locale)}
          </p>
        ) : null}
        {open && card.nudgeLine ? (
          <p className="text-body font-medium">{card.nudgeLine}</p>
        ) : null}
        <ChallengeInfoRows rows={rows} />
        {data.note ? <ChallengeNote note={data.note} /> : null}
        {data.viewerCanWithdraw ? (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={onWithdraw}
          >
            {m.challenge.detail.withdraw}
          </Button>
        ) : null}
        {showAcceptBar && noTeam ? (
          <AcceptBar
            title={footer.title}
            hint={noTeam.line}
            label={noTeam.actionLabel}
            href={maidanTargetHref(noTeam.target)}
          />
        ) : showAcceptBar ? (
          <AcceptBar
            title={footer.title}
            hint={
              proposingTeam ? footer.hint : (card.greyedLine ?? footer.hint)
            }
            label={m.challenge.accept.cta}
            accessibilityLabel={m.challenge.accept.ctaA11y(card.title)}
            disabled={!proposingTeam}
            onAccept={() => {
              if (proposingTeam) {
                onAccept(proposingTeam);
              }
            }}
          />
        ) : null}
      </div>
    </>
  );
}

/**
 * 2d: the settled state, on ink while the Game is still ahead: when and
 * where, the two Teams, the way to the Game, and who made it one.
 */
export function ChallengeConfirmedDetail({
  data,
  game,
  now,
}: {
  data: Pick<ChallengeDetailInput, "sport" | "team" | "teamFaces" | "viewer">;
  game: ChallengeDetailGame;
  now: Date;
}) {
  const m = useMessages();
  const locale = useLocale();
  const poster = challengeTeamFaceView(posterFace(data), locale);
  const missing = {
    name: data.viewer.actsForPoster
      ? m.challenge.card.opponentSeats
      : m.challenge.detailScreen.opponentName,
    line: m.challenge.detailScreen.opponentLine,
  };
  const otherSide =
    game.sides.find(
      (side) => side.teamId != null && side.teamId !== data.team.id,
    ) ?? null;
  const opponent =
    faceFor(data, game.proposedBy.teamId) ?? faceFor(data, otherSide?.teamId);
  const opponentName =
    opponent?.displayName ?? otherSide?.displayName ?? missing.name;
  const viewerOnPoster = posterFace(data).members.some(
    (member) => member.isViewer,
  );
  const opponentView = opponent
    ? challengeTeamFaceView(opponent, locale)
    : null;
  const [left, right] =
    opponentView && !viewerOnPoster
      ? [opponentView, poster]
      : [poster, opponentView];
  const confirmed = challengeConfirmedView(
    { ...game, sport: game.sport ?? data.sport },
    { proposer: opponentName, poster: data.team.displayName },
    now,
    locale,
  );
  const tone =
    !game.cancelled &&
    new Date(game.endsAt ?? game.startsAt).getTime() > now.getTime()
      ? "ink"
      : "paper";
  const muted = tone === "ink" ? "text-dim" : "text-muted-foreground";
  return (
    <div className="space-y-[22px]">
      <Surface
        tone={tone}
        className={cn(
          HERO_BLEED,
          tone === "paper" && "border-rule border-y md:border",
        )}
      >
        <div className="flex items-center justify-between">
          <BackButton
            variant="boxed"
            surface={tone}
            href={MAIDAN_VERSUS_HREF}
          />
          <ChallengeTag tone={tone} />
        </div>
        <p role="status" className={cn("text-meta mt-7", muted)}>
          {confirmed.statusLine}
        </p>
        <h1 className="mt-2.5 flex items-baseline gap-2">
          <span className="font-expanded text-[54px] leading-[0.94]">
            {confirmed.time}
          </span>
          {confirmed.meridiem ? (
            <span className={cn("text-[22px] font-medium", muted)}>
              {confirmed.meridiem}
            </span>
          ) : null}
        </h1>
        <p className="text-lead mt-2">{confirmed.dayLine}</p>
        {confirmed.placeLine ? (
          <p className={cn("text-meta", muted)}>{confirmed.placeLine}</p>
        ) : null}
        <div
          aria-hidden="true"
          className={cn(
            "mb-[18px] mt-[22px] h-px",
            tone === "ink" ? "bg-dimrule" : "bg-rule",
          )}
        />
        <ChallengeTeamVsTeam
          tone={tone}
          left={left}
          right={right}
          missing={missing}
          className={tone === "paper" ? "border-0 p-0" : undefined}
        />
        <Button
          asChild
          variant={tone === "ink" ? "inverse" : "default"}
          className="mt-5 h-[50px] w-full rounded-lg font-semibold"
        >
          <Link href={`/dashboard/games/${game.id}`}>
            {m.challenge.detailScreen.confirmed.viewGame}
          </Link>
        </Button>
      </Surface>
      <div>
        <ChallengeInfoRows rows={confirmed.rows} />
        <ChallengeFootnote>{confirmed.closedNote}</ChallengeFootnote>
      </div>
    </div>
  );
}
