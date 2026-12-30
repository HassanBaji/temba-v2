"use client";

import * as React from "react";

import { EntityMonogram } from "~/components/common/entity-monogram";
import { PageTitle } from "~/components/layout/page-title";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { BackButton } from "~/components/ui/nav-icon-button";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { MAIDAN_REQUESTS_HREF } from "~/lib/maidan-paths";
import { cn } from "~/lib/utils";

/** Back arrow and the step's title, on one line. */
export function RequestFormHeader({
  title,
  backHref,
  onBack,
}: {
  title: string;
  backHref?: string;
  onBack?: () => void;
}) {
  return (
    <header className="mt-6 flex items-center gap-1 lg:mt-2">
      {onBack ? (
        <BackButton onClick={onBack} />
      ) : (
        <BackButton href={backHref ?? MAIDAN_REQUESTS_HREF} />
      )}
      <PageTitle className="text-ink">{title}</PageTitle>
    </header>
  );
}

/** A form section: expanded heading, a muted note at its end, then the controls. */
export function RequestFormSection({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const headingId = React.useId();
  return (
    <section aria-labelledby={headingId}>
      <div className="flex items-baseline justify-between gap-3">
        <h2
          id={headingId}
          className="font-expanded text-title text-ink leading-tight"
        >
          {title}
        </h2>
        {hint ? (
          <p className="text-eyebrow text-muted-foreground min-w-0 truncate">
            {hint}
          </p>
        ) : null}
      </div>
      <div className="mt-3">{children}</div>
      {error ? (
        <p role="alert" className="text-destructive text-meta mt-2">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/**
 * The 44px boxes every choice here uses: 13px semibold, ink when picked. A
 * `detail` sits under the label and lets the box grow.
 */
export function RequestFormChip({
  selected,
  label,
  detail,
  multiple = false,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  selected: boolean;
  label: string;
  detail?: string | null;
  multiple?: boolean;
}) {
  return (
    <ChoiceChip
      role={multiple ? undefined : "radio"}
      aria-pressed={multiple ? selected : undefined}
      selected={selected}
      className={cn(
        "text-meta h-11 w-full min-w-0 px-2 font-semibold",
        detail && "h-auto flex-col gap-0.5 py-2",
        className,
      )}
      {...props}
    >
      <span className="max-w-full truncate">{label}</span>
      {detail ? (
        <span
          className={cn(
            "max-w-full truncate text-[11px] font-normal leading-tight",
            selected ? "text-on-control-muted" : "text-muted-foreground",
          )}
        >
          {detail}
        </span>
      ) : null}
    </ChoiceChip>
  );
}

const COLUMNS = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  6: "grid-cols-6",
} as const;

/** A grid of boxes: one tab stop and arrow keys when one is picked, a plain group when several are. */
export function RequestFormGrid({
  label,
  columns,
  multiple = false,
  children,
}: {
  label: string;
  columns: keyof typeof COLUMNS;
  multiple?: boolean;
  children: React.ReactNode;
}) {
  const className = cn("grid gap-1.5", COLUMNS[columns]);
  if (multiple) {
    return (
      <div role="group" aria-label={label} className={className}>
        {children}
      </div>
    );
  }
  return (
    <RovingRadioGroup aria-label={label} className={className}>
      {children}
    </RovingRadioGroup>
  );
}

/**
 * A Team to ask as: initials tile, name, sport and Roster; ink when picked.
 * `line` says how many requests it has open; a Team that may not ask is
 * disabled and its line stays readable.
 */
export function RequestFormTeamCard({
  title,
  detail,
  line,
  accessibilityLabel,
  selected,
  disabled = false,
  onSelect,
}: {
  title: string;
  detail: string;
  line?: string | null;
  accessibilityLabel: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const solid = selected && !disabled;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={accessibilityLabel}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "focus-visible:ring-ring/50 flex min-h-16 flex-col justify-center gap-1.5 rounded-lg border px-3.5 py-3 text-start outline-none transition-colors focus-visible:ring-[3px] disabled:cursor-not-allowed",
        solid
          ? "surface-control border-ink bg-control text-on-control"
          : "border-rule bg-paper text-ink",
        !solid && !disabled && "hover:bg-wash",
      )}
    >
      <span
        className={cn(
          "flex min-w-0 items-center gap-2.5",
          disabled && "opacity-50",
        )}
      >
        <EntityMonogram
          name={title}
          size="md"
          tone={solid ? "inverse" : "control"}
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-body truncate font-semibold">{title}</span>
          <span
            className={cn(
              "text-eyebrow",
              solid ? "text-on-control-muted" : "text-muted-foreground",
            )}
          >
            {detail}
          </span>
        </span>
      </span>
      {line ? (
        <span
          className={cn(
            "text-eyebrow",
            solid ? "text-on-control-muted" : "text-muted-foreground",
          )}
        >
          {line}
        </span>
      ) : null}
    </button>
  );
}

/** Pinned above the tab bar: the step's primary action and its way out. */
export function RequestFormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-rule bg-background sticky bottom-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom,0px))] z-10 -mx-4 mt-[26px] flex gap-2.5 border-t px-4 pb-[calc(var(--bottom-nav-mark-rise)+0.5rem)] pt-3.5 min-[430px]:-mx-5 min-[430px]:px-5 md:mx-0 md:px-0 lg:bottom-0 lg:pb-3.5">
      {children}
    </div>
  );
}
