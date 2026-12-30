"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import type { ChallengeRequestTeamAction } from "@repo/domain/challenge-request";
import type { ChallengeRequestCardView } from "@repo/domain/challenge-request-card";
import { cn } from "~/lib/utils";

import { RequestStepper } from "./request-stepper";
import {
  requestAnswerActions,
  requestCardLink,
  requestEarlierLine,
  type RequestCardLink,
} from "./requests-model";

export type RequestCardHandlers = {
  /** The request whose new time is being accepted. */
  acceptingId: string | null;
  /** An answer or a withdrawal is on its way: the cards wait for it. */
  busy: boolean;
  onAction: (
    view: ChallengeRequestCardView,
    action: ChallengeRequestTeamAction,
  ) => void;
};

const SUBLINE = "text-eyebrow text-muted-foreground mt-[3px] leading-[1.45]";

/** "Open the challenge" or "View game": its hit area is the whole card. */
function CardLink({
  link,
  titleId,
}: {
  link: RequestCardLink;
  titleId: string;
}) {
  const copy = useMessages().challengeRequest.card;
  return (
    <Link
      href={link.href}
      aria-describedby={titleId}
      className="text-meta focus-visible:ring-ring/50 mt-2 inline-flex items-center gap-1 rounded-sm font-semibold outline-none after:absolute after:inset-0 focus-visible:ring-[3px]"
    >
      {link.kind === "game" ? copy.viewGame : copy.openChallenge}
      <ChevronRight
        aria-hidden="true"
        className="size-4 shrink-0 rtl:-scale-x-100"
      />
    </Link>
  );
}

/**
 * One open request (design 3c): what is asked and where it stands, then the
 * two answers to a suggestion or the line on what happens next. A request on
 * the board leads to its Challenge.
 */
export function RequestCard({
  view,
  acceptingId,
  busy,
  onAction,
}: { view: ChallengeRequestCardView } & RequestCardHandlers) {
  const copy = useMessages().challengeRequest.card;
  const titleId = React.useId();
  const link = requestCardLink(view);
  const answers = requestAnswerActions(view.actions);
  return (
    <li
      data-slot="request-card"
      className={cn(
        "relative px-4 py-3.5",
        link && "hover:bg-wash transition-colors",
      )}
    >
      <div
        className={cn(
          "flex justify-between gap-2.5",
          view.needsAnswer ? "items-start" : "items-baseline",
        )}
      >
        <h3
          id={titleId}
          className="text-body min-w-0 font-semibold leading-[1.3]"
        >
          {view.title}
        </h3>
        {view.needsAnswer ? (
          <span
            aria-hidden="true"
            data-slot="needs-answer-dot"
            className="bg-ink mt-1.5 size-[7px] shrink-0 rounded-full"
          />
        ) : view.timeLabel ? (
          <span className="text-eyebrow text-muted-foreground shrink-0">
            {view.timeLabel}
          </span>
        ) : null}
      </div>
      <p className={SUBLINE}>{view.subline}</p>
      {view.steps ? (
        <RequestStepper steps={view.steps} className="mt-[11px]" />
      ) : null}
      {answers.length > 0 ? (
        <div className="mt-[13px] flex flex-wrap gap-2">
          {answers.map((action) => {
            const accepts = action === "accept_suggestion";
            return (
              <Button
                key={action}
                type="button"
                size="sm"
                variant={accepts ? "default" : "outline"}
                aria-describedby={titleId}
                className={cn(
                  "text-meta h-[38px] min-h-[38px] min-w-fit flex-1 px-3.5 font-semibold",
                  !accepts && "border-rule shadow-none",
                )}
                pending={accepts && acceptingId === view.id}
                disabled={busy}
                onClick={() => onAction(view, action)}
              >
                {copy.actions[action]}
              </Button>
            );
          })}
        </div>
      ) : null}
      {view.footnote ? (
        <p className="text-eyebrow text-muted-foreground mt-2.5 leading-[1.45]">
          {view.footnote}
        </p>
      ) : null}
      {link ? <CardLink link={link} titleId={titleId} /> : null}
      {view.actions.includes("withdraw") ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          aria-describedby={titleId}
          className="text-meta text-muted-foreground -mb-2 -ms-3 mt-1 font-medium"
          disabled={busy}
          onClick={() => onAction(view, "withdraw")}
        >
          {copy.actions.withdraw}
        </Button>
      ) : null}
    </li>
  );
}

/** A request that is over: what was asked and how it ended. One that became a Game leads to it. */
export function EarlierRequestRow({
  view,
}: {
  view: ChallengeRequestCardView;
}) {
  const titleId = React.useId();
  const link = requestCardLink(view);
  const line = requestEarlierLine(view);
  return (
    <li
      data-slot="earlier-request"
      className={cn(
        "relative px-4 py-3.5",
        link && "hover:bg-wash transition-colors",
      )}
    >
      <h3 id={titleId} className="text-body font-medium leading-[1.3]">
        {view.title}
      </h3>
      <p className={SUBLINE}>{view.subline}</p>
      {line ? <p className={SUBLINE}>{line}</p> : null}
      {link ? <CardLink link={link} titleId={titleId} /> : null}
    </li>
  );
}
