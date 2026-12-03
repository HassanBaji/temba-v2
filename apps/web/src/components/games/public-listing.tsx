"use client";

import { Globe, Users } from "lucide-react";

import { useMessages } from "~/components/locale-provider";
import { cn } from "~/lib/utils";
import type { PublicListing } from "@repo/domain/game-audience";

/** Where a Game shown in Public comes from: its Group, or Public game (ADR-0122). */
export function PublicOriginLine({
  origin,
  className,
}: {
  origin: PublicListing["origin"];
  className?: string;
}) {
  const m = useMessages();
  const Icon = origin.kind === "group" ? Users : Globe;
  return (
    <p
      data-slot="public-origin"
      data-origin={origin.kind}
      className={cn(
        "text-meta flex min-w-0 items-center gap-1.5 font-semibold",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="sr-only">
        {m.publicGames.card.originA11y(origin.label)}
      </span>
      <span aria-hidden="true" dir="auto" className="min-w-0 truncate">
        {origin.label}
      </span>
    </p>
  );
}

/** How a new player gets in, and what joining takes or the Game counts toward. */
export function PublicListingLines({ listing }: { listing: PublicListing }) {
  return (
    <div data-slot="public-listing" className="min-w-0 flex-1 text-[13.5px]">
      <p className="truncate font-semibold">{listing.entry}</p>
      <small className="text-muted-foreground mt-0.5 block truncate text-[12.5px]">
        {listing.note}
      </small>
    </div>
  );
}
