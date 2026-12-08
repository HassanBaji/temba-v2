import { Lock, type LucideIcon } from "lucide-react";

/** A choice the flow was started with and cannot change: its icon, its name and a lock. */
export function LockedRow({
  id,
  icon: Icon,
  title,
  meta,
  label,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  meta: string | null;
  /** What a screen reader says for the whole row, since the lock has no text. */
  label: string;
}) {
  return (
    <div
      id={id}
      tabIndex={-1}
      role="group"
      aria-label={label}
      data-slot="locked-row"
      className="border-rule rounded-card flex items-center gap-3 border px-[18px] py-4 outline-none"
    >
      <span
        aria-hidden="true"
        className="border-rule inline-flex size-11 shrink-0 items-center justify-center rounded-lg border"
      >
        <Icon className="size-[18px]" />
      </span>
      <span aria-hidden="true" className="min-w-0 flex-1">
        <span className="text-lead block truncate font-semibold">{title}</span>
        {meta ? (
          <span className="text-muted-foreground text-meta mt-0.5 block">
            {meta}
          </span>
        ) : null}
      </span>
      <Lock
        aria-hidden="true"
        className="text-muted-foreground size-4 shrink-0"
      />
    </div>
  );
}
