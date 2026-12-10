import {
  maidanSectionColours,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";

import { cn } from "~/lib/utils";

/**
 * The small square that stands for a Maidan section beside one of its actions:
 * the only place its colour appears outside its picture (ADR-0126).
 */
export function SectionSquare({
  section,
  className,
}: {
  section: MaidanSectionKey;
  className?: string;
}) {
  return (
    <span
      data-slot="section-square"
      aria-hidden="true"
      className={cn("block size-2.5 shrink-0 rounded-[3px]", className)}
      style={{ backgroundColor: maidanSectionColours[section].disc }}
    />
  );
}
