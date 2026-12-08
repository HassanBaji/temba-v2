"use client";

import { useMessages } from "~/components/locale-provider";
import { cn } from "~/lib/utils";

import { useSportContext } from "./sport-context-provider";

/** Under a sport-named empty state: the other sport may still have some. */
export function OtherSportMayHave({ className }: { className?: string }) {
  const m = useMessages();
  const { sport, canSwitch } = useSportContext();
  if (!canSwitch) {
    return null;
  }
  return (
    <p className={cn("text-meta text-muted-foreground", className)}>
      {m.sportContext.otherSportMayHave[sport]}
    </p>
  );
}
