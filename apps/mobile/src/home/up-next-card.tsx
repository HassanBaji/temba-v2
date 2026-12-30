import {
  bibColors,
  palettes,
  radii,
  sizes,
  spacing,
} from "@repo/design-tokens";
import {
  Activity,
  CalendarCheck,
  Clock,
  CreditCard,
  ListOrdered,
  MapPin,
  Navigation,
  PenLine,
  Plus,
  Shirt,
  Shuffle,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react-native";
import { Fragment } from "react";
import {
  Linking,
  Platform,
  Pressable,
  Share,
  View,
  type ViewStyle,
} from "react-native";

import { bookingShareMessage, directionsUrl } from "../booking/booking-model";
import { useNow } from "../games/use-now";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { initialsFor } from "../primitives/initials";
import { Text } from "../primitives/text";
import { useColors, useColorSchemeName } from "../theme/theme-provider";
import type { HomeNavTarget } from "./home-target";
import type {
  CardAction,
  CardActionIcon,
  CardPerson,
  CardSeat,
  CardStepIcon,
  CardWho,
} from "@repo/domain/home-up-next-card";
import { pitchHalf } from "@repo/domain/home-who-diagram";
import { upNextCardView, type MobileCardTarget } from "./up-next-card-model";
import type { UpNextItem } from "./up-next-model";

type Navigate = (target: HomeNavTarget) => void;

const CHIP = 28;
const PITCH_CHIP = 26;
/** The pitch's height per row of chips in its fullest column. */
const PITCH_ROW = 50;
const PITCH_MIN_ROWS = 3;
const CENTRE_CIRCLE = 34;
const GOAL_BOX_WIDTH = 24;
const NET_WIDTH = 2;
const SEAT_PADDING = 12;
const STEP_TILE = 32;
const STEP_ICON = 16;
const PIN_ICON = 15;
const ACTION_ICON = 16;
const FOOTNOTE_ICON = 13;
const ACTION_HEIGHT = 48;
const SWATCH = 12;
const BAR_HEIGHT = 8;

const STEP_ICONS: Record<CardStepIcon, LucideIcon> = {
  invite: UserPlus,
  shirt: Shirt,
  teams: Users,
  clock: Clock,
  live: Activity,
  score: PenLine,
  rounds: ListOrdered,
  pay: CreditCard,
  court: CalendarCheck,
};

const ACTION_ICONS: Record<CardActionIcon, LucideIcon> = {
  invite: UserPlus,
  directions: Navigation,
  teams: Shuffle,
  score: PenLine,
};

/**
 * The lifted roles of Palette v2 (ADR-0084). The rest of the mobile App still
 * reads the inverted light focus, so Home's card takes these from `palettes`.
 */
function useLifted() {
  const v2 = palettes[useColorSchemeName()];
  return {
    card: v2.focus,
    edge: v2.focusEdge,
    rule: v2.dimrule,
    raised: v2.raised,
  };
}

/** The Up next card: the lifted focus surface, with one solid button. */
export function LiftedCard({ children }: { children: React.ReactNode }) {
  const lifted = useLifted();
  return (
    <View
      style={{
        backgroundColor: lifted.card,
        borderRadius: radii.surface,
        borderWidth: hairline,
        borderColor: lifted.edge,
        padding: spacing.compact,
      }}
    >
      {children}
    </View>
  );
}

function Rule() {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: hairline,
        backgroundColor: colors.rule,
        marginVertical: 14,
      }}
    />
  );
}

function PersonChip({
  person,
  size = CHIP,
}: {
  person: CardPerson;
  size?: number;
}) {
  const colors = useColors();
  const lifted = useLifted();
  const solid = person.isViewer;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radii.sm,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: solid ? colors.ink : lifted.raised,
        borderWidth: solid ? 0 : hairline,
        borderColor: lifted.rule,
      }}
    >
      <Text
        size="eyebrow"
        weight="semibold"
        style={{ color: solid ? colors.paper : colors.ink }}
      >
        {initialsFor(person.name)}
      </Text>
    </View>
  );
}

