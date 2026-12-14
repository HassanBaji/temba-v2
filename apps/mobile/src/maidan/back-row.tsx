import { radii, sizes } from "@repo/design-tokens";
import { ArrowLeft } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { mirrorInRtl } from "../i18n/rtl";
import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";

const SQUARE = 40;
const HIT_SLOP = (sizes.touchTarget - SQUARE) / 2;
const GAP = 12;

/**
 * The way back at the top of a Maidan page (design 3a): the arrow in its
 * square, then the name of the page it leads to. The two are one button.
 */
export function BackRow({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={HIT_SLOP}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: GAP,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: SQUARE,
          height: SQUARE,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: colors.rule,
          backgroundColor: colors.paper,
        }}
      >
        <ArrowLeft
          size={sizes.iconAction}
          color={colors.ink}
          style={mirrorInRtl}
        />
      </View>
      <Text size="meta" tone="muted">
        {label}
      </Text>
    </Pressable>
  );
}
