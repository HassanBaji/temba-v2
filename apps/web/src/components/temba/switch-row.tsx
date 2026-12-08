"use client";

import type { LucideIcon } from "lucide-react";

import { Switch } from "~/components/ui/switch";

/** One setting in a bordered list: its icon, what it does, and the switch. */
export function SwitchRow({
  id,
  icon: Icon,
  title,
  description,
  checked,
  onChange,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="border-rule flex items-center gap-3 border-t px-4 py-3.5 first:border-t-0">
      <span
        aria-hidden="true"
        className="border-rule flex size-9 shrink-0 items-center justify-center rounded-md border"
      >
        <Icon className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span id={`${id}-title`} className="text-body block font-semibold">
          {title}
        </span>
        <span
          id={`${id}-description`}
          className="text-eyebrow text-muted-foreground block"
        >
          {description}
        </span>
      </span>
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-description`}
      />
    </div>
  );
}
