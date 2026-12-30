"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { PageTitle } from "~/components/layout/page-title";
import { BackButton } from "~/components/ui/nav-icon-button";
import { detailBackHref } from "~/lib/dashboard-paths";
import { pageGutterX } from "~/lib/page-layout";
import { cn } from "~/lib/utils";

export function MobileTopBar({
  title,
  eyebrow,
  barTitle,
  backHref,
  action,
  icon,
  isSubPage,
  titleAs = "h1",
}: {
  title?: string;
  /** A short line above the title of a tab's own page. */
  eyebrow?: ReactNode;
  /** Drawn in place of the title text, such as a Game's sport coin and name. */
  barTitle?: ReactNode;
  icon?: ReactNode;
  backHref?: string;
  action?: ReactNode;
  isSubPage?: boolean;
  titleAs?: "h1" | "p";
}) {
  return (
    <header
      className={cn(
        "bg-background sticky top-0 z-40 flex h-[var(--mobile-top-bar-height)] shrink-0 items-center justify-between gap-2 pb-2 pt-4 lg:hidden",
        pageGutterX,
        // Inset shadow, not a border, so the hairline stays inside --mobile-top-bar-height.
        isSubPage && "shadow-[inset_0_-1px_0_var(--border)]",
      )}
    >
      {backHref && <BackButton href={backHref} />}
      {barTitle ? (
        <div className="flex min-w-0 flex-1 justify-center">{barTitle}</div>
      ) : title && eyebrow ? (
        <div className="min-w-0 flex-1">
          {eyebrow}
          <PageTitle
            as={titleAs}
            variant={isSubPage ? "compact" : "standard"}
            // The eyebrow's line and this one fill the bar's 44px exactly.
            className="text-foreground truncate leading-7"
          >
            {title}
          </PageTitle>
        </div>
      ) : title ? (
        <PageTitle
          as={titleAs}
          variant={isSubPage ? "compact" : "standard"}
          className="text-foreground flex-1 truncate"
        >
          {title}
        </PageTitle>
      ) : null}

      {icon ? <div className="size-11 shrink-0">{icon}</div> : null}
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function MobileTopBarFromPath({
  title,
  eyebrow,
  barTitle,
  icon,
  action,
  isSubPage,
  titleAs,
}: {
  title: string;
  eyebrow?: ReactNode;
  barTitle?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  isSubPage?: boolean;
  titleAs?: "h1" | "p";
}) {
  const pathname = usePathname();
  return (
    <MobileTopBar
      isSubPage={isSubPage}
      title={title}
      eyebrow={eyebrow}
      barTitle={barTitle}
      backHref={detailBackHref(pathname)}
      action={action}
      icon={icon}
      titleAs={titleAs}
    />
  );
}