function OpenChip({
  size = CHIP,
  plus = true,
}: {
  size?: number;
  plus?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={{ width: size, height: size }}>
      <Hatch radius={radii.sm} />
      {plus ? (
        <View
          style={{
            position: "absolute",
            inset: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Plus size={14} color={colors.muted} />
        </View>
      ) : null}
    </View>
  );
}

function SeatRow({ seat }: { seat: CardSeat }) {
  const m = useMessages();
  const name = seat.filled
    ? seat.isViewer
      ? m.common.you
      : seat.name
    : m.home.upNextCard.open;
  return (
    <View
      accessible
      accessibilityLabel={
        seat.filled
          ? m.home.upNextCard.seatSpoken(name, seat.sideLabel)
          : m.home.upNextCard.openSeatSpoken(seat.sideLabel)
      }
      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
    >
      {seat.filled ? <PersonChip person={seat} /> : <OpenChip />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          size="meta"
          weight={seat.filled ? "semibold" : "regular"}
          tone={seat.filled ? "default" : "muted"}
          numberOfLines={1}
        >
          {name}
        </Text>
        <Text size="eyebrow" tone="muted" numberOfLines={1}>
          {seat.sideLabel}
        </Text>
      </View>
    </View>
  );
}

function WhoHeader({
  header,
  scope,
}: {
  header: string;
  scope: string | null;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 12,
        marginBottom: 10,
      }}
    >
      <Text size="meta" weight="semibold" numberOfLines={1}>
        {header}
      </Text>
      {scope ? (
        <Text
          size="meta"
          tone="muted"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {scope}
        </Text>
      ) : null}
    </View>
  );
}

function PoolBar({ bar }: { bar: readonly ("taken" | "open")[] }) {
  const colors = useColors();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", gap: 3, height: BAR_HEIGHT }}
    >
      {bar.map((seat, index) =>
        seat === "taken" ? (
          <View
            key={index}
            style={{ flex: 1, borderRadius: 2, backgroundColor: colors.ink }}
          />
        ) : (
          <View key={index} style={{ flex: 1 }}>
            <Hatch radius={2} />
          </View>
        ),
      )}
    </View>
  );
}

function BibSwatch({ bib }: { bib: string }) {
  const colors = useColors();
  const lifted = useLifted();
  const fill =
    bib in bibColors ? bibColors[bib as keyof typeof bibColors].fill : null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: SWATCH,
        height: SWATCH,
        borderRadius: 3,
        backgroundColor: fill ?? lifted.raised,
        borderWidth: hairline,
        borderColor: colors.inputBorder,
      }}
    />
  );
}

/** The padel court: a side either side of the net, its two seats stacked. */
function Court({ sides }: { sides: readonly CardSeat[][] }) {
  const colors = useColors();
  const lifted = useLifted();
  return (
    <View
      style={{
        flexDirection: "row",
        borderRadius: radii.md,
        borderWidth: hairline,
        borderColor: lifted.rule,
        overflow: "hidden",
      }}
    >
      {sides.map((seats, side) => (
        <Fragment key={side}>
          {side === 0 ? null : (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ width: NET_WIDTH, backgroundColor: colors.ink }}
            />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            {seats.map((seat, index) => (
              <View
                key={seat.key}
                style={{
                  padding: SEAT_PADDING,
                  borderTopWidth: index === 0 ? 0 : hairline,
                  borderColor: lifted.rule,
                }}
              >
                <SeatRow seat={seat} />
              </View>
            ))}
          </View>
        </Fragment>
      ))}
    </View>
  );
}

/** The pitch's markings: the halfway line, the centre circle and a goal box at each end. */
function PitchLines() {
  const lifted = useLifted();
  const goalBox: ViewStyle = {
    position: "absolute",
    top: "25%",
    bottom: "25%",
    width: GOAL_BOX_WIDTH,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
    borderColor: lifted.rule,
  };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ position: "absolute", inset: 0 }}
    >
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          start: "50%",
          width: hairline,
          backgroundColor: lifted.rule,
        }}
      />
      <View
        style={{
          position: "absolute",
          top: "50%",
          start: "50%",
          width: CENTRE_CIRCLE,
          height: CENTRE_CIRCLE,
          marginTop: -CENTRE_CIRCLE / 2,
          marginStart: -CENTRE_CIRCLE / 2,
          borderRadius: CENTRE_CIRCLE / 2,
          borderWidth: hairline,
          borderColor: lifted.rule,
        }}
      />
      <View style={[goalBox, { start: 0, borderEndWidth: hairline }]} />
      <View style={[goalBox, { end: 0, borderStartWidth: hairline }]} />
    </View>
  );
}

