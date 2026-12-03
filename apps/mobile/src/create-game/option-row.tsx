import { sizes } from "@repo/design-tokens";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { hairline } from "../primitives/hairline-width";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";

const ROW_MIN_HEIGHT = 54;
const ROW_PADDING_X = 14;

/**
 * An option that shows its current value and opens in place to the control
 * that changes it. Built like `SheetMenuRow`, with the open body under it.
 */
export function OptionRow({
  label,
  value,
  expanded,
  onToggle,
  children,
}: {
  label: string;
  value: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const palette = useTonePalette();
  const copy = useMessages().mobileCreateGame.review;
  const Chevron = expanded ? ChevronDown : ChevronRight;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.rowA11y(label, value)}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: ROW_MIN_HEIGHT,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: ROW_PADDING_X,
          backgroundColor:
            pressed || expanded ? palette.wash : palette.background,
        })}
      >
        <Text
          weight={expanded ? "semibold" : "regular"}
          numberOfLines={1}
          style={{ flex: 1, minWidth: 0 }}
        >
          {label}
        </Text>
        <Text
          size="meta"
          tone="muted"
          numberOfLines={1}
          style={{ flexShrink: 1, maxWidth: "55%" }}
        >
          {value}
        </Text>
        <Chevron
          size={sizes.iconRow}
          color={palette.muted}
          style={expanded ? undefined : mirrorInRtl}
        />
      </Pressable>
      {expanded ? (
        <View
          style={{
            gap: 12,
            padding: ROW_PADDING_X,
            borderTopWidth: hairline,
            borderTopColor: palette.rule,
          }}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}
