"use client";

import { isSport, type Sport } from "@repo/domain/sport";
import type { SurfaceTone } from "@repo/domain/surface-tone";
import { createContext, useContext } from "react";

import { useMessages } from "~/components/locale-provider";
import { SportCoin } from "~/components/sport-context/sport-coin";
import { cn } from "~/lib/utils";

const GameBarSportContext = createContext<Sport | null>(null);

/** Names the Game's sport for every top bar the Game page draws under it. */
export function GameBarSportProvider({
  sport,
  children,
}: {
  sport: string | null | undefined;
  children: React.ReactNode;
}) {
  return (
    <GameBarSportContext.Provider value={isSport(sport) ? sport : null}>
      {children}
    </GameBarSportContext.Provider>
  );
}

/** Null outside a Game page, where a bar keeps back and its actions only. */
export function useGameBarSport(): Sport | null {
  return useContext(GameBarSportContext);
}

/** A Game bar with a title has three columns, so the title stays centred whatever the actions weigh. */
export function gameBarLayout(titled: boolean) {
  return titled
    ? "grid grid-cols-[1fr_auto_1fr] items-center gap-3"
    : "flex items-center justify-between gap-3";
}

/**
 * The sport coin and the sport name as a Game's bar title (ADR-0124), so the
 * player sees which world they are in before going back.
 */
export function GameBarSport({ tone }: { tone: SurfaceTone }) {
  const m = useMessages();
  const sport = useGameBarSport();
  if (!sport) {
    return null;
  }
  return (
    <p
      className={cn(
        "text-lead flex min-w-0 items-center justify-center gap-2 font-semibold",
        // The coin's arc is a cut in the surface it sits on.
        tone === "ink"
          ? "text-on-focus [&_path]:stroke-focus"
          : "text-ink [&_path]:stroke-paper",
      )}
    >
      <span aria-hidden="true" className="shrink-0">
        <SportCoin sport={sport} label={m.common[sport]} size="bar" />
      </span>
      <span className="truncate">{m.common[sport]}</span>
    </p>
  );
}
