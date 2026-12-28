import { sizes } from "@repo/design-tokens";
import { notificationsRemindersView } from "@repo/domain/score-reminders";
import { Pressable, View } from "react-native";

import { useNow } from "../games/use-now";
import { SectionTitle } from "../home/section-title";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Text } from "../primitives/text";
import { REQUESTS_HEADING_GAP } from "../requests/request-sections";
import { ScoreReminderList } from "./score-reminder-row";
import { useScoreReminders } from "./use-score-reminders";

function SeeAllRow({
  label,
  countLabel,
  onPress,
}: {
  label: string;
  countLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: sizes.touchTarget + 4,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: 16,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <Text size="eyebrow" tone="muted" numberOfLines={1}>
        {countLabel}
      </Text>
    </Pressable>
  );
}

/** Notifications: the newest two Matches with no score, above everything else. */
export function NotificationsReminders({ onAll }: { onAll: () => void }) {
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const { data } = useScoreReminders();
  const view = notificationsRemindersView(data ?? [], now, locale);
  if (!view.visible) {
    return null;
  }
  return (
    <View style={{ gap: REQUESTS_HEADING_GAP }}>
      <SectionTitle title={m.reminders.title} meta={view.countLabel} />
      <ScoreReminderList
        rows={view.rows}
        footer={view.more ? <SeeAllRow {...view.more} onPress={onAll} /> : null}
      />
    </View>
  );
}
