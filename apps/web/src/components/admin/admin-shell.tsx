"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { TembaWordmark } from "~/components/ui/temba-wordmark";
import { ACTOR_ROLE_LABELS } from "~/lib/admin/labels";
import { cn } from "~/lib/utils";

import { useAdmin } from "./admin-context";
import { SportFilter } from "./sport-filter";
import { ThemeSelect } from "./theme-select";
import { useAdminParams } from "./use-admin-params";

const PAGES = [
  [
    { path: "/admin", label: "Overview" },
    { path: "/admin/activity", label: "Activity" },
    { path: "/admin/retention", label: "Retention" },
  ],
  [
    { path: "/admin/players", label: "Players" },
    { path: "/admin/games", label: "Games" },
    { path: "/admin/groups", label: "Groups" },
    { path: "/admin/socials", label: "Socials" },
    { path: "/admin/teams", label: "Teams" },
    { path: "/admin/venues", label: "Venues" },
  ],
  [{ path: "/admin/audit", label: "Audit log" }],
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const admin = useAdmin();
  const { href } = useAdminParams();
  const isCurrent = (path: string) =>
    path === "/admin" ? pathname === path : pathname.startsWith(path);
  return (
    <div className="bg-paper text-ink grid min-h-dvh min-w-[1100px] grid-cols-[208px_minmax(0,1fr)]">
      <a
        href="#admin-main"
        className="bg-paper border-ink text-meta sr-only z-50 rounded-md border px-3 py-2 focus:not-sr-only focus:absolute focus:start-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside className="border-rule sticky top-0 flex h-dvh flex-col border-e">
        <div className="flex h-14 items-center px-5">
          <TembaWordmark />
        </div>
        <nav
          aria-label="Admin"
          className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-2"
        >
          {PAGES.map((section, index) => (
            <ul
              key={index}
              className={cn(
                "flex flex-col gap-0.5",
                index > 0 && "border-rule border-t pt-3",
              )}
            >
              {section.map(({ path, label }) => (
                <li key={path}>
                  <Link
                    href={href(path)}
                    aria-current={isCurrent(path) ? "page" : undefined}
                    className={cn(
                      "text-body focus-visible:ring-ring/50 flex h-8 items-center rounded-md px-2 outline-none focus-visible:ring-[3px]",
                      isCurrent(path)
                        ? "bg-wash font-semibold"
                        : "text-muted-foreground hover:text-ink",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        <div className="border-rule flex flex-col gap-3 border-t p-4">
          <div>
            <p className="text-meta truncate font-semibold">{admin.name}</p>
            <p className="text-eyebrow text-muted-foreground">
              {ACTOR_ROLE_LABELS[admin.role]}
              {admin.role === "support" ? ", read only" : null}
            </p>
          </div>
          <ThemeSelect />
          {/* A full load, so the page after it takes the visitor's own language again. */}
          <a
            href="/dashboard"
            className="text-meta text-muted-foreground hover:text-ink"
          >
            Back to Temba
          </a>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="border-rule bg-paper sticky top-0 z-20 flex h-14 items-center justify-between gap-6 border-b px-8">
          {pathname.startsWith("/admin/audit") ? (
            <p className="text-meta text-muted-foreground">
              The audit log covers both sports
            </p>
          ) : (
            <SportFilter />
          )}
          <p className="text-eyebrow text-muted-foreground">
            Times are in Bahrain
          </p>
        </header>
        <main id="admin-main" className="mx-auto max-w-[1360px] px-8 py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
