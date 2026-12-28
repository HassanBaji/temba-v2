import { useMessages } from "~/components/locale-provider";
import { SportGlyph } from "~/components/temba/sport-glyph";
import type { Sport } from "@repo/domain/sport";

/** The hairline square at the start of a Notification that no person is behind. */
export function NotificationIconTile({
  icon: Icon,
}: {
  icon: React.ElementType;
}) {
  return (
    <span className="border-rule text-ink flex size-10 items-center justify-center rounded-md border">
      <Icon aria-hidden="true" className="size-[17px]" />
    </span>
  );
}

/** The row's sport, on the bottom end corner of its leading tile (ADR-0124). */
export function NotificationSportMark({ sport }: { sport: Sport }) {
  const m = useMessages();
  return (
    <span className="bg-background border-rule text-ink rounded-xs absolute -bottom-1.5 -end-1.5 flex size-5 items-center justify-center border">
      <SportGlyph sport={sport} className="size-3" />
      <span className="sr-only">
        {m.sportContext.notificationSport(m.common[sport])}
      </span>
    </span>
  );
}

/** A row's age over the dot that says it still wants the viewer. */
export function NotificationAge({
  age,
  dotLabel,
}: {
  age: string;
  /** What the dot says to a screen reader; no dot without it. */
  dotLabel: string | null;
}) {
  return (
    <span className="flex shrink-0 flex-col items-end gap-[7px] pt-px">
      <span className="text-eyebrow text-muted-foreground">{age}</span>
      {dotLabel ? (
        <span className="flex">
          <span aria-hidden="true" className="bg-ink size-[7px] rounded-full" />
          <span className="sr-only">{dotLabel}</span>
        </span>
      ) : null}
    </span>
  );
}
