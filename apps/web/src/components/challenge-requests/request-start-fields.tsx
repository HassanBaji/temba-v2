"use client";

import * as React from "react";

import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";

import { visibleDayOptions } from "./request-form-model";
import { RequestFormChip, RequestFormGrid } from "./request-form-parts";

export const nativeSelectClassName =
  "border-input bg-background text-body focus-visible:ring-ring/50 h-11 w-full rounded-md border px-3 outline-none focus-visible:ring-[3px] aria-invalid:border-destructive";

type DayOption = {
  value: string;
  label: string;
  accessibilityLabel: string;
  selected: boolean;
};

type TimeOption = {
  value: number;
  label: string;
  disabled: boolean;
  selected: boolean;
};

/** The day of a start, as product-day chips: the first rows, the rest behind "More days". */
export function RequestDayChips({
  label,
  days,
  onPick,
}: {
  label: string;
  days: readonly DayOption[];
  onPick: (day: string) => void;
}) {
  const m = useMessages();
  const [expanded, setExpanded] = React.useState(false);
  const { shown, more } = visibleDayOptions(days, expanded);
  return (
    <>
      <RequestFormGrid label={label} columns={4}>
        {shown.map((day) => (
          <RequestFormChip
            key={day.value}
            label={day.label}
            aria-label={day.accessibilityLabel}
            selected={day.selected}
            onClick={() => onPick(day.value)}
          />
        ))}
      </RequestFormGrid>
      {more ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ms-3 mt-2"
          onClick={() => setExpanded(true)}
        >
          {m.webChallengeRequest.form.moreDays}
        </Button>
      ) : null}
    </>
  );
}

/**
 * The start on the half hour. Each option is minutes after midnight in the
 * product timezone, never the browser's; the ones that cannot be booked on
 * the picked day are disabled.
 */
export function RequestTimeSelect({
  times,
  placeholder,
  onPick,
  ...props
}: Omit<
  React.ComponentProps<"select">,
  "value" | "onChange" | "children" | "className"
> & {
  times: readonly TimeOption[];
  placeholder: string;
  onPick: (minutes: number) => void;
}) {
  const picked = times.find((time) => time.selected);
  return (
    <select
      className={nativeSelectClassName}
      value={picked ? String(picked.value) : ""}
      onChange={(event) => {
        if (event.target.value !== "") {
          onPick(Number(event.target.value));
        }
      }}
      {...props}
    >
      {picked ? null : (
        <option value="" disabled>
          {placeholder}
        </option>
      )}
      {times.map((time) => (
        <option key={time.value} value={time.value} disabled={time.disabled}>
          {time.label}
        </option>
      ))}
    </select>
  );
}
