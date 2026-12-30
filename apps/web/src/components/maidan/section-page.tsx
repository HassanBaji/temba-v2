"use client";

import type { MaidanSection } from "@repo/domain/maidan";
import type { Sport } from "@repo/domain/sport";
import type { ReactNode } from "react";

import { useMessages } from "~/components/locale-provider";
import { MAIDAN_HREF } from "~/lib/maidan-paths";

import { MaidanBackLink } from "./maidan-back-link";
import { MaidanPicture } from "./maidan-picture";

export type SectionPageProps = {
  section: MaidanSection;
  sport: Sport;
  title: string;
  lead?: string | null;
  pictureLabel: string;
  /** Defaults to the hub. */
  backHref?: string;
  /** Defaults to "Maidan". */
  backLabel?: string;
  children: ReactNode;
};

/**
 * The frame of a Maidan section page (design 3a, 3b, 3c): the way back, the
 * section's picture, the title and its lead, then the page's own blocks. It
 * carries the page's `h1`, so the shell around it hides its own header:
 * `<DashboardShell hidePageHeader hideMobileTopBar>`.
 */
export function SectionPage({
  section,
  sport,
  title,
  lead,
  pictureLabel,
  backHref = MAIDAN_HREF,
  backLabel,
  children,
}: SectionPageProps) {
  const m = useMessages();
  return (
    <div data-slot="section-page" className="flex min-w-0 flex-col max-md:pt-4">
      <MaidanBackLink
        href={backHref}
        label={backLabel ?? m.common.maidan}
        accessibilityLabel={
          backLabel === undefined
            ? m.maidan.backA11y
            : m.webMaidan.backTo(backLabel)
        }
      />
      {/* The taller picture takes `md` and room in the page's own box, so a
          phone-width column draws the phone's picture on any screen. */}
      <div className="border-rule @container mt-3.5 overflow-hidden rounded-xl border">
        <MaidanPicture
          section={section}
          sport={sport}
          label={pictureLabel}
          className="md:@[36rem]:h-40 h-28"
        />
      </div>
      <h1 className="font-expanded text-h1 mt-4 min-w-0 break-words leading-[1.08]">
        {title}
      </h1>
      {lead ? (
        <p className="text-meta text-muted-foreground mt-[5px]">{lead}</p>
      ) : null}
      <div className="mt-5 flex min-w-0 flex-col gap-6">{children}</div>
    </div>
  );
}

/** "Open" with its count on the right, as the design's section heads. */
export function SectionHead({
  title,
  count,
  id,
}: {
  title: string;
  count?: number | string | null;
  id?: string;
}) {
  return (
    <div
      data-slot="section-head"
      className="flex items-baseline justify-between gap-3 pb-2.5"
    >
      <h2 id={id} className="text-title min-w-0 font-semibold">
        {title}
      </h2>
      {count != null ? (
        <p className="text-meta text-muted-foreground shrink-0">{count}</p>
      ) : null}
    </div>
  );
}
