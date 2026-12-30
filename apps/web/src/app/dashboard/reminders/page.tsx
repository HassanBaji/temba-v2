"use client";

import { PencilLine } from "lucide-react";

import { EmptyState } from "~/components/common/empty-state";
import { ErrorState } from "~/components/common/error-state";
import { ListPageSkeleton } from "~/components/common/page-skeleton";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ScoreReminderRowItem } from "~/components/reminders/score-reminder-row";
import {
  RequestList,
  RequestsFootnote,
} from "~/components/requests/request-card";
import { useNow } from "~/hooks/use-now";
import { useScoreReminders } from "~/hooks/use-score-reminders";
import { scoreReminderRows } from "@repo/domain/score-reminders";

/** All reminders: every Match the viewer played that still has no score. */
export default function AllRemindersPage() {
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const reminders = useScoreReminders();
  const rows = scoreReminderRows(reminders.data ?? [], now, locale);

  function content() {
    if (reminders.isLoading) {
      return <ListPageSkeleton rows={3} />;
    }
    if (reminders.error && !reminders.data) {
      return (
        <ErrorState
          title={m.reminders.loadFailed}
          error={reminders.error}
          onRetry={() => void reminders.refetch()}
        />
      );
    }
    if (rows.length === 0) {
      return (
        <EmptyState
          icon={PencilLine}
          title={m.reminders.nothingWaiting}
          description={m.reminders.nothingWaitingNote}
        />
      );
    }
    return (
      <div className="flex flex-col gap-3">
        <RequestList>
          {rows.map((row) => (
            <ScoreReminderRowItem key={row.key} row={row} />
          ))}
        </RequestList>
        <RequestsFootnote>{m.reminders.footnote}</RequestsFootnote>
      </div>
    );
  }

  return (
    <DashboardShell
      title={m.reminders.title}
      action={
        rows.length > 0 ? (
          <p className="text-meta text-muted-foreground">
            {m.reminders.waiting(rows.length)}
          </p>
        ) : null
      }
    >
      {content()}
    </DashboardShell>
  );
}
