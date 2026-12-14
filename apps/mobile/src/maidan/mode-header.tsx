import { sizes } from "@repo/design-tokens";
import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { Text } from "../primitives/text";
import { SportEyebrow } from "../sport-context/sport-eyebrow";
import { BackRow } from "./back-row";

const ACTION_GAP = 12;
const TITLE_TOP = 16;
const EYEBROW_GAP = 2;
const LEAD_TOP = 5;

/**
 * The top of a Game mode's page (Versus, Rush): the way back to Play with the
 * page's own action across from it, then the sport, the mode's name and its
 * lead, set as a section page sets its title.
 */
export function ModeHeader({
  title,
  lead,
  action,
  onBack,
}: {
  title: string;
  lead: string;
  action?: React.ReactNode;
  onBack: () => void;
}) {
  const m = useMessages();
  return (
    <View>
      <View
        style={{
          // As high as an action, so the title does not move when one shows.
          minHeight: sizes.touchTarget,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: ACTION_GAP,
        }}
      >
        <BackRow
          label={m.maidan.play.title}
          accessibilityLabel={m.mobileMaidan.backTo(m.maidan.play.title)}
          onPress={onBack}
        />
        {action}
      </View>
      <View style={{ marginTop: TITLE_TOP, gap: EYEBROW_GAP }}>
        <SportEyebrow />
        <Text
          size="h1"
          width="expanded"
          weight="bold"
          accessibilityRole="header"
          numberOfLines={2}
        >
          {title}
        </Text>
      </View>
      <Text size="meta" tone="muted" style={{ marginTop: LEAD_TOP }}>
        {lead}
      </Text>
    </View>
  );
}
