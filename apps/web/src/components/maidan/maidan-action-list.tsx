import type { MaidanHubAction } from "@repo/domain/maidan";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";

import { SectionSquare } from "./section-square";

/**
 * The hub's actions as one bordered list (design 2a, 2b): each row is a link
 * marked with the square of the section it belongs to.
 */
export function MaidanActionList({
  actions,
  onNavigate,
  className,
}: {
  actions: readonly MaidanHubAction[];
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <ul
      data-slot="maidan-action-list"
      className={cn(
        "border-rule divide-rule rounded-card divide-y overflow-hidden border",
        className,
      )}
    >
      {actions.map((action) => (
        <li key={action.key}>
          <Link
            href={maidanTargetHref(action.target)}
            aria-label={action.accessibilityLabel}
            onClick={onNavigate}
            className="hover:bg-wash focus-visible:ring-ring/50 flex items-center gap-3 px-4 py-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset"
          >
            <SectionSquare section={action.section} />
            <span className="min-w-0 flex-1">
              <span className="text-body block font-semibold">
                {action.title}
              </span>
              <span className="text-eyebrow text-muted-foreground block leading-[1.4]">
                {action.line}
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
  );
}
