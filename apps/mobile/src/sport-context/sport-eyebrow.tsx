import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { SportGlyph } from "../lib/sport-glyph";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { useSportContext } from "./sport-context-provider";

const GLYPH = 13;

/** The active sport above the title of Games, Groups and Challenges. */
export function SportEyebrow() {
  const m = useMessages();
  const colors = useColors();
  const { sport } = useSportContext();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <SportGlyph sport={sport} color={colors.muted} size={GLYPH} />
      <Text size="eyebrow" tone="muted">
        {m.common[sport]}
      </Text>
    </View>
  );
}
