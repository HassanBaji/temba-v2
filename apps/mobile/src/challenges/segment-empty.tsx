import { radii, spacing } from "@repo/design-tokens";
import type { Sport } from "@repo/domain/sport";
import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { Hatch } from "../primitives/hatch";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";

const CREST = 40;

/**
 * Open and Mine with nothing in the active sport: a hatched card where its
 * Challenges will list, and the way to My team. A player with both sports is
 * told the other may have some.
 */
export function SegmentEmpty({
  segment,
  sport,
  canSwitch,
  onOpenTeam,
}: {
  segment: "open" | "mine";
  sport: Sport;
  canSwitch: boolean;
  onOpenTeam: () => void;
}) {
  const m = useMessages();
  const title =
    segment === "open"
      ? m.maidan.versus.emptyTitle
      : m.sportContext.hubs.noChallengesOfYours[sport];
  const copy =
    segment === "open"
      ? m.maidan.versus.emptyCopy[sport]
      : m.challenge.mine.emptyCopy;
  return (
    <View style={{ gap: spacing.compact }}>
      <Surface style={{ gap: spacing.compact }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
        >
          <View style={{ width: CREST, height: CREST }}>
            <Hatch radius={radii.md} />
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 12 }}>
              <Hatch />
            </View>
            <View style={{ height: 12, width: "60%" }}>
              <Hatch />
            </View>
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Text size="title" weight="semibold" accessibilityRole="header">
            {title}
          </Text>
          <Text tone="muted">{copy}</Text>
          <Text tone="muted">{m.challenge[segment].untilThen}</Text>
          {canSwitch ? (
            <Text size="meta" tone="muted">
              {m.sportContext.otherSportMayHave[sport]}
            </Text>
          ) : null}
        </View>
      </Surface>
      <Button
        label={m.maidan.sections.team.title[sport]}
        size="lg"
        variant="outline"
        onPress={onOpenTeam}
      />
    </View>
  );
}
