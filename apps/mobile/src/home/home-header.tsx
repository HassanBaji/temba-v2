import { radii, sizes } from "@repo/design-tokens";
import type { Sport } from "@repo/domain/sport";
import { Bell, ChevronsUpDown } from "lucide-react-native";
import { Pressable, View, type ViewStyle } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { SportCoin } from "../sport-context/sport-coin";

const BADGE = 8;
const SWITCH_SQUARE = 26;
const SWITCH_ICON = 14;

const SPORT_BLOCK: ViewStyle = {
  flex: 1,
  minWidth: 0,
  minHeight: sizes.touchTarget,
  flexDirection: "row",
  alignItems: "center",
  gap: 12,
};

function SportTitle({
  sport,
  dateLine,
  canSwitch,
}: {
  sport: Sport;
  dateLine: string;
  canSwitch: boolean;
}) {
  const m = useMessages();
  const palette = useTonePalette();
  return (
    <>
      <SportCoin sport={sport} size="header" />
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <Text size="eyebrow" tone="muted" numberOfLines={1}>
          {dateLine}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            size="h2"
            width="expanded"
            weight="bold"
            numberOfLines={1}
            accessibilityRole={canSwitch ? undefined : "header"}
            style={{ flexShrink: 1 }}
          >
            {m.common[sport]}
          </Text>
          {canSwitch ? (
            <View
              style={{
                width: SWITCH_SQUARE,
                height: SWITCH_SQUARE,
                borderRadius: radii.sm,
                borderWidth: hairline,
                borderColor: palette.rule,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ChevronsUpDown size={SWITCH_ICON} color={palette.muted} />
            </View>
          ) : null}
        </View>
      </View>
    </>
  );
}

/**
 * Home's header says which sport the App is in (ADR-0124). With two sports
 * the whole sport block opens the "Your sports" sheet; with one it is a plain
 * title and nothing to tap.
 */
export function HomeHeader({
  sport,
  dateLine,
  canSwitch,
  pendingInviteCount,
  unreadNotificationCount,
  reminderCount,
  onSwitchSport,
  onNotifications,
}: {
  sport: Sport;
  dateLine: string;
  canSwitch: boolean;
  pendingInviteCount: number;
  unreadNotificationCount: number;
  reminderCount: number;
  onSwitchSport: () => void;
  onNotifications: () => void;
}) {
  const m = useMessages();
  const palette = useTonePalette();
  const showBadge =
    pendingInviteCount > 0 || unreadNotificationCount > 0 || reminderCount > 0;
  const label = showBadge
    ? m.mobileHome.header.notificationsUnread
    : m.common.notifications;
  const title = (
    <SportTitle sport={sport} dateLine={dateLine} canSwitch={canSwitch} />
  );

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      {canSwitch ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={m.sportContext.header.switchSport(
            m.common[sport],
          )}
          onPress={onSwitchSport}
          style={({ pressed }) => [SPORT_BLOCK, { opacity: pressed ? 0.7 : 1 }]}
        >
          {title}
        </Pressable>
      ) : (
        <View style={SPORT_BLOCK}>{title}</View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onNotifications}
        style={({ pressed }) => ({
          width: sizes.touchTarget,
          height: sizes.touchTarget,
          borderRadius: radii.lg,
          borderWidth: hairline,
          borderColor: palette.rule,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Bell size={sizes.iconAction} color={palette.foreground} />
        {showBadge ? (
          <View
            style={{
              position: "absolute",
              top: 10,
              end: 10,
              width: BADGE,
              height: BADGE,
              borderRadius: BADGE / 2,
              borderWidth: 1.5,
              borderColor: palette.background,
              backgroundColor: palette.foreground,
            }}
          />
        ) : null}
      </Pressable>
    </View>
  );
}
