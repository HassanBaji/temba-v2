"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

import { isNavItemActive, appNavItems } from "~/components/layout/app-nav";
import { useMessages } from "~/components/locale-provider";
import { cn } from "~/lib/utils";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <BottomNavBar
      pathname={pathname}
      data-slot="bottom-nav"
      className="fixed inset-x-0 bottom-0 z-50 lg:hidden"
      style={{
        height:
          "calc(var(--bottom-nav-height) + env(safe-area-inset-bottom, 0px))",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    />
  );
}

/** The bar for a given path. `BottomNav` pins it to the viewport. */
export function BottomNavBar({
  pathname,
  className,
  style,
  ...props
}: ComponentProps<"nav"> & { pathname: string }) {
  const m = useMessages();
  const items = appNavItems(m);

  return (
    <nav
      aria-label={m.webUi.primaryNav}
      {...props}
      className={cn("border-rule bg-paper grid border-t", className)}
      style={{
        gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        ...style,
      }}
    >
      {items.map((item) => {
        const active = isNavItemActive(pathname, item);

        return (
          <Link
            key={item.slot}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring/50 relative flex h-full min-h-11 w-full min-w-11 flex-col items-center justify-center gap-0.5 text-[11.5px] leading-none outline-none focus-visible:ring-[3px]",
              active
                ? "text-ink font-semibold"
                : "text-muted-foreground font-medium",
              active &&
                !item.marked &&
                "before:bg-ink before:absolute before:inset-x-3 before:-top-px before:h-0.5 [&>svg]:stroke-[2.5]",
            )}
          >
            {item.marked ? <NavMark>{item.icon}</NavMark> : item.icon}
            <span>{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * The marked item's block (ADR-0126). Its slot is as tall as any other icon,
 * so the five labels share a baseline; the block sits at the slot's floor,
 * 4 px above the label, and rises over the bar's top edge. The ring is the
 * bar's own colour, so the block reads as cut out of the bar.
 */
function NavMark({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-[21px] items-end">
      <span
        data-slot="bottom-nav-mark"
        className="border-paper bg-ink text-paper mb-0.5 box-content flex size-[46px] shrink-0 items-center justify-center rounded-xl border-[3px] bg-clip-padding"
      >
        {children}
      </span>
    </span>
  );
}
