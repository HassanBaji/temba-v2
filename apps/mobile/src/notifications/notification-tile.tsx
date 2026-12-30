import { radii } from "@repo/design-tokens";
import type { Sport } from "@repo/domain/sport";
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { SportGlyph } from "../lib/sport-glyph";
import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";

const TILE = 40;
const TILE_ICON = 17;
const SPORT_MARK = 20;
const SPORT_MARK_GLYPH = 12;
const SPORT_MARK_OVERHANG = 6;
const DOT = 7;

/** The hairline square at the start of a Notification that no person is behind. */
export function NotificationIconTile({ icon: Icon }: { icon: LucideIcon }) {
  const colors = useColors();
  return (
    <View
      style={{
        width: TILE,
        height: TILE,
        borderRadius: radii.md,
        borderWidth: hairline,
        borderColor: colors.rule,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon size={TILE_ICON} color={colors.ink} />
    </View>
  );
}

/** The row's sport, on the bottom end corner of its leading tile (ADR-0124). */
export function NotificationSportMark({ sport }: { sport: Sport }) {
  const colors = useColors();
  return (
    <View
      style={{
        position: "absolute",
        bottom: -SPORT_MARK_OVERHANG,
        end: -SPORT_MARK_OVERHANG,
        width: SPORT_MARK,
        height: SPORT_MARK,
        borderRadius: radii.slot,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: colors.paper,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <SportGlyph sport={sport} color={colors.ink} size={SPORT_MARK_GLYPH} />
    </View>
  );
}

/** A row's age over the dot that says it still wants the viewer. */
export function NotificationAge({ age, dot }: { age: string; dot: boolean }) {
  const colors = useColors();
  return (
    <View style={{ alignItems: "flex-end", gap: 7, paddingTop: 1 }}>
      <Text size="eyebrow" tone="muted" numberOfLines={1}>
        {age}
      </Text>
      {dot ? (
        <View
          style={{
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: colors.ink,
          }}
        />
      ) : null}
    </View>
  );
}
