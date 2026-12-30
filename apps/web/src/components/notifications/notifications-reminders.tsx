"use client";

import Link from "next/link";

import { SectionTitle } from "~/components/home/section-title";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ScoreReminderRowItem } from "~/components/reminders/score-reminder-row";
import { RequestList } from "~/components/requests/request-card";
import { useNow } from "~/hooks/use-now";
import { useScoreReminders } from "~/hooks/use-score-reminders";
import { REMINDERS_HREF } from "~/lib/dashboard-paths";
import { notificationsRemindersView } from "@repo/domain/score-reminders";

/** Notifications: the newest two Matches with no score, above everything else. */
export function NotificationsReminders() {
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const { data } = useScoreReminders();
  const view = notificationsRemindersView(data ?? [], now, locale);
  if (!view.visible) {
    return null;
  }
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle title={m.reminders.title} meta={view.countLabel} />
      <RequestList>
        {view.rows.map((row) => (
          <ScoreReminderRowItem key={row.key} row={row} />
        ))}
        {view.more ? (
          <Link
            href={REMINDERS_HREF}
            className="hover:bg-wash focus-visible:ring-ring/50 flex min-h-12 items-center justify-between gap-3 px-4 py-3 font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset"
          >
            {view.more.label}
            <span className="text-eyebrow text-muted-foreground font-normal">
              {view.more.countLabel}
            </span>
          </Link>
        ) : null}
      </RequestList>
    </section>
  );
}
