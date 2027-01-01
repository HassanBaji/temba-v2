"use client";

import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { cn } from "~/lib/utils";

import { useAdminParams } from "./use-admin-params";

const OPTIONS = [
  { value: "football", label: "Football" },
  { value: "padel", label: "Padel" },
  { value: undefined, label: "All" },
] as const;

export function SportFilter() {
  const { sport, update } = useAdminParams();
  return (
    <RovingRadioGroup
      aria-label="Sport"
      className="border-rule divide-rule flex divide-x overflow-hidden rounded-md border"
    >
      {OPTIONS.map(({ value, label }) => {
        const selected = sport === value;
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => update({ sport: value, page: undefined })}
            className={cn(
              "text-meta focus-visible:ring-ring/50 h-8 px-3.5 outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
              selected
                ? "bg-control text-on-control font-semibold"
                : "text-muted-foreground hover:text-ink",
            )}
          >
            {label}
          </button>
        );
      })}
    </RovingRadioGroup>
  );
}
