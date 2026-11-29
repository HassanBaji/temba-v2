"use client";

import * as React from "react";

import { DisclosureRow } from "~/app/dashboard/games/new/_parts/disclosure-row";
import type { CreateCourt } from "~/app/dashboard/games/new/_parts/venue-field";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { FieldError } from "~/components/ui/field";
import {
  namedCourtsNote,
  namedCourtsValue,
  type SocialCourtsCard,
} from "@repo/domain/social-courts";

/**
 * The Court count a Social's size works out to (ADR-0116), with the optional
 * naming of which Courts those are.
 */
export function CourtCountCard({
  card,
  courts,
  courtIds,
  courtError,
  onToggleCourt,
}: {
  card: SocialCourtsCard;
  courts: readonly CreateCourt[];
  courtIds: readonly string[];
  courtError?: string;
  onToggleCourt: (courtId: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const [naming, setNaming] = React.useState(false);
  const named = courtIds.length;
  const full = named >= card.courtCount;

  return (
    <div className="border-rule rounded-card overflow-hidden border">
      <div aria-live="polite" className="flex items-center gap-3.5 p-[18px]">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          className="size-7 shrink-0"
        >
          <rect x="5" y="2.5" width="14" height="19" rx="2" />
          <path d="M5 8.5h14M5 15.5h14M12 8.5v7" />
        </svg>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-expanded text-title">{card.title}</p>
            <p className="text-muted-foreground text-eyebrow">{card.from}</p>
          </div>
          <p className="text-muted-foreground text-meta mt-0.5">{card.note}</p>
        </div>
      </div>
      {card.canName ? (
        <DisclosureRow
          id="game-court-naming"
          label={m.socialCreate.courts.name}
          value={namedCourtsValue(named, card.courtCount, locale)}
          open={naming || Boolean(courtError)}
          onOpenChange={setNaming}
        >
          <div
            id="game-court"
            role="group"
            aria-labelledby="game-court-naming-label"
            aria-describedby={
              courtError ? "game-court-error" : "game-court-note"
            }
            tabIndex={-1}
            className="grid grid-cols-2 gap-1.5 outline-none sm:grid-cols-4"
          >
            {courts.map((court) => {
              const selected = courtIds.includes(court.id);
              return (
                <ChoiceChip
                  key={court.id}
                  selected={selected}
                  aria-pressed={selected}
                  disabled={!selected && full}
                  className="px-2"
                  onClick={() => {
                    onToggleCourt(court.id);
                  }}
                >
                  <span className="truncate">{court.name}</span>
                </ChoiceChip>
              );
            })}
          </div>
          <p
            id="game-court-note"
            className="text-muted-foreground text-eyebrow"
          >
            {namedCourtsNote(named, card.courtCount, locale)}
          </p>
          <FieldError id="game-court-error">{courtError}</FieldError>
        </DisclosureRow>
      ) : null}
    </div>
  );
}
