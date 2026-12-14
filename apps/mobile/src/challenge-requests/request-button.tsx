import { radii, sizes } from "@repo/design-tokens";
import { ActivityIndicator, Pressable } from "react-native";

import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";

const GEOMETRY = {
  page: { height: 46, radius: radii.lg, paddingHorizontal: 16, text: "body" },
  card: { height: 38, radius: radii.md, paddingHorizontal: 14, text: "meta" },
} as const;

export type RequestButtonProps = {
  label: string;
  size: keyof typeof GEOMETRY;
  variant?: "solid" | "outline";
  pending?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
};

/**
 * A button at the sizes the Maidan design draws (3b, 3c), which sit between
 * the `Button` primitive's: 46 high on the page, 38 inside a card.
 */
export function RequestButton({
  label,
  size,
  variant = "solid",
  pending = false,
  disabled = false,
  accessibilityLabel,
  onPress,
}: RequestButtonProps) {
  const colors = useColors();
  const geometry = GEOMETRY[size];
  const solid = variant === "solid";
  const foreground = solid ? colors.onControl : colors.ink;
  const inactive = disabled || pending;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: pending }}
      disabled={inactive}
      hitSlop={Math.max(
        0,
        Math.ceil((sizes.touchTarget - geometry.height) / 2),
      )}
      onPress={onPress}
      style={({ pressed }) => ({
        height: geometry.height,
        paddingHorizontal: geometry.paddingHorizontal,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: geometry.radius,
        borderWidth: hairline,
        borderColor: solid ? colors.controlEdge : colors.rule,
        backgroundColor: solid ? colors.control : colors.paper,
        opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      {pending ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <Text
          size={geometry.text}
          weight="semibold"
          numberOfLines={1}
          style={{ color: foreground }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
