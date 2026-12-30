import type { MaidanTarget } from "@repo/domain/maidan";
import Link from "next/link";

import { Button } from "~/components/ui/button";
import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";

export type TargetButton = {
  key: string;
  label: string;
  target: MaidanTarget;
  solid: boolean;
};

/**
 * The one or two buttons under a section page's lead (design 3a, 3b): solid
 * for the first thing to do, outline for the other. `even` gives each half the
 * row; otherwise the first takes what the second leaves. A lone button takes
 * the row, and a label too long for its share sends the next button to a row
 * of its own.
 */
export function TargetButtons({
  buttons,
  even = false,
}: {
  buttons: readonly TargetButton[];
  even?: boolean;
}) {
  return (
    <div data-slot="maidan-buttons" className="flex flex-wrap gap-2">
      {buttons.map((button, index) => (
        <Button
          key={button.key}
          asChild
          variant={button.solid ? "default" : "outline"}
          className={cn(
            "h-11.5 min-h-11.5 text-meta rounded-lg font-semibold",
            !button.solid && "border-rule shadow-none",
            even || index === 0 ? "min-w-fit flex-1" : "flex-none",
          )}
        >
          <Link href={maidanTargetHref(button.target)}>{button.label}</Link>
        </Button>
      ))}
    </div>
  );
}
