"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { useMessages } from "~/components/locale-provider";
import type { Sport } from "@repo/domain/sport";

export const SPORT_SETTINGS_HREF: Record<Sport, string> = {
  padel: "/dashboard/you/settings/padel",
  football: "/dashboard/you/settings/football",
};

/** A dashed chip for each sport the User has not set up yet. */
export function AddSportChips({ sports }: { sports: readonly Sport[] }) {
  const m = useMessages();
  if (sports.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {sports.map((sport) => (
        <Link
          key={sport}
          href={SPORT_SETTINGS_HREF[sport]}
          aria-label={m.you.header.addSport(m.common[sport])}
          className="border-rule text-muted-foreground hover:text-ink hover:bg-wash focus-visible:ring-ring/50 text-body inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-dashed px-4 outline-none focus-visible:ring-[3px]"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          {m.common[sport]}
        </Link>
      ))}
    </div>
  );
}
