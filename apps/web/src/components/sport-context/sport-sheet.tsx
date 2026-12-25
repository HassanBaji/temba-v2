"use client";

import { Check } from "lucide-react";

import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { useLocale, useMessages } from "~/components/locale-provider";
import { SportGlyph } from "~/components/temba/sport-glyph";
import { CloseButton } from "~/components/ui/nav-icon-button";
import type { Sport } from "@repo/domain/sport";
import { sportSheetRows, type SportSheetRow } from "@repo/domain/sport-context";
import { api } from "~/trpc/react";

import { useSportContext } from "./sport-context-provider";

/**
 * The sheet's body: a row per sport, then the line that says what stays
 * shared. Each radio is its own tab stop: picking one closes the sheet, so
 * the arrow keys must not pick.
 */
export function SportSheetBody({
  rows,
  onSelect,
}: {
  rows: readonly SportSheetRow[];
  onSelect: (sport: Sport) => void;
}) {
  const m = useMessages();
  return (
    <>
      <div
        role="radiogroup"
        aria-label={m.sportContext.sheet.title}
        className="border-rule divide-rule rounded-card divide-y overflow-hidden border"
      >
        {rows.map((row) => (
          <button
            key={row.sport}
            type="button"
            role="radio"
            aria-checked={row.active}
            aria-label={row.spoken}
            onClick={() => onSelect(row.sport)}
            className="hover:bg-wash focus-visible:ring-ring/50 flex min-h-[76px] w-full items-center gap-3 p-4 text-start outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset"
          >
            <span className="border-rule flex size-11 shrink-0 items-center justify-center rounded-md border">
              <SportGlyph sport={row.sport} className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="text-lead block truncate font-semibold">
                {row.name}
              </span>
              <span className="text-meta text-muted-foreground block truncate">
                {row.groups}
              </span>
            </span>
            {row.headline ? (
              <span className="flex shrink-0 flex-col items-end gap-1">
                <bdi
                  dir="ltr"
                  className="font-expanded text-h2 tabular-nums leading-none"
                >
                  {row.headline.value}
                </bdi>
                <span className="text-eyebrow text-muted-foreground">
                  {row.headline.caption}
                </span>
              </span>
            ) : null}
            <span className="flex w-[18px] shrink-0 justify-center">
              {row.active ? (
                <Check aria-hidden="true" className="size-[18px]" />
              ) : null}
            </span>
          </button>
        ))}
      </div>
      <p className="text-meta text-muted-foreground">
        {m.sportContext.sheet.footer}
      </p>
    </>
  );
}

/** The sheet around its rows: a bottom sheet on a small screen, a dialog on a wide one. */
export function SportSheetDialog({
  open,
  onClose,
  rows,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  rows: readonly SportSheetRow[];
  onSelect: (sport: Sport) => void;
}) {
  const m = useMessages();
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
    >
      <ResponsiveDialogContent
        className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[460px]"
        showCloseButton={false}
      >
        <div className="flex items-start justify-between gap-4 px-[22px] pt-[22px]">
          <ResponsiveDialogHeader className="min-w-0 p-0 text-start group-data-[vaul-drawer-direction=bottom]/drawer-content:text-start">
            <ResponsiveDialogTitle className="font-expanded text-h1 leading-none tracking-[-0.03em]">
              {m.sportContext.sheet.title}
            </ResponsiveDialogTitle>
            <ResponsiveDialogDescription className="text-meta leading-relaxed">
              {m.sportContext.sheet.lead}
            </ResponsiveDialogDescription>
          </ResponsiveDialogHeader>
          <CloseButton variant="boxed" onClick={onClose} />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-[22px] py-5 *:shrink-0">
          <SportSheetBody rows={rows} onSelect={onSelect} />
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

/**
 * "Your sports": where the player switches the Sport context by hand, from the
 * header of every main screen but the Profile, which has its own segment
 * (ADR-0127). Picking a row says nothing: the toast is for automatic switches.
 */
export function SportSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const locale = useLocale();
  const { sport, sports, groupSports, select } = useSportContext();
  const playsFootball = sports.includes("football");

  const football = api.ratings.me.useQuery(
    { sport: "football" },
    { enabled: playsFootball },
  );
  const padel = api.ratings.me.useQuery(
    { sport: "padel" },
    { enabled: sports.includes("padel") },
  );
  const groupTiers = api.ratings.myGroupTiers.useQuery(undefined, {
    enabled: playsFootball,
  });

  const rows = sportSheetRows(
    {
      sports,
      active: sport,
      groupSports,
      levels: { football: football.data, padel: padel.data },
      groupTiers: groupTiers.data,
    },
    locale,
  );

  return (
    <SportSheetDialog
      open={open}
      onClose={onClose}
      rows={rows}
      onSelect={(next) => {
        select(next);
        onClose();
      }}
    />
  );
}
