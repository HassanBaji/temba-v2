import { radii, sizes } from "@repo/design-tokens";
import { Lock } from "lucide-react-native";
import type { ComponentType } from "react";
import { View, type ColorValue } from "react-native";

import { hairline } from "../primitives/hairline-width";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";

/** A choice the flow was started with and cannot change: its icon, its name and a lock. */
export function LockedRow({
  icon: Icon,
  title,
  meta,
  accessibilityLabel,
}: {
  icon: ComponentType<{ size: number; color: ColorValue }>;
  title: string;
  meta: string | null;
  accessibilityLabel: string;
}) {
  const palette = useTonePalette();
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: true, disabled: true }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 16,
        paddingHorizontal: 18,
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: palette.rule,
      }}
    >
      <View
        style={{
          width: sizes.touchTarget,
          height: sizes.touchTarget,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radii.sm,
          borderWidth: hairline,
          borderColor: palette.rule,
        }}
      >
        <Icon size={sizes.iconAction} color={palette.foreground} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold" numberOfLines={1}>
          {title}
        </Text>
        {meta ? (
          <Text size="meta" tone="muted">
            {meta}
          </Text>
        ) : null}
      </View>
      <Lock size={sizes.iconRow} color={palette.muted} />
    </View>
  );
}
