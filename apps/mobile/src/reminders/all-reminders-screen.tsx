import { scoreReminderRows } from "@repo/domain/score-reminders";
import { useCallback, useState } from "react";
import { View } from "react-native";

import { useNow } from "../games/use-now";
import { Notice } from "../groups/notice";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Screen } from "../primitives/screen";
import { ScreenHeader } from "../primitives/screen-header";
import { Skeleton } from "../primitives/skeleton";
import { Text } from "../primitives/text";
import {
  REQUESTS_HEADING_GAP,
  RequestsFootnote,
} from "../requests/request-sections";
import { ScoreReminderList } from "./score-reminder-row";
import { useScoreReminders } from "./use-score-reminders";

/** All reminders: every Match the viewer played that still has no score. */
export function AllRemindersScreen() {
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const { data, isLoading, error, refetch } = useScoreReminders();
  const [refreshing, setRefreshing] = useState(false);
  const rows = scoreReminderRows(data ?? [], now, locale);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return (
    <Screen refreshing={refreshing} onRefresh={() => void onRefresh()}>
      <ScreenHeader
        nav="back"
        fallback="/notifications"
        title={m.reminders.title}
        titleEnd={
          rows.length > 0 ? (
            <Text size="meta" tone="muted">
              {m.reminders.waiting(rows.length)}
            </Text>
          ) : null
        }
      />
      {isLoading ? (
        <View style={{ gap: 12 }}>
          {[0, 1].map((key) => (
            <Skeleton key={key} height={140} radius={14} />
          ))}
        </View>
      ) : null}
      {error && !data ? (
        <Notice
          alert
          title={m.reminders.loadFailed}
          description={error.message}
          onRetry={() => void refetch()}
        />
      ) : null}
      {data && rows.length === 0 ? (
        <Notice
          title={m.reminders.nothingWaiting}
          description={m.reminders.nothingWaitingNote}
        />
      ) : null}
      {rows.length > 0 ? (
        <View style={{ gap: REQUESTS_HEADING_GAP }}>
          <ScoreReminderList rows={rows} />
          <RequestsFootnote>{m.reminders.footnote}</RequestsFootnote>
        </View>
      ) : null}
    </Screen>
  );
}
