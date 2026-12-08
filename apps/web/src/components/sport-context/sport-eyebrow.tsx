"use client";

import { useMessages } from "~/components/locale-provider";
import { SportGlyph } from "~/components/temba/sport-glyph";

import { useSportContext } from "./sport-context-provider";

/** The active sport above the title of Games, Groups and Challenges. */
export function SportEyebrow() {
  const m = useMessages();
  const { sport } = useSportContext();
  return (
    <p className="text-eyebrow text-muted-foreground flex items-center gap-1.5">
      <SportGlyph sport={sport} className="size-3.5" />
      {m.common[sport]}
    </p>
  );
}
