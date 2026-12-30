import { sizes } from "@repo/design-tokens";
import {
  versusSegments,
  type VersusCounts,
  type VersusTab,
} from "@repo/domain/challenges-tab";
import type { Sport } from "@repo/domain/sport";
import { Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { ModeHeader } from "../maidan/mode-header";
import { Button } from "../primitives/button";
import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { MineSegment, type MineSegmentProps } from "./mine-segment";
import { OpenSegment, type OpenSegmentProps } from "./open-segment";

const SEGMENT_GAP = 24;
const UNDERLINE = 2;
const HEADER_GAP = 16;

export type ChallengesViewProps = {
  tab: VersusTab;
  onTabChange: (tab: VersusTab) => void;
  counts: VersusCounts;
  /** The Sport context: both segments are already this sport's. */
  sport: Sport;
  canSwitch: boolean;
  /** The viewer acts for a Team of the sport, so they may ask Temba for a Challenge. */
  canRequest: boolean;
  onRequest: () => void;
  onBack: () => void;
  onOpenTeam: () => void;
  open: Omit<OpenSegmentProps, "onOpenTeam" | "sport" | "canSwitch">;
  mine: Omit<
    MineSegmentProps,
    "onOpenTeam" | "onOpenChallenge" | "sport" | "canSwitch"
  >;
};

/** Asks Temba for a Challenge: it opens the request form. */
function RequestAction({ onPress }: { onPress: () => void }) {
  const m = useMessages();
  const colors = useColors();
  return (
    <Button
      label={m.maidan.play.request}
      size="sm"
      icon={<Plus size={sizes.iconRow} color={colors.onControl} />}
      onPress={onPress}
    />
  );
}

/** Open and Mine with their counts, underlined when picked. */
function SegmentBar({
  tab,
  counts,
  onTabChange,
}: Pick<ChallengesViewProps, "tab" | "counts" | "onTabChange">) {
  const m = useMessages();
  const locale = useLocale();
  const colors = useColors();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={m.maidan.versus.segmentsLabel}
      style={{
        flexDirection: "row",
        gap: SEGMENT_GAP,
        borderBottomWidth: hairline,
        borderBottomColor: colors.rule,
      }}
    >
      {versusSegments(counts, locale).map((segment) => {
        const selected = segment.key === tab;
        return (
          <Pressable
            key={segment.key}
            accessibilityRole="tab"
            accessibilityLabel={segment.accessibilityLabel}
            accessibilityState={{ selected }}
            onPress={() => onTabChange(segment.key)}
            style={({ pressed }) => ({
              minHeight: sizes.touchTarget,
              flexDirection: "row",
              alignItems: "baseline",
              gap: 6,
              paddingVertical: 12,
              marginBottom: -hairline,
              borderBottomWidth: UNDERLINE,
              borderBottomColor: selected ? colors.ink : "transparent",
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text
              weight={selected ? "semibold" : "regular"}
              tone={selected ? "default" : "muted"}
            >
              {segment.label}
            </Text>
            {segment.count != null ? (
              <Text tone="muted">{segment.count}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Maidan › Play › Versus: the board of posted Challenges, and the viewer's own. */
export function ChallengesView(props: ChallengesViewProps) {
  const m = useMessages();
  return (
    <View style={{ gap: HEADER_GAP }}>
      <ModeHeader
        title={m.maidan.versus.title}
        lead={m.maidan.versus.lead[props.sport]}
        action={
          props.canRequest ? <RequestAction onPress={props.onRequest} /> : null
        }
        onBack={props.onBack}
      />
      <SegmentBar
        tab={props.tab}
        counts={props.counts}
        onTabChange={props.onTabChange}
      />
      {props.tab === "open" ? (
        <OpenSegment
          {...props.open}
          sport={props.sport}
          canSwitch={props.canSwitch}
          onOpenTeam={props.onOpenTeam}
        />
      ) : (
        <MineSegment
          {...props.mine}
          sport={props.sport}
          canSwitch={props.canSwitch}
          onOpenChallenge={props.open.onOpenChallenge}
          onOpenTeam={props.onOpenTeam}
        />
      )}
    </View>
  );
}
