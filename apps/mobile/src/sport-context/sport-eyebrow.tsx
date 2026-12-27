import { sizes, typeScale } from "@repo/design-tokens";
import { ChevronsUpDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View, type ViewStyle } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { SportGlyph } from "../lib/sport-glyph";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { useSportContext } from "./sport-context-provider";
import { SportSheet } from "./sport-sheet";

const GLYPH = 13;
const SWITCH_ICON = 12;
const HIT_SLOP = Math.ceil(
  (sizes.touchTarget - typeScale.eyebrow.lineHeight) / 2,
);

const LINE: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  alignSelf: "flex-start",
  gap: 6,
};

/**
 * The active sport above the title of Games, Groups, Maidan, Versus and Rush.
 * With two sports it opens the "Your sports" sheet (ADR-0127).
 */
export function SportEyebrow() {
  const m = useMessages();
  const colors = useColors();
  const { sport, canSwitch } = useSportContext();
  const [sheetOpen, setSheetOpen] = useState(false);
  const name = (
    <>
      <SportGlyph sport={sport} color={colors.muted} size={GLYPH} />
      <Text size="eyebrow" tone="muted">
        {m.common[sport]}
      </Text>
    </>
  );
  if (!canSwitch) {
    return <View style={LINE}>{name}</View>;
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={m.sportContext.header.switchSport(m.common[sport])}
        hitSlop={HIT_SLOP}
        onPress={() => setSheetOpen(true)}
        style={({ pressed }) => [LINE, { opacity: pressed ? 0.6 : 1 }]}
      >
        {name}
        <ChevronsUpDown size={SWITCH_ICON} color={colors.muted} />
      </Pressable>
      <SportSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </>
  );
}
