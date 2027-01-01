import { Hatch } from "~/components/ui/hatch";
import {
  GAME_STATUS_LABELS,
  PLAYER_STATUS_LABELS,
  type GameStatus,
  type PlayerStatus,
} from "~/lib/admin/labels";
import { cn } from "~/lib/utils";

const LOUD: GameStatus[] = ["live", "needs_score"];

/** Plain text. The hatch marks the one thing still to come: the score. */
export function GameStatusText({ status }: { status: GameStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap",
        LOUD.includes(status)
          ? "text-ink font-semibold"
          : "text-muted-foreground",
      )}
    >
      {status === "needs_score" ? (
        <Hatch className="size-2.5 rounded-[2px] [--hatch-inset:var(--color-ink)] [--hatch-stroke:var(--color-ink)]" />
      ) : null}
      {GAME_STATUS_LABELS[status]}
    </span>
  );
}

export function PlayerStatusText({ status }: { status: PlayerStatus }) {
  return (
    <span
      className={
        status === "suspended" ? "font-semibold" : "text-muted-foreground"
      }
    >
      {PLAYER_STATUS_LABELS[status]}
    </span>
  );
}
