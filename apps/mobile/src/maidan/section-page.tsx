import { radii } from "@repo/design-tokens";
import type { MaidanSection } from "@repo/domain/maidan";
import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Screen } from "../primitives/screen";
import { Text } from "../primitives/text";
import { useSportContext } from "../sport-context/sport-context-provider";
import { useColors } from "../theme/theme-provider";
import { BackRow } from "./back-row";
import { MaidanPicture } from "./maidan-picture";

const PICTURE_HEIGHT = 112;
const PICTURE_TOP = 14;
const TITLE_TOP = 16;
const LEAD_TOP = 5;
const BODY_TOP = 20;
const BODY_GAP = 24;
const HEAD_BOTTOM = 10;
const HEAD_GAP = 12;

export type SectionPageProps = {
  section: MaidanSection;
  title: string;
  lead?: string | null;
  /** What the section's picture shows, for a screen reader. */
  pictureLabel: string;
  onBack: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: React.ReactNode;
};

/**
 * The frame of a Maidan section page (design 3a, 3b, 3c): the way back to the
 * hub, the section's picture for the Sport context, the title and its lead,
 * then the page's own blocks, 24 apart.
 */
export function SectionPage({
  section,
  title,
  lead,
  pictureLabel,
  onBack,
  refreshing,
  onRefresh,
  children,
}: SectionPageProps) {
  const m = useMessages();
  const colors = useColors();
  const { sport } = useSportContext();
  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <View>
        <View style={{ flexDirection: "row" }}>
          <BackRow
            label={m.maidan.title}
            accessibilityLabel={m.maidan.backA11y}
            onPress={onBack}
          />
        </View>
        <View
          style={{
            marginTop: PICTURE_TOP,
            borderRadius: radii.surface,
            borderWidth: hairline,
            borderColor: colors.rule,
            overflow: "hidden",
          }}
        >
          <MaidanPicture
            section={section}
            sport={sport}
            height={PICTURE_HEIGHT}
            accessibilityLabel={pictureLabel}
          />
        </View>
        <Text
          size="h1"
          width="expanded"
          weight="bold"
          accessibilityRole="header"
          numberOfLines={2}
          style={{ marginTop: TITLE_TOP }}
        >
          {title}
        </Text>
        {lead ? (
          <Text size="meta" tone="muted" style={{ marginTop: LEAD_TOP }}>
            {lead}
          </Text>
        ) : null}
        <View style={{ marginTop: BODY_TOP, gap: BODY_GAP }}>{children}</View>
      </View>
    </Screen>
  );
}

/**
 * "Open" with its count on the right, as the design's section heads. It keeps
 * the design's 10 under it, so the list it names follows with no gap of its own.
 */
export function SectionHead({
  title,
  count,
}: {
  title: string;
  count?: number | string | null;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: HEAD_GAP,
        paddingBottom: HEAD_BOTTOM,
      }}
    >
      <Text
        size="title"
        weight="semibold"
        accessibilityRole="header"
        style={{ flexShrink: 1 }}
      >
        {title}
      </Text>
      {count != null ? (
        <Text size="meta" tone="muted">
          {count}
        </Text>
      ) : null}
    </View>
  );
}
