"use client";

import Link from "next/link";

import { useMessages } from "~/components/locale-provider";
import { OtherSportMayHave } from "~/components/sport-context/other-sport-may-have";
import { Button } from "~/components/ui/button";
import { Hatch } from "~/components/ui/hatch";
import { MAIDAN_TEAM_HREF } from "~/lib/maidan-paths";
import type { Sport } from "@repo/domain/sport";

/** Open and Mine with nothing in the active sport: a hatched row where its Challenges will list. */
export function ChallengeSegmentEmpty({
  segment,
  sport,
}: {
  segment: "open" | "mine";
  sport: Sport;
}) {
  const m = useMessages();
  const title =
    segment === "open"
      ? m.maidan.versus.emptyTitle
      : m.sportContext.hubs.noChallengesOfYours[sport];
  const copy =
    segment === "open"
      ? m.maidan.versus.emptyCopy[sport]
      : m.challenge.mine.emptyCopy;
  return (
    <div className="border-rule p-4.5 space-y-4 rounded-xl border">
      <div className="flex items-center gap-3">
        <Hatch radius="md" className="block size-10 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Hatch radius="sm" className="block h-3 w-full" />
          <Hatch radius="sm" className="block h-3 w-3/5" />
        </div>
      </div>
      <div className="space-y-2">
        <h2 className="text-title font-semibold">{title}</h2>
        <p className="text-body text-muted-foreground">{copy}</p>
        <p className="text-body text-muted-foreground">
          {m.challenge[segment].untilThen}
        </p>
        <OtherSportMayHave />
      </div>
      <Button asChild variant="outline" className="border-rule shadow-none">
        <Link href={MAIDAN_TEAM_HREF}>
          {m.maidan.sections.team.title[sport]}
        </Link>
      </Button>
    </div>
  );
}
