"use client";

import Link from "next/link";

import { TierCell } from "~/components/groups/tier-fish";
import { useMessages } from "~/components/locale-provider";
import { Hatch } from "~/components/ui/hatch";
import { youRatingsHref } from "~/lib/dashboard-paths";
import type { GroupMemberTierCell } from "@repo/domain/group-members-table";
import type {
  HomeGroupTierFigure,
  HomeGroupTierView,
} from "@repo/domain/home-group-tier";

import { SectionTitle } from "./section-title";

function Row({
  label,
  cell,
  children,
}: {
  label: string;
  cell: GroupMemberTierCell | null;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center justify-between gap-3 px-[22px] py-3.5">
      <span
        dir="auto"
        className="text-meta text-muted-foreground min-w-0 truncate"
      >
        {label}
      </span>
      <span className="flex shrink-0 items-center gap-2.5">
        {cell ? <TierCell cell={cell} /> : null}
        {children}
      </span>
    </span>
  );
}

function Figure({ figure }: { figure: HomeGroupTierFigure }) {
  return figure.points ? (
    <bdi dir="ltr" className="font-expanded tabular-nums">
      {figure.points}
    </bdi>
  ) : (
    <span className="text-meta text-muted-foreground">{figure.games}</span>
  );
}

/**
 * Home's rating section for a football player in a tier Group (ADR-0124): the
 * lead Group's Tier points, its band and place, then the other tier Groups.
 * A Provisional Group is hatched: it has no points to stand on yet.
 */
export function GroupTierCard({ view }: { view: HomeGroupTierView }) {
  const m = useMessages();
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle
        title={view.title}
        status={
          <p
            dir="auto"
            className="text-meta text-muted-foreground min-w-0 flex-1 truncate text-end"
          >
            {view.groupName}
          </p>
        }
      />
      <Link
        href={youRatingsHref("football")}
        aria-label={view.spoken}
        title={m.home.levelSection.opensRatings}
        className="border-rule bg-paper hover:bg-wash focus-visible:ring-ring/50 rounded-card divide-rule block divide-y overflow-hidden border outline-none transition-colors focus-visible:ring-[3px]"
      >
        <span className="flex flex-col gap-1.5 px-[22px] pb-4 pt-[18px]">
          <span className="text-meta text-muted-foreground">
            {view.pointsLabel}
          </span>
          {view.lead.points ? (
            <span className="font-expanded text-[56px] tabular-nums leading-none">
              <bdi dir="ltr">{view.lead.points}</bdi>
            </span>
          ) : (
            <span className="flex items-center gap-3">
              <Hatch radius="sm" className="block h-14 w-[132px] shrink-0" />
              <span className="text-meta text-muted-foreground min-w-0 truncate">
                {view.lead.games}
              </span>
            </span>
          )}
        </span>
        <Row
          label={view.tier.label}
          cell={view.tier.cell.kind === "place" ? null : view.tier.cell}
        >
          <span className="text-meta font-semibold">{view.tier.caption}</span>
        </Row>
        {view.others.map((row) => (
          <Row key={row.groupId} label={row.name} cell={row.cell}>
            <Figure figure={row} />
          </Row>
        ))}
      </Link>
    </section>
  );
}
