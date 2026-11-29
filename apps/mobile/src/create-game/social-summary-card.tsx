import { radii } from "@repo/design-tokens";
import type { CreateSocialSummary } from "@repo/domain/create-social-summary";
import { View } from "react-native";

import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";

/**
 * What the format and size give, and, with a Game length, whether it fits
 * before the finish. Running past the finish reads heavier and blocks nothing.
 */
export function SocialSummaryCard({
  summary,
}: {
  summary: CreateSocialSummary;
}) {
  const palette = useTonePalette();
  return (
    <View
      accessible
      accessibilityLiveRegion="polite"
      style={{
        gap: 10,
        padding: 16,
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: palette.foreground,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text size="lead" width="expanded">
          {summary.title}
        </Text>
        <Text size="meta" tone="muted">
          {summary.line}
        </Text>
      </View>
      {summary.estimate ? (
        <>
          <Hairline />
          <Text size="meta" weight={summary.runsPast ? "semibold" : "regular"}>
            {summary.estimate}
          </Text>
        </>
      ) : null}
    </View>
  );
}