type CardTeam = Extract<CardWho, { kind: "teams" }>["teams"][number];

/**
 * The football pitch once teams are made: a half a team, the first at the
 * start side, a chip per player and a hatched one per seat still open. Home
 * does not know who plays where, so the chips are spread evenly.
 */
function Pitch({
  teams,
  sideSize,
}: {
  teams: readonly CardTeam[];
  sideSize: number | null;
}) {
  const m = useMessages();
  const lifted = useLifted();
  const halves = teams.map((team, index) => ({
    team,
    atStart: index === 0,
    half: pitchHalf(team.members, sideSize),
  }));
  const rows = Math.max(PITCH_MIN_ROWS, ...halves.map(({ half }) => half.rows));
  const offset = -PITCH_CHIP / 2;
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          height: rows * PITCH_ROW,
          flexDirection: "row",
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: lifted.rule,
          overflow: "hidden",
        }}
      >
        <PitchLines />
        {halves.map(({ team, atStart, half }) => (
          <View
            key={team.key}
            accessible
            accessibilityLabel={m.home.upNextCard.teamSpoken(
              team.label,
              team.members.map((member) =>
                member.isViewer ? m.common.you : member.name,
              ),
            )}
            style={{ flex: 1 }}
          >
            {half.seats.map((seat) => {
              const across: `${number}%` = `${seat.x * 100}%`;
              return (
                <View
                  key={seat.kind === "member" ? seat.member.key : seat.key}
                  style={[
                    {
                      position: "absolute",
                      top: `${seat.y * 100}%`,
                      marginTop: offset,
                    },
                    atStart
                      ? { start: across, marginStart: offset }
                      : { end: across, marginEnd: offset },
                  ]}
                >
                  {seat.kind === "member" ? (
                    <PersonChip person={seat.member} size={PITCH_CHIP} />
                  ) : (
                    <OpenChip size={PITCH_CHIP} plus={false} />
                  )}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        {halves.map(({ team, atStart, half }) => (
          <View
            key={team.key}
            style={{
              flexDirection: atStart ? "row" : "row-reverse",
              alignItems: "center",
              gap: 6,
              flexShrink: 1,
              minWidth: 0,
            }}
          >
            <BibSwatch bib={team.bib} />
            <Text
              size="meta"
              weight="semibold"
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {team.label}
            </Text>
            <Text size="meta" tone="muted" numberOfLines={1}>
              {half.size == null
                ? m.sportContext.home.teamPlayers(half.filled)
                : m.sportContext.home.teamFilled(half.filled, half.size)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Who({ who, sideSize }: { who: CardWho; sideSize: number | null }) {
  if (who.kind === "line") {
    return <WhoHeader header={who.header} scope={who.scope} />;
  }

  if (who.kind === "sides") {
    return (
      <View>
        <WhoHeader header={who.header} scope={who.scope} />
        <Court sides={who.sides} />
      </View>
    );
  }

  if (who.kind === "pool") {
    return (
      <View style={{ gap: 12 }}>
        <View>
          <WhoHeader header={who.header} scope={who.scope} />
          <PoolBar bar={who.bar} />
        </View>
        {who.positions.length > 0 ? (
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              columnGap: 12,
              rowGap: 4,
            }}
          >
            {who.positions.map((count) => (
              <Text key={count.label} size="eyebrow" tone="muted">
                <Text size="eyebrow" weight="semibold">
                  {count.value}
                </Text>{" "}
                {count.label}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View>
      <WhoHeader header={who.header} scope={who.scope} />
      <Pitch teams={who.teams} sideSize={sideSize} />
    </View>
  );
}

function ActionButton({
  action,
  primary,
  onPress,
}: {
  action: CardAction<MobileCardTarget>;
  primary: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const lifted = useLifted();
  const Icon = action.icon ? ACTION_ICONS[action.icon] : null;
  const foreground = primary ? colors.paper : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: primary ? 1 : undefined,
        minWidth: primary ? undefined : 96,
        height: ACTION_HEIGHT,
        paddingHorizontal: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        borderRadius: radii.lg,
        backgroundColor: primary ? colors.ink : lifted.raised,
        borderWidth: primary ? 0 : hairline,
        borderColor: lifted.rule,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {Icon ? <Icon size={ACTION_ICON} color={foreground} /> : null}
      <Text weight="semibold" numberOfLines={1} style={{ color: foreground }}>
        {action.label}
      </Text>
    </Pressable>
  );
}

/** The strip under the buttons that says how long Home keeps asking (ADR-0129). */
function Footnote({ children }: { children: string }) {
  const colors = useColors();
  const lifted = useLifted();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 8,
        marginTop: 14,
        marginHorizontal: -spacing.compact,
        marginBottom: -spacing.compact,
        paddingHorizontal: spacing.compact,
        paddingTop: 11,
        paddingBottom: 13,
        borderTopWidth: hairline,
        borderColor: lifted.rule,
      }}
    >
      <View style={{ marginTop: 2 }}>
        <Clock size={FOOTNOTE_ICON} color={colors.muted} />
      </View>
      <Text size="eyebrow" tone="muted" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

export function UpNextCard({
  item,
  onNavigate,
}: {
  item: UpNextItem;
  onNavigate: Navigate;
}) {
  const colors = useColors();
  const lifted = useLifted();
  const locale = useLocale();
  const now = useNow();
  const view = upNextCardView(item, now, locale);
  const StepIcon = STEP_ICONS[view.step.icon];
  const sideSize =
    item.kind === "game" ? (item.game.football?.sideSize ?? null) : null;

  const run = (target: MobileCardTarget) => {
    if (target.kind === "directions") {
      if (item.kind === "game" && item.game.venue) {
        void Linking.openURL(
          directionsUrl(
            { ...item.game.venue, latitude: null, longitude: null },
            Platform.OS,
            locale,
          ),
        );
      }
      return;
    }
    if (target.kind === "share-booking") {
      if (item.kind === "booking") {
        void Share.share({
          message: bookingShareMessage(
            {
              ...item.booking,
              startsAt: new Date(item.booking.startsAt),
              endsAt: new Date(item.booking.endsAt),
            },
            locale,
          ),
        });
      }
      return;
    }
    onNavigate(target);
  };

  return (
    <LiftedCard>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={view.spoken}
        onPress={() => run(view.open)}
        style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
          }}
        >
          <Text
            size="meta"
            weight="semibold"
            numberOfLines={1}
            style={{ flex: 1, minWidth: 0 }}
          >
            {view.title ?? view.sportName}
          </Text>
          {view.countdown ? (
            <Text size="meta" weight="semibold" numberOfLines={1}>
              {view.countdown}
            </Text>
          ) : null}
        </View>
        <Text size="meta" tone="muted" style={{ marginTop: 12 }}>
          {view.dateLine}
        </Text>
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "baseline",
            columnGap: 8,
          }}
        >
          <Text size="record" width="expanded" weight="bold">
            {view.kickoff.time}
          </Text>
          {view.kickoff.meridiem ? (
            <Text size="title" width="expanded" weight="bold">
              {view.kickoff.meridiem}
            </Text>
          ) : null}
          {view.until ? (
            <Text size="meta" tone="muted">
              {view.until}
            </Text>
          ) : null}
        </View>
        {view.place ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginTop: 6,
            }}
          >
            <MapPin size={PIN_ICON} color={colors.muted} />
            <Text numberOfLines={1} style={{ flexShrink: 1 }}>
              {view.place}
            </Text>
          </View>
        ) : null}
        {view.who ? (
          <>
            <Rule />
            <Who who={view.who} sideSize={sideSize} />
          </>
        ) : null}
        <Rule />
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View
            style={{
              width: STEP_TILE,
              height: STEP_TILE,
              borderRadius: radii.sm,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: lifted.raised,
              borderWidth: hairline,
              borderColor: lifted.rule,
            }}
          >
            <StepIcon size={STEP_ICON} color={colors.ink} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text weight="semibold">{view.step.title}</Text>
            <Text size="meta" tone="muted">
              {view.step.body}
            </Text>
          </View>
        </View>
      </Pressable>
      <View
        style={{
          flexDirection: "row",
          gap: 8,
          marginTop: 16,
          minHeight: sizes.touchTarget,
        }}
      >
        {view.secondary ? (
          <ActionButton
            action={view.secondary}
            primary={false}
            onPress={() => run(view.secondary!.target)}
          />
        ) : null}
        <ActionButton
          action={view.primary}
          primary
          onPress={() => run(view.primary.target)}
        />
      </View>
      {view.footnote ? <Footnote>{view.footnote}</Footnote> : null}
    </LiftedCard>
  );
}
