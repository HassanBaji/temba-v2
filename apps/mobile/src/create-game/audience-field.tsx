import { radii, sizes } from "@repo/design-tokens";
import {
  gameAudienceFacts,
  type GameAudience,
} from "@repo/domain/game-audience";
import { Check, Globe, Users } from "lucide-react-native";
import type { ComponentType } from "react";
import { Pressable, View, type ColorValue } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { SurfaceToneContext } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { tonePalette } from "../primitives/tone-palette";
import { SwitchRow } from "../profile-settings/settings-rows";
import { useColors } from "../theme/theme-provider";
import { ChipGrid } from "./chips";
import { ReviewCard } from "./review-card";
import { StepSection } from "./step-section";

const CARD_GAP = 8;

function AudienceCard({
  icon: Icon,
  title,
  note,
  selected,
  onPress,
}: {
  icon: ComponentType<{ size: number; color: ColorValue }>;
  title: string;
  note: string;
  selected: boolean;
  onPress: () => void;
}) {
  const tone = selected ? "ink" : "paper";
  const colors = useColors();
  const palette = tonePalette(tone, colors);
  return (
    <SurfaceToneContext.Provider value={tone}>
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={`${title}, ${note}`}
        accessibilityState={{ checked: selected }}
        onPress={onPress}
        style={({ pressed }) => ({
          flex: 1,
          minHeight: sizes.touchTarget,
          gap: 12,
          padding: 14,
          borderRadius: radii.card,
          borderWidth: hairline,
          borderColor: selected ? colors.ink : palette.rule,
          backgroundColor: selected
            ? colors.control
            : pressed
              ? palette.wash
              : palette.background,
        })}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            minHeight: sizes.iconAction,
          }}
        >
          <Icon size={sizes.iconAction} color={palette.foreground} />
          {selected ? (
            <Check size={sizes.iconAction} color={palette.foreground} />
          ) : null}
        </View>
        <View style={{ gap: 2 }}>
          <Text weight="semibold">{title}</Text>
          <Text size="eyebrow" tone="muted">
            {note}
          </Text>
        </View>
      </Pressable>
    </SurfaceToneContext.Provider>
  );
}

/** What the audience picked means: who can join, where the Game is shown and what it counts toward. */
export function AudienceFacts({
  audience,
  partnerVenue,
}: {
  audience: GameAudience;
  /** Known once a Public Game's Venue is picked. */
  partnerVenue?: boolean | null;
}) {
  const locale = useLocale();
  const copy = useMessages().publicGames.facts;
  return (
    <View accessibilityLabel={copy.label}>
      <ReviewCard
        rows={gameAudienceFacts(audience, locale, { partnerVenue })}
      />
    </View>
  );
}

/** Step 2's first choice, offered to an Operator: a Game for a Group, or a Public Game with none. */
export function AudienceField({
  audience,
  partnerVenue,
  onGroup,
  onPublic,
}: {
  audience: GameAudience;
  partnerVenue?: boolean | null;
  onGroup: () => void;
  onPublic: () => void;
}) {
  const m = useMessages();
  const copy = m.publicGames.who;
  const publicGame = audience === "public";
  return (
    <StepSection title={copy.title} note={m.common.required}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={copy.title}
        style={{ flexDirection: "row", gap: CARD_GAP }}
      >
        <AudienceCard
          icon={Users}
          title={copy.withGroup}
          note={copy.withGroupNote}
          selected={!publicGame}
          onPress={onGroup}
        />
        <AudienceCard
          icon={Globe}
          title={copy.noGroup}
          note={copy.noGroupNote}
          selected={publicGame}
          onPress={onPublic}
        />
      </View>
      <AudienceFacts audience={audience} partnerVenue={partnerVenue} />
    </StepSection>
  );
}

/**
 * A Verified Group's Game may be shown in Public too. Switched on, it asks
 * how a new player gets in: the Organizers approve them first, or they join
 * the Group straight away.
 */
export function ShowInPublicCard({
  shown,
  newPlayersAsk,
  onShown,
  onNewPlayersAsk,
}: {
  shown: boolean;
  newPlayersAsk: boolean;
  onShown: (shown: boolean) => void;
  onNewPlayersAsk: (asks: boolean) => void;
}) {
  const colors = useColors();
  const copy = useMessages().publicGames;
  return (
    <View
      style={{
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: colors.paper,
        overflow: "hidden",
      }}
    >
      <SwitchRow
        title={copy.show.title}
        sub={copy.show.note}
        value={shown}
        onChange={onShown}
      />
      {shown ? (
        <>
          <Hairline />
          <View style={{ gap: 10, paddingHorizontal: 16, paddingVertical: 14 }}>
            <Text size="eyebrow" tone="muted">
              {copy.newPlayers.title}
            </Text>
            <ChipGrid
              label={copy.newPlayers.title}
              check
              chips={[
                { value: "ask", label: copy.newPlayers.ask },
                { value: "open", label: copy.newPlayers.open },
              ]}
              isSelected={(value) => (value === "ask") === newPlayersAsk}
              onSelect={(value) => onNewPlayersAsk(value === "ask")}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}
