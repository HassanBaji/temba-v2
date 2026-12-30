"use client";

import type { Sport } from "@repo/domain/sport";
import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { useMessages } from "~/components/locale-provider";
import { SportGlyph } from "~/components/temba/sport-glyph";
import { cn } from "~/lib/utils";

import { useSportContext } from "./sport-context-provider";
import { SportSheet } from "./sport-sheet";

const LINE = "text-eyebrow text-muted-foreground flex items-center gap-1.5";

/**
 * A sport over a page's title. With `onSwitch` it is a button; its press area
 * reaches past the line, which stays 16px high so the mobile top bar still
 * fits the title under it.
 */
export function SportEyebrowView({
  sport,
  onSwitch,
}: {
  sport: Sport;
  onSwitch?: () => void;
}) {
  const m = useMessages();
  const name = (
    <>
      <SportGlyph sport={sport} className="size-3.5" />
      {m.common[sport]}
    </>
  );
  if (!onSwitch) {
    return <p className={LINE}>{name}</p>;
  }
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={m.sportContext.header.switchSport(m.common[sport])}
      onClick={onSwitch}
      className={cn(
        LINE,
        "hover:text-foreground focus-visible:ring-ring/50 relative w-fit rounded-sm outline-none transition-colors before:absolute before:-inset-x-2 before:-bottom-3 before:-top-4 focus-visible:ring-[3px]",
      )}
    >
      {name}
      <ChevronsUpDown aria-hidden="true" className="size-3" />
    </button>
  );
}

/**
 * The active sport above the title of Games, Groups, Maidan, Versus and Rush.
 * With two sports it opens the "Your sports" sheet (ADR-0127).
 */
export function SportEyebrow() {
  const { sport, canSwitch } = useSportContext();
  const [sheetOpen, setSheetOpen] = useState(false);
  if (!canSwitch) {
    return <SportEyebrowView sport={sport} />;
  }
  return (
    <>
      <SportEyebrowView sport={sport} onSwitch={() => setSheetOpen(true)} />
      <SportSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}
