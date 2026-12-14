"use client";

import Link from "next/link";
import * as React from "react";

import { RowList } from "~/components/common/row-list";
import { useMessages } from "~/components/locale-provider";
import { SectionHead } from "~/components/maidan/section-page";
import { Button } from "~/components/ui/button";
import { gameHomeHref } from "~/lib/dashboard-paths";
import { maidanChallengeHref } from "~/lib/maidan-paths";
import type { ChallengeRequestOperatorAction } from "@repo/domain/challenge-request";
import type {
  OperatorQueueSection,
  OperatorRequestRowView,
} from "@repo/domain/challenge-request-card";
import { cn } from "~/lib/utils";

export type OperatorQueueHandlers = {
  /** The request being agreed to. */
  agreeingId: string | null;
  /** An answer is on its way: the rows wait for it. */
  busy: boolean;
  onAction: (
    view: OperatorRequestRowView,
    action: ChallengeRequestOperatorAction,
  ) => void;
};

/**
 * One request in the Operator queue: the Team and when it asked, the start and
 * the Venue that stand, the facts a field is booked by, the Team's line, what
 * it first asked for when the terms moved, where it stands, and what the
 * Operator may do. A posted one leads to its Challenge, and to its Game.
 */
export function OperatorRequestRow({
  view,
  agreeingId,
  busy,
  onAction,
}: { view: OperatorRequestRowView } & OperatorQueueHandlers) {
  const copy = useMessages().challengeRequest.operator;
  const titleId = React.useId();
  return (
    <li data-slot="operator-request" className="space-y-3 px-4 py-4">
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2.5">
          <h3 id={titleId} className="text-body min-w-0 font-semibold">
            <bdi>{view.teamName}</bdi>
          </h3>
          <span className="text-eyebrow text-muted-foreground shrink-0">
            {view.timeLabel}
          </span>
        </div>
        <p className="text-body">{view.title}</p>
        <p className="text-meta text-muted-foreground">{view.venueLine}</p>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {view.facts.map((fact, index) => (
          <li
            key={`${index}-${fact}`}
            className="border-rule text-eyebrow rounded-[6px] border px-[7px] py-1 leading-none"
          >
            {fact}
          </li>
        ))}
      </ul>
      {view.note ? (
        <p className="text-body whitespace-pre-line break-words">
          <bdi>{view.note}</bdi>
        </p>
      ) : null}
      {view.askedLine ? (
        <p className="text-meta text-muted-foreground">{view.askedLine}</p>
      ) : null}
      <p className="text-meta font-medium">{view.statusLine}</p>
      {view.actions.length > 0 || view.challengeId || view.gameId ? (
        <div className="flex flex-wrap gap-2">
          {view.actions.map((action, index) => (
            <Button
              key={action}
              type="button"
              size="sm"
              variant={index === 0 ? "default" : "outline"}
              aria-describedby={titleId}
              className={cn(index > 0 && "border-rule shadow-none")}
              pending={action === "agree" && agreeingId === view.id}
              disabled={busy}
              onClick={() => onAction(view, action)}
            >
              {copy.actions[action]}
            </Button>
          ))}
          {view.challengeId ? (
            <Button
              size="sm"
              variant="outline"
              className="border-rule shadow-none"
              asChild
            >
              <Link
                href={maidanChallengeHref(view.challengeId)}
                aria-describedby={titleId}
              >
                {copy.openChallenge}
              </Link>
            </Button>
          ) : null}
          {view.gameId ? (
            <Button
              size="sm"
              variant="outline"
              className="border-rule shadow-none"
              asChild
            >
              <Link href={gameHomeHref(view.gameId)} aria-describedby={titleId}>
                {copy.viewGame}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export type OperatorQueueSectionView = {
  key: OperatorQueueSection;
  title: string;
  rows: readonly OperatorRequestRowView[];
};

/** The queue in its sections: New, Waiting for the team, Booking, Posted, Closed. */
export function OperatorQueue({
  sections,
  ...handlers
}: {
  sections: readonly OperatorQueueSectionView[];
} & OperatorQueueHandlers) {
  const headId = React.useId();
  return (
    <div data-slot="operator-queue" className="flex flex-col gap-8">
      {sections.map((section) => (
        <section
          key={section.key}
          data-section={section.key}
          aria-labelledby={`${headId}-${section.key}`}
        >
          <SectionHead
            id={`${headId}-${section.key}`}
            title={section.title}
            count={section.rows.length}
          />
          <RowList variant="card" className="border-rule divide-rule bg-paper">
            {section.rows.map((view) => (
              <OperatorRequestRow key={view.id} view={view} {...handlers} />
            ))}
          </RowList>
        </section>
      ))}
    </div>
  );
}
