import { numerals, spacing } from "@repo/design-tokens";
import type { GroupMemberTierCell } from "@repo/domain/group-members-table";
import type {
  HomeGroupTierFigure,
  HomeGroupTierView,
} from "@repo/domain/home-group-tier";
import { Pressable, View } from "react-native";

import { TierCell } from "../groups/tier-fish";
import { useMessages } from "../i18n/locale-provider";
import { Hairline } from "../primitives/hairline";
import { Hatch } from "../primitives/hatch";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { SectionTitle } from "./section-title";

const LEAD_SLOT_WIDTH = 132;
const ROW_PADDING = 13;

function Row({
  label,
  cell,
  children,
}: {
  label: string;
  cell: GroupMemberTierCell | null;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        paddingHorizontal: spacing.surface,
        paddingVertical: ROW_PADDING,
      }}
    >
      <Text
        size="meta"
        tone="muted"
        numberOfLines={1}
        style={{ flexShrink: 1 }}
      >
        {label}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {cell ? <TierCell cell={cell} /> : null}
        {children}
      </View>
    </View>
  );
}

function Figure({ figure }: { figure: HomeGroupTierFigure }) {
  return figure.points ? (
    <Text weight="bold" width="expanded" ltr>
      {figure.points}
    </Text>
  ) : (
    <Text size="meta" tone="muted" numberOfLines={1}>
      {figure.games}
    </Text>
  );
}

/**
 * Home's rating section for a football player in a tier Group (ADR-0124): the
 * lead Group's Tier points, its band and place, then the other tier Groups.
 * A Provisional Group is hatched: it has no points to stand on yet.
 */
export function GroupTierCard({
  view,
  onOpen,
}: {
  view: HomeGroupTierView;
  onOpen: () => void;
}) {
  const m = useMessages();
  return (
    <View style={{ gap: 12 }}>
      <SectionTitle
        title={view.title}
        status={
          <Text
            size="meta"
            tone="muted"
            numberOfLines={1}
            style={{ flex: 1, minWidth: 0, textAlign: "right" }}
          >
            {view.groupName}
          </Text>
        }
      />
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={view.spoken}
        accessibilityHint={m.home.levelSection.opensRatings}
        onPress={onOpen}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
          <View
            style={{
              paddingHorizontal: spacing.surface,
              paddingTop: 18,
              paddingBottom: 16,
              gap: 6,
            }}
          >
            <Text size="meta" tone="muted">
              {view.pointsLabel}
            </Text>
            {view.lead.points ? (
              <Text
                size="heroTime"
                width="expanded"
                weight="bold"
                ltr
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {view.lead.points}
              </Text>
            ) : (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{ width: LEAD_SLOT_WIDTH, height: numerals.heroTime }}
                >
                  <Hatch />
                </View>
                <Text
                  size="meta"
                  tone="muted"
                  numberOfLines={1}
                  style={{ flexShrink: 1 }}
                >
                  {view.lead.games}
                </Text>
              </View>
            )}
          </View>
          <Hairline />
          <Row
            label={view.tier.label}
            cell={view.tier.cell.kind === "place" ? null : view.tier.cell}
          >
            <Text size="meta" weight="semibold" numberOfLines={1}>
              {view.tier.caption}
            </Text>
          </Row>
          {view.others.map((row) => (
            <View key={row.groupId}>
              <Hairline />
              <Row label={row.name} cell={row.cell}>
                <Figure figure={row} />
              </Row>
            </View>
          ))}
        </Surface>
      </Pressable>
    </View>
  );
}
