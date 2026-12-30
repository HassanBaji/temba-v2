"use client";

import type {
  MaidanModeCard,
  MaidanPlayAction,
} from "@repo/domain/maidan-play";
import type { Sport } from "@repo/domain/sport";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { useMessages } from "~/components/locale-provider";
import { maidanTargetHref } from "~/lib/maidan-target-href";

import { ModePicture } from "./mode-picture";
import { SectionHead, SectionPage } from "./section-page";
import { TargetButtons } from "./target-buttons";

/** The frame of Maidan › Play, shared by the page's loaded, loading and error states. */
export function MaidanPlayFrame({
  sport,
  children,
}: {
  sport: Sport;
  children: ReactNode;
}) {
  const m = useMessages();
  return (
    <SectionPage
      section="play"
      sport={sport}
      title={m.maidan.play.title}
      lead={m.maidan.play.lead}
      pictureLabel={m.maidan.sections.play.picture[sport]}
    >
      {children}
    </SectionPage>
  );
}

/**
 * Maidan › Play (design 3b, 7d): the ways in as buttons, then a row per Game
 * mode with its picture, what it is and what is open in it.
 */
export function MaidanPlayView({
  actions,
  modes,
  sport,
}: {
  actions: readonly MaidanPlayAction[];
  modes: readonly MaidanModeCard[];
  sport: Sport;
}) {
  const m = useMessages();
  const modesId = useId();

  return (
    <MaidanPlayFrame sport={sport}>
      <TargetButtons buttons={actions} even />
      <section aria-labelledby={modesId} data-slot="maidan-modes">
        <SectionHead
          id={modesId}
          title={m.maidan.play.modesTitle}
          count={modes.length}
        />
        <ul className="border-rule divide-rule bg-paper rounded-card divide-y overflow-hidden border">
          {modes.map((card) => (
            <li key={card.mode}>
              <Link
                href={maidanTargetHref(card.target)}
                aria-label={card.accessibilityLabel}
                className="hover:bg-wash focus-visible:ring-ring/50 flex items-center gap-3.5 px-4 py-3 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset"
              >
                <ModePicture
                  mode={card.mode}
                  thumb
                  className="border-rule size-[68px] shrink-0 rounded-[11px] border"
                />
                <span className="min-w-0 flex-1">
                  <span className="text-lead block font-semibold">
                    {card.title}
                  </span>
                  <span className="text-eyebrow text-muted-foreground mt-px block">
                    {card.tagline}
                  </span>
                  <span className="text-eyebrow text-muted-foreground mt-[5px] block">
                    {card.line}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className="text-muted-foreground size-4 shrink-0 rtl:-scale-x-100"
                />
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-eyebrow text-muted-foreground mt-2 leading-normal">
          {m.maidan.play.footnote}
        </p>
      </section>
    </MaidanPlayFrame>
  );
}
