import type { ChallengeRequestStepView } from "@repo/domain/challenge-request-card";
import { View } from "react-native";

import { Hatch } from "../primitives/hatch";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { requestStepSegments } from "./requests-model";

const SEGMENT_GAP = 3;
const SEGMENT_HEIGHT = 5;
const SEGMENT_RADIUS = 2;
const LABELS_TOP = 5;

/**
 * Requested, Booking, Posted (design 3c): a solid segment for a step that is
 * reached, a hatched one for a step still ahead, and each step's name under
 * its segment.
 */
export function RequestStepper({
  steps,
}: {
  steps: readonly ChallengeRequestStepView[];
}) {
  const colors = useColors();
  const segments = requestStepSegments(steps);
  return (
    <View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: "row", gap: SEGMENT_GAP }}
      >
        {segments.map((segment) => (
          <View
            key={segment.key}
            style={{
              flex: 1,
              height: SEGMENT_HEIGHT,
              borderRadius: SEGMENT_RADIUS,
              backgroundColor:
                segment.fill === "solid" ? colors.ink : undefined,
            }}
          >
            {segment.fill === "hatch" ? (
              <Hatch radius={SEGMENT_RADIUS} />
            ) : null}
          </View>
        ))}
      </View>
      <View
        style={{
          flexDirection: "row",
          gap: SEGMENT_GAP,
          marginTop: LABELS_TOP,
        }}
      >
        {segments.map((segment) => (
          <Text
            key={segment.key}
            size="eyebrow"
            weight={segment.weight}
            tone={segment.muted ? "muted" : "default"}
            numberOfLines={1}
            accessibilityLabel={segment.accessibilityLabel}
            style={{ flex: 1 }}
          >
            {segment.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
