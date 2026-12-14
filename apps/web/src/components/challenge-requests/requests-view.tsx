"use client";

import Link from "next/link";
import * as React from "react";

import { useMessages } from "~/components/locale-provider";
import { SectionHead } from "~/components/maidan/section-page";
import { Button } from "~/components/ui/button";
import { Hatch } from "~/components/ui/hatch";
import { Skeleton } from "~/components/ui/skeleton";
import { MAIDAN_NEW_REQUEST_HREF } from "~/lib/maidan-paths";
import type { ChallengeRequestCardView } from "@repo/domain/challenge-request-card";
import type { Sport } from "@repo/domain/sport";

import { NoTeamsNotice } from "./no-teams-notice";
import {
  EarlierRequestRow,
  RequestCard,
  type RequestCardHandlers,
} from "./request-card";

const LIST =
  "border-rule divide-rule bg-paper rounded-card divide-y overflow-hidden border";

/** Nothing asked yet: the three steps a request goes through, all still ahead, and what to do. */
function NoRequests() {
  const copy = useMessages().challengeRequest.page;
  return (
    <div
      data-slot="requests-empty"
      className="border-rule bg-paper rounded-card border px-4 py-3.5"
    >
      <div aria-hidden="true" className="grid grid-cols-3 gap-[3px]">
        {Array.from({ length: 3 }, (_, index) => (
          <Hatch key={index} className="block h-[5px] rounded-[2px]" />
        ))}
      </div>
      <h2 className="text-body mt-3 font-semibold">{copy.emptyTitle}</h2>
      <p className="text-eyebrow text-muted-foreground mt-[3px] leading-[1.45]">
        {copy.emptyCopy}
      </p>
    </div>
  );
}

/**
 * Maidan › Requests under its lead (design 3c): the way to ask, the requests
 * still open with where each stands, and the ones that are over.
 */
export function RequestsBody({
  sport,
  acts,
  open,
  earlier,
  ...handlers
}: {
  /** The Sport context: the requests listed are this sport's. */
  sport: Sport;
  /** False when the viewer acts for no Team of the sport. */
  acts: boolean;
  open: readonly ChallengeRequestCardView[];
  earlier: readonly ChallengeRequestCardView[];
} & RequestCardHandlers) {
  const copy = useMessages().challengeRequest.page;
  const openId = React.useId();
  const earlierId = React.useId();
  return (
    <>
      {acts ? (
        <Button
          asChild
          className="h-11.5 min-h-11.5 text-meta rounded-lg font-semibold"
        >
          <Link href={MAIDAN_NEW_REQUEST_HREF}>{copy.request}</Link>
        </Button>
      ) : (
        <NoTeamsNotice sport={sport} />
      )}
      {acts && open.length === 0 && earlier.length === 0 ? (
        <NoRequests />
      ) : null}
      {open.length > 0 ? (
        <section aria-labelledby={openId}>
          <SectionHead id={openId} title={copy.openTitle} count={open.length} />
          <ul className={LIST}>
            {open.map((view) => (
              <RequestCard key={view.id} view={view} {...handlers} />
            ))}
          </ul>
        </section>
      ) : null}
      {earlier.length > 0 ? (
        <section aria-labelledby={earlierId}>
          <SectionHead id={earlierId} title={copy.earlierTitle} />
          <ul className={LIST}>
            {earlier.map((view) => (
              <EarlierRequestRow key={view.id} view={view} />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

/** The button and two cards while the requests load. */
export function RequestsSkeleton() {
  const m = useMessages();
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={m.webChallengeRequest.loadingA11y}
      data-slot="requests-skeleton"
      className="flex flex-col gap-6"
    >
      <Skeleton className="h-11.5 rounded-lg" />
      <div className={LIST}>
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="space-y-2.5 px-4 py-3.5">
            <Skeleton className="h-4 w-44 max-w-full" />
            <Skeleton className="h-3 w-56 max-w-full" />
            <Skeleton className="h-[5px] rounded-[2px]" />
            <Skeleton className="h-3 w-40 max-w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
