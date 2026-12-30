import { sizes } from "@repo/design-tokens";
import type { ComponentType } from "react";
import { View, type ColorValue } from "react-native";

import { useColors } from "../theme/theme-provider";
import { tabMark } from "./tab-mark-geometry";

export type TabIcon = ComponentType<{
  size: number;
  color: ColorValue;
  strokeWidth?: number;
}>;

/**
 * The marked tab's icon (ADR-0126): the same block whichever tab is active.
 * It stands on the bottom edge of the tab item's icon slot and overflows it
 * upwards, over the bar's top edge. It takes no touches, so only the tab item
 * itself is pressable and the part over the screen lets touches through.
 */
export function TabMark({ icon: Icon }: { icon: TabIcon }) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
      style={{
        position: "absolute",
        bottom: 0,
        alignSelf: "center",
        alignItems: "center",
        justifyContent: "center",
        width: tabMark.outer,
        height: tabMark.outer,
        borderRadius: tabMark.outerRadius,
        backgroundColor: colors.paper,
      }}
    >
      <View
        style={{
          alignItems: "center",
          justifyContent: "center",
          width: tabMark.block,
          height: tabMark.block,
          borderRadius: tabMark.blockRadius,
          backgroundColor: colors.ink,
        }}
      >
        <Icon size={sizes.iconTab} color={colors.paper} strokeWidth={2} />
      </View>
    </View>
  );
}
