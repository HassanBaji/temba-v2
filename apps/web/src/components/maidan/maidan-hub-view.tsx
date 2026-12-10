"use client";

import type {
  MaidanHubSection,
  MaidanHubView as MaidanHubViewModel,
  MaidanNeedsYou,
} from "@repo/domain/maidan";
import type { Sport } from "@repo/domain/sport";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { SportGlyph } from "~/components/temba/sport-glyph";
import { Button } from "~/components/ui/button";
import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";

import { MaidanActionList } from "./maidan-action-list";
import { MaidanActionsBar } from "./maidan-actions-bar";
import { MaidanPicture } from "./maidan-picture";
import { SectionHead } from "./section-page";
import { SectionSquare } from "./section-square";

/**
 * At phone width the section cards sit two to a row, so an odd count leaves
 * the last one alone: it takes the whole row.
 */
export function sectionCardTakesRow(index: number, count: number) {
  return count % 2 === 1 && index === count - 1;
}

/**
 * The hub's own header (design 1a). `sport` is null until this browser's
 * sport is read, so a padel player never reads "Football" first.
 */
function MaidanHubHeader({ sport }: { sport: Sport | null }) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <header data-slot="maidan-hub-header" className="min-w-0">
      {sport ? (
        <p className="text-eyebrow text-muted-foreground flex items-center gap-1.5">
          <SportGlyph sport={sport} className="size-3.5" />
          {m.common[sport]}
        </p>
      ) : (
        <span aria-hidden="true" className="block h-4" />
      )}
      <div className="mt-0.5 flex min-w-0 flex-wrap items-baseline gap-x-2.5">
        <h1 className="font-expanded text-h1 leading-[1.1]">
          {m.maidan.title}
        </h1>
        {locale === "ar" ? null : (
          <span
            lang="ar"
            dir="rtl"
            className="text-title text-muted-foreground"
          >
            {m.maidan.titleArabic}
          </span>
        )}
      </div>
    </header>
  );
}

/**
 * The hub's header over whatever the hub is showing: its sections, or its
 * loading and error states. It carries the page's `h1`, so the shell around it
 * hides its own header.
 */
export function MaidanHubFrame({
  sport,
  className,
  children,
}: {
  sport: Sport | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-slot="maidan-hub"
      className={cn("flex min-w-0 flex-col gap-5 max-md:pt-[22px]", className)}
    >
      <MaidanHubHeader sport={sport} />
      {children}
    </div>
  );
}

function NeedsYouRow({ needsYou }: { needsYou: MaidanNeedsYou }) {
  return (
    <div
      data-slot="maidan-needs-you"
      role="group"
      aria-label={needsYou.accessibilityLabel}
      className="border-rule bg-paper rounded-card flex items-center gap-3 border px-3.5 py-[13px]"
    >
      <SectionSquare section="requests" />
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">{needsYou.title}</p>
        <p className="text-eyebrow text-muted-foreground">{needsYou.line}</p>
      </div>
      <Button
        asChild
        variant="outline"
        size="sm"
        className="border-rule text-meta font-semibold shadow-none"
      >
        <Link href={maidanTargetHref(needsYou.target)}>
          {needsYou.actionLabel}
        </Link>
      </Button>
    </div>
  );
}

function SectionCard({
  section,
  sport,
}: {
  section: MaidanHubSection;
  sport: Sport;
}) {
  return (
    <Link
      href={maidanTargetHref(section.target)}
      aria-label={section.accessibilityLabel}
      className="border-rule bg-paper hover:bg-wash focus-visible:ring-ring/50 rounded-card block h-full overflow-hidden border outline-none transition-colors focus-visible:ring-[3px]"
    >
      <span className="border-rule block border-b">
        <MaidanPicture
          section={section.key}
          sport={sport}
          className="h-[104px]"
        />
      </span>
      <span className="block px-3.5 pb-[13px] pt-3">
        <span className="text-lead block font-semibold">{section.title}</span>
        <span className="text-meta mt-[3px] block">{section.lines[0]}</span>
        <span className="text-eyebrow text-muted-foreground mt-px block">
          {section.lines[1]}
        </span>
      </span>
    </Link>
  );
}

/**
 * The Maidan hub (design 1a, 2a, 2b): the one row that needs the viewer, the
 * section cards, and the actions. Where the bottom nav shows, the actions wait
 * behind a pinned button; from `lg` they are a list on the page.
 */
export function MaidanHubView({
  view,
  sport,
}: {
  view: MaidanHubViewModel;
  sport: Sport;
}) {
  const m = useMessages();
  const sectionsId = useId();
  const actionsId = useId();
  const threeAcross = view.sections.length >= 3;

  return (
    // The pinned Actions bar stands 63 px over the shell's own bottom padding:
    // the rest of this padding is air, so nothing hides behind the bar.
    <MaidanHubFrame sport={sport} className="max-lg:pb-20">
      <div className="flex min-w-0 flex-col gap-6">
        {view.needsYou ? <NeedsYouRow needsYou={view.needsYou} /> : null}
        {/* Three across takes `md` and room in the hub's own box, so a
            phone-width column draws the phone's grid on any screen. */}
        <section aria-labelledby={sectionsId} className="@container min-w-0">
          <SectionHead
            id={sectionsId}
            title={m.maidan.hub.sectionsTitle}
            count={m.maidan.hub.sectionsHint}
          />
          <ul
            className={cn(
              "grid grid-cols-2 gap-2.5",
              threeAcross && "md:@[36rem]:grid-cols-3",
            )}
          >
            {view.sections.map((section, index) => (
              <li
                key={section.key}
                data-section={section.key}
                className={cn(
                  "min-w-0",
                  sectionCardTakesRow(index, view.sections.length) &&
                    "md:@[36rem]:col-span-1 col-span-2",
                )}
              >
                <SectionCard section={section} sport={sport} />
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby={actionsId} className="hidden lg:block">
          <SectionHead
            id={actionsId}
            title={m.maidan.hub.actionsTitle}
            count={view.actions.length}
          />
          <MaidanActionList actions={view.actions} className="bg-paper" />
        </section>
      </div>
      <MaidanActionsBar actions={view.actions} />
    </MaidanHubFrame>
  );
}
