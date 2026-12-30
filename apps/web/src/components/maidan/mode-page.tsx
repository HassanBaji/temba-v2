"use client";

import type { ReactNode } from "react";

import { useMessages } from "~/components/locale-provider";
import { MAIDAN_PLAY_HREF } from "~/lib/maidan-paths";

import { MaidanBackLink } from "./maidan-back-link";

/**
 * The frame of a Game mode's page (Versus, Rush): the way back to Play, the
 * mode's name and its lead, then the page's own blocks. Like `SectionPage` it
 * carries the page's `h1`, so the shell around it hides its own header.
 */
export function ModePage({
  title,
  lead,
  eyebrow,
  action,
  children,
}: {
  title: string;
  lead?: string | null;
  /** A short line above the title, such as the Sport context's sport. */
  eyebrow?: ReactNode;
  /** The page's own way in, drawn across from the back link. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const m = useMessages();
  return (
    <div data-slot="mode-page" className="flex min-w-0 flex-col max-md:pt-4">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <MaidanBackLink
          href={MAIDAN_PLAY_HREF}
          label={m.maidan.play.title}
          accessibilityLabel={m.webMaidan.backTo(m.maidan.play.title)}
        />
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <header className="mt-4 flex min-w-0 flex-col gap-0.5">
        {eyebrow}
        <h1 className="font-expanded text-h1 min-w-0 break-words leading-[1.08]">
          {title}
        </h1>
      </header>
      {lead ? (
        <p className="text-meta text-muted-foreground mt-[5px]">{lead}</p>
      ) : null}
      <div className="mt-5 min-w-0">{children}</div>
    </div>
  );
}
