"use client";

import Link from "next/link";

import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { MAIDAN_TEAM_HREF } from "~/lib/maidan-paths";
import type { Sport } from "@repo/domain/sport";

/** None of the viewer's Teams of the sport may ask: why, and the way to My team. */
export function NoTeamsNotice({ sport }: { sport: Sport }) {
  const m = useMessages();
  const copy = m.challengeRequest.form;
  return (
    <div data-slot="no-teams-notice" className="flex flex-col gap-3.5">
      <div className="space-y-1">
        <h2 className="text-title font-semibold">{copy.noTeamsTitle}</h2>
        <p className="text-meta text-muted-foreground">{copy.noTeamsCopy}</p>
      </div>
      <Button
        asChild
        className="h-11.5 min-h-11.5 text-meta rounded-lg font-semibold"
      >
        <Link href={MAIDAN_TEAM_HREF}>
          {m.maidan.sections.team.title[sport]}
        </Link>
      </Button>
    </div>
  );
}
