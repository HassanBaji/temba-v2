"use client";

import { Surface } from "~/components/ui/surface";
import { ShareIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { GameJoinSettings } from "@repo/domain/game-join-settings";

import { UserAvatar } from "~/components/common/user-avatar";
import { ChallengeTag } from "~/components/games/challenge-tag";
import {
  GameBarSport,
  gameBarLayout,
  useGameBarSport,
} from "~/components/games/game-bar-sport";
import { JoinSettingsHeroTags } from "~/components/games/join-settings-tags";
import { PageTitle } from "~/components/layout/page-title";
import {
  SeriesHeroLine,
  type SeriesHeroLineSeries,
} from "~/components/series/series-hero-line";
import { Button } from "~/components/ui/button";
import { BackButton } from "~/components/ui/nav-icon-button";
import { useMessages } from "~/components/locale-provider";
import { pageBleed } from "~/lib/page-layout";
import { cn } from "~/lib/utils";

const ACTION_BOX_DARK =
  "border-dimrule bg-raised text-on-focus focus-visible:ring-ring/50 inline-flex border size-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]";

export type TournamentHeroSeat = {
  userId: string;
  name: string;
  image: string | null;
} | null;

function TournamentHeroSeatBlock({
  occupant,
  position,
  isViewer,
}: {
  occupant: TournamentHeroSeat;
  position: "left" | "right";
  isViewer: boolean;
}) {
  const m = useMessages();
  const positionLabel =
    position === "left"
      ? m.tournament.home.leftSeat
      : m.tournament.home.rightSeat;

  if (!occupant) {
    return (
      <div className="border-dimrule bg-raised relative flex h-16 min-h-16 min-w-0 flex-1 items-center gap-2.5 overflow-hidden rounded-md border px-3">
        <span
          aria-hidden="true"
          className="hatch hatch-on-ink absolute inset-0 rounded-md"
        />
        <span className="sr-only">{m.tournament.home.openPositionSr}</span>
      </div>
    );
  }

  const displayName = isViewer ? m.common.you : occupant.name;

  return (
    <div className="border-dimrule bg-raised flex h-16 min-h-16 min-w-0 flex-1 items-center gap-2.5 rounded-md border px-3">
      <UserAvatar
        name={occupant.name}
        image={occupant.image}
        className="bg-dimrule text-on-focus size-[34px] shrink-0 rounded-sm"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          dir="auto"
          className="text-body truncate [text-align:match-parent]"
        >
          {displayName}
        </span>
        <span className="text-dim text-[11px] leading-none">
          {positionLabel}
        </span>
      </span>
    </div>
  );
}

export function TournamentHero({
  name,
  eyebrow,
  startLine,
  sizeLine,
  statusLine,
  stats = [],
  estimate,
  series,
  viewerUserId,
  left,
  right,
  showYourTeam,
  backHref,
  onShare,
  sharePending,
  onInvite,
  tags,
  genderTag,
  joinSettings,
  actions,
}: {
  name: string;
  eyebrow: string;
  startLine: string | null;
  sizeLine: string | null;
  statusLine: string;
  /** Number tiles under the title, such as teams, courts and the price. */
  stats?: readonly { value: string; label: string }[];
  /** The one line about time: the estimate at the Social's Game length. */
  estimate?: ReactNode;
  series?: SeriesHeroLineSeries | null;
  viewerUserId: string;
  left: TournamentHeroSeat;
  right: TournamentHeroSeat;
  showYourTeam: boolean;
  backHref: string;
  onShare?: () => void;
  sharePending?: boolean;
  onInvite?: () => void;
  tags?: ReactNode;
  /** "Women only" and the like, beside the eyebrow. */
  genderTag?: string | null;
  /** `Hidden` and `Approval needed`, beside the Gender tag. */
  joinSettings?: GameJoinSettings;
  actions?: ReactNode;
}) {
  const m = useMessages();
  const titled = useGameBarSport() != null;
  return (
    <Surface
      as="article"
      tone="ink"
      className={cn("py-[22px] md:-mt-6", pageBleed)}
    >
      <div className={gameBarLayout(titled)}>
        <BackButton variant="boxed" surface="ink" href={backHref} />
        <GameBarSport tone="ink" />
        {tags || onShare || actions ? (
          <div className="flex items-center gap-2 justify-self-end">
            {tags}
            {onShare ? (
              <button
                type="button"
                aria-label={m.common.share}
                disabled={sharePending}
                onClick={onShare}
                className={cn(ACTION_BOX_DARK, "disabled:opacity-50")}
              >
                <ShareIcon aria-hidden="true" className="size-[18px]" />
              </button>
            ) : null}
            {actions}
          </div>
        ) : (
          <span className="size-11 shrink-0" aria-hidden="true" />
        )}
      </div>

      <div className="mt-7 flex items-center justify-between gap-3">
        <p className="text-dim text-meta min-w-0">{eyebrow}</p>
        <span className="flex shrink-0 items-center gap-1.5">
          {genderTag ? <ChallengeTag label={genderTag} tone="ink" /> : null}
          {joinSettings ? (
            <JoinSettingsHeroTags game={joinSettings} tone="ink" />
          ) : null}
        </span>
      </div>
      <PageTitle variant="hero" className="mt-2.5">
        {name}
      </PageTitle>
      {startLine ? <p className="text-lead mt-2.5">{startLine}</p> : null}
      {sizeLine ? <p className="text-dim text-meta mt-1">{sizeLine}</p> : null}
      {series ? (
        <SeriesHeroLine series={series} tone="ink" className="mt-3" />
      ) : null}
      {stats.length > 0 ? (
        <dl className="mt-[18px] flex gap-2">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="border-dimrule bg-raised min-w-0 flex-1 rounded-md border px-3 py-2.5"
            >
              <dd className="font-expanded truncate text-[22px] leading-none tracking-[-0.03em]">
                {stat.value}
              </dd>
              <dt className="text-dim mt-1.5 text-[11px] leading-tight">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      ) : null}
      {estimate}

      <div className="bg-dimrule my-[22px] h-px" />

      {showYourTeam ? (
        <>
          <p className="text-dim text-meta">{m.tournament.home.yourTeam}</p>
          {/* Left and Right are court sides, so the seats keep their side in Arabic. */}
          <div className="mt-3 flex gap-2 rtl:flex-row-reverse">
            <TournamentHeroSeatBlock
              occupant={left}
              position="left"
              isViewer={left?.userId === viewerUserId}
            />
            <TournamentHeroSeatBlock
              occupant={right}
              position="right"
              isViewer={right?.userId === viewerUserId}
            />
          </div>
        </>
      ) : null}

      <p
        className={cn(
          "text-dim text-meta leading-normal",
          showYourTeam ? "mt-3.5" : "mt-0",
        )}
      >
        {statusLine}
      </p>

      {onInvite ? (
        <Button
          type="button"
          variant="outline-inverse"
          size="lg"
          onClick={onInvite}
          className="mt-[18px] w-full"
        >
          {m.tournament.home.inviteAction}
        </Button>
      ) : null}
    </Surface>
  );
}
