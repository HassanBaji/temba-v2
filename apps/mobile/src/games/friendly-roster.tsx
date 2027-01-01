import { radii, sizes } from "@repo/design-tokens";
import {
  firstName,
  sideJoinAccessibleName,
  type CardSeatPosition,
} from "@repo/domain/game-card";
import type { HubGameOccupant, HubGameSide } from "@repo/domain/hub-game-row";
import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import { Plus } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, View, type ViewStyle } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Avatar } from "../primitives/avatar";
import { Hatch } from "../primitives/hatch";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";

const MARK = 28;
const LINE_HEIGHT = 36;
const RING_WIDTH = 1.5;
const RING_GAP = 2;

const LINE: ViewStyle = {
  flexDirection: "row",
  alignItems: "center",
  gap: 9,
  height: LINE_HEIGHT,
};

function SeatMark({ occupant }: { occupant: HubGameOccupant }) {
  const palette = useTonePalette();
  const mark = (
    <Avatar
      name={occupant.name}
      uri={occupant.image}
      size="mark"
      radius={radii.sm}
      solid
    />
  );
  if (!occupant.isViewer) {
    return mark;
  }
  return (
    <View
      style={{
        padding: RING_GAP,
        margin: -(RING_GAP + RING_WIDTH),
        borderRadius: radii.sm + RING_GAP + RING_WIDTH,
        borderWidth: RING_WIDTH,
        borderColor: palette.foreground,
      }}
    >
      {mark}
    </View>
  );
}

function TakenSeat({ occupant }: { occupant: HubGameOccupant }) {
  const m = useMessages();
  const level = occupant.levelBand
    ? displayLabelFromStoredBand(occupant.levelBand)
    : null;
  return (
    <View
      accessible
      accessibilityLabel={[
        occupant.isViewer ? m.common.you : occupant.name,
        level,
      ]
        .filter(Boolean)
        .join(m.common.listSeparator)}
      style={LINE}
    >
      <SeatMark occupant={occupant} />
      <Text
        size="meta"
        weight="semibold"
        numberOfLines={1}
        style={{ flexShrink: 1, minWidth: 0 }}
      >
        {occupant.isViewer ? m.common.you : firstName(occupant.name)}
      </Text>
      {level ? (
        <Text size="eyebrow" tone="muted" ltr>
          {level}
        </Text>
      ) : null}
    </View>
  );
}

function OpenSeat({
  side,
  position,
  pending,
  onJoin,
}: {
  side: HubGameSide;
  position: CardSeatPosition;
  pending: boolean;
  onJoin?: (sideIndex: number, position: CardSeatPosition) => void;
}) {
  const locale = useLocale();
  const palette = useTonePalette();
  const label = useMessages().mobileTournament.card.openSeat;
  const face = (
    <>
      <View
        style={{
          width: MARK,
          height: MARK,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Hatch radius={radii.sm} />
        <Plus size={13} color={palette.muted} />
      </View>
      <Text
        size="meta"
        tone="muted"
        numberOfLines={1}
        style={{ flexShrink: 1, minWidth: 0 }}
      >
        {label}
      </Text>
    </>
  );
  if (!onJoin) {
    return (
      <View accessible accessibilityLabel={label} style={LINE}>
        {face}
      </View>
    );
  }
  const partner = position === "left" ? side.right : side.left;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sideJoinAccessibleName(
        side.sideIndex,
        position,
        partner?.name ?? null,
        locale,
      )}
      accessibilityState={{ disabled: pending, busy: pending }}
      disabled={pending}
      hitSlop={{
        top: (sizes.touchTarget - LINE_HEIGHT) / 2,
        bottom: (sizes.touchTarget - LINE_HEIGHT) / 2,
      }}
      onPress={() => onJoin(side.sideIndex, position)}
      style={({ pressed }) => [
        LINE,
        { opacity: pending ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      {face}
    </Pressable>
  );
}

/** The two sides of a padel Game as short lists: a side's left seat is its first line. */
export function FriendlyRoster({
  sides,
  joinable,
  pending,
  onJoin,
}: {
  sides: readonly HubGameSide[];
  joinable: boolean;
  pending: boolean;
  onJoin: (sideIndex: number, position: CardSeatPosition) => void;
}) {
  const m = useMessages().mobileTournament.card;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      {sides.map((side, index) => (
        <Fragment key={side.sideIndex}>
          {index > 0 ? (
            <Text
              size="eyebrow"
              tone="muted"
              weight="semibold"
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {m.vs}
            </Text>
          ) : null}
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            {(["left", "right"] as const).map((position) => {
              const occupant = side[position];
              return occupant ? (
                <TakenSeat key={position} occupant={occupant} />
              ) : (
                <OpenSeat
                  key={position}
                  side={side}
                  position={position}
                  pending={pending}
                  onJoin={joinable ? onJoin : undefined}
                />
              );
            })}
          </View>
        </Fragment>
      ))}
    </View>
  );
}
