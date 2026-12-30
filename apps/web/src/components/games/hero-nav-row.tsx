"use client";

import type { SurfaceTone } from "@repo/domain/surface-tone";

import {
  GameBarSport,
  gameBarLayout,
  useGameBarSport,
} from "~/components/games/game-bar-sport";
import { BackButton } from "~/components/ui/nav-icon-button";
import { cn } from "~/lib/utils";

const GAMES_FALLBACK = "/dashboard/games";

/**
 * The top row of a Game hero: back on the left, the actions on the right and,
 * on the Game page, the sport between them.
 */
export function HeroNavRow({
  tone,
  actions,
}: {
  tone: SurfaceTone;
  actions?: React.ReactNode;
}) {
  const titled = useGameBarSport() != null;
  return (
    <div className={gameBarLayout(titled)}>
      <BackButton variant="boxed" surface={tone} href={GAMES_FALLBACK} />
      <GameBarSport tone={tone} />
      {actions ? (
        <div
          className={cn(
            "flex shrink-0 items-center gap-2 justify-self-end",
            tone === "ink" ? "text-on-focus" : "text-ink",
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}
