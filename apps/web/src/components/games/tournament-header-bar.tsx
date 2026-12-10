"use client";

import type { ReactNode } from "react";

import {
  GameBarSport,
  gameBarLayout,
  useGameBarSport,
} from "~/components/games/game-bar-sport";
import { BackButton } from "~/components/ui/nav-icon-button";
import { cn } from "~/lib/utils";

/**
 * Back, then the role chip and the header's action boxes, on ink or paper. On
 * the Game page the sport sits between them.
 */
export function TournamentHeaderBar({
  surface,
  backHref,
  chip,
  children,
}: {
  surface: "ink" | "paper";
  backHref: string;
  chip: string | null;
  /** The action boxes after the chip: share, the ⋮ menu. */
  children?: ReactNode;
}) {
  const titled = useGameBarSport() != null;
  return (
    <div className={gameBarLayout(titled)}>
      <BackButton variant="boxed" surface={surface} href={backHref} />
      <GameBarSport tone={surface} />
      <div className="flex items-center gap-2 justify-self-end">
        {chip ? (
          <span
            className={cn(
              "text-eyebrow rounded-sm border px-2 py-1 uppercase tracking-[0.1em]",
              surface === "ink"
                ? "border-dimrule text-dim"
                : "border-rule text-muted-foreground",
            )}
          >
            {chip}
          </span>
        ) : null}
        {children}
      </div>
    </div>
  );
}
