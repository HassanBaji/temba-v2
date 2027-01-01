"use client";

import * as React from "react";

import { UserAvatar } from "~/components/common/user-avatar";
import { useLocale, useMessages } from "~/components/locale-provider";
import { OpenSeat } from "~/components/temba/seat";
import { firstName, sideJoinAccessibleName } from "@repo/domain/game-card";
import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import { cn } from "~/lib/utils";
import { type RouterOutputs } from "~/trpc/react";

export type HubListSide =
  RouterOutputs["games"]["listMyGames"][number]["sides"][number];
type Occupant = NonNullable<HubListSide["left"]>;
type Position = "left" | "right";

const LINE_CLASS = "flex h-9 w-full min-w-0 items-center gap-[9px]";

function TakenSeat({ occupant }: { occupant: Occupant }) {
  const m = useMessages();
  return (
    <div className={LINE_CLASS} data-slot="taken-seat">
      <UserAvatar
        name={occupant.name}
        image={occupant.image}
        solid
        className={cn(
          "size-7 rounded-sm",
          occupant.isViewer &&
            "outline-ink outline-solid outline-[1.5px] outline-offset-2",
        )}
      />
      <span
        dir="auto"
        className="text-ink min-w-0 truncate text-sm font-semibold"
      >
        {occupant.isViewer ? m.common.you : firstName(occupant.name)}
      </span>
      {occupant.levelBand ? (
        <span dir="ltr" className="text-muted-foreground text-eyebrow shrink-0">
          {displayLabelFromStoredBand(occupant.levelBand)}
        </span>
      ) : null}
    </div>
  );
}

function OpenSeatLine({
  side,
  position,
  pending,
  onJoin,
}: {
  side: HubListSide;
  position: Position;
  pending: boolean;
  onJoin?: (sideIndex: number, position: Position) => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const face = (
    <>
      <OpenSeat size="mark" />
      <span className="text-muted-foreground text-meta min-w-0 truncate">
        {m.webGame.summary.openSeat}
      </span>
    </>
  );
  if (!onJoin) {
    return <div className={LINE_CLASS}>{face}</div>;
  }
  const partner = position === "left" ? side.right : side.left;
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={sideJoinAccessibleName(
        side.sideIndex,
        position,
        partner?.name ?? null,
        locale,
      )}
      className={cn(
        LINE_CLASS,
        "pointer-events-auto relative z-10 cursor-pointer rounded-sm text-start outline-none transition-opacity",
        "focus-visible:ring-ring/50 hover:opacity-70 focus-visible:ring-[3px]",
        "disabled:cursor-default disabled:opacity-50",
      )}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onJoin(side.sideIndex, position);
      }}
    >
      {face}
    </button>
  );
}

/** The two sides of a padel Game as short lists: a side's left seat is its first line. */
export function FriendlyRoster({
  sides,
  joinable,
  pending,
  onJoin,
}: {
  sides: HubListSide[];
  joinable: boolean;
  pending: boolean;
  onJoin?: (sideIndex: number, position: Position) => void;
}) {
  const m = useMessages();
  return (
    <div
      className="border-rule mt-4 flex items-center gap-3 border-t pt-4"
      data-slot="friendly-roster"
    >
      {sides.map((side, index) => (
        <React.Fragment key={side.sideIndex}>
          {index > 0 ? (
            <span
              aria-hidden="true"
              className="text-muted-foreground text-eyebrow shrink-0 font-semibold"
            >
              {m.webGame.joinSheet.versus}
            </span>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {(["left", "right"] as const).map((position) => {
              const occupant = side[position];
              return occupant ? (
                <TakenSeat key={position} occupant={occupant} />
              ) : (
                <OpenSeatLine
                  key={position}
                  side={side}
                  position={position}
                  pending={pending}
                  onJoin={joinable ? onJoin : undefined}
                />
              );
            })}
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}
