import { ChevronDown, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "~/lib/utils";

/**
 * A row that shows a setting's current value and opens in place to change
 * it. Rows stack inside one bordered card.
 */
export function DisclosureRow({
  id,
  label,
  value,
  open,
  onOpenChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <div className="border-rule border-t first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? `${id}-panel` : undefined}
        onClick={() => {
          onOpenChange(!open);
        }}
        className={cn(
          "text-body hover:bg-wash flex min-h-11 w-full items-center justify-between gap-3 px-[18px] py-3.5 text-start",
          "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
          open && "bg-wash",
        )}
      >
        <span id={`${id}-label`} className="font-medium">
          {label}
        </span>
        <span className="text-muted-foreground flex min-w-0 items-center gap-2">
          <span className="text-meta min-w-0 text-end">{value}</span>
          <Chevron
            aria-hidden="true"
            className={cn("size-4 shrink-0", !open && "rtl:-scale-x-100")}
          />
        </span>
      </button>
      {open ? (
        <div
          id={`${id}-panel`}
          role="group"
          aria-labelledby={`${id}-label`}
          className="flex flex-col gap-3 px-[18px] pb-4 pt-3"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
