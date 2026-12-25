import { radii, sizes } from "@repo/design-tokens";
import { sportSheetRows, type SportSheetRow } from "@repo/domain/sport-context";
import { Check } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { SportGlyph } from "../lib/sport-glyph";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Sheet } from "../primitives/sheet";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { api } from "../trpc/react";
import { useSportContext } from "./sport-context-provider";

const GLYPH_TILE = 44;
const CHECK_ICON = 18;
const ROW_PADDING = 16;

function SportRow({
  row,
  onSelect,
}: {
  row: SportSheetRow;
  onSelect: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: row.active }}
      accessibilityLabel={row.spoken}
      onPress={onSelect}
      style={({ pressed }) => ({
        minHeight: sizes.touchTarget + 2 * ROW_PADDING,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: ROW_PADDING,
        backgroundColor: pressed ? colors.wash : undefined,
      })}
    >
      <View
        style={{
          width: GLYPH_TILE,
          height: GLYPH_TILE,
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: colors.rule,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <SportGlyph sport={row.sport} color={colors.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size="lead" weight="semibold" numberOfLines={1}>
          {row.name}
        </Text>
        <Text size="meta" tone="muted" numberOfLines={1}>
          {row.groups}
        </Text>
      </View>
      {row.headline ? (
        <View style={{ alignItems: "flex-end" }}>
          <Text size="h2" width="expanded" weight="bold" ltr>
            {row.headline.value}
          </Text>
          <Text size="eyebrow" tone="muted" numberOfLines={1}>
            {row.headline.caption}
          </Text>
        </View>
      ) : null}
      <View style={{ width: CHECK_ICON }}>
        {row.active ? <Check size={CHECK_ICON} color={colors.ink} /> : null}
      </View>
    </Pressable>
  );
}

/**
 * "Your sports": where the player switches the Sport context by hand, from the
 * header of every main screen but the Profile, which has its own segment
 * (ADR-0127). Picking a row says nothing: the toast is for automatic switches.
 */
export function SportSheet({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const colors = useColors();
  const { sport, sports, groupSports, select } = useSportContext();
  const playsFootball = sports.includes("football");

  const football = api.ratings.me.useQuery(
    { sport: "football" },
    { enabled: playsFootball },
  );
  const padel = api.ratings.me.useQuery(
    { sport: "padel" },
    { enabled: sports.includes("padel") },
  );
  const groupTiers = api.ratings.myGroupTiers.useQuery(undefined, {
    enabled: playsFootball,
  });

  const rows = sportSheetRows(
    {
      sports,
      active: sport,
      groupSports,
      levels: { football: football.data, padel: padel.data },
      groupTiers: groupTiers.data,
    },
    locale,
  );

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={m.sportContext.sheet.title}
      subtitle={m.sportContext.sheet.lead}
      closeButton
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={m.sportContext.sheet.title}
        style={{
          borderRadius: radii.card,
          borderWidth: hairline,
          borderColor: colors.rule,
          overflow: "hidden",
        }}
      >
        {rows.map((row, index) => (
          <View key={row.sport}>
            {index === 0 ? null : <Hairline />}
            <SportRow
              row={row}
              onSelect={() => {
                select(row.sport);
                onClose();
              }}
            />
          </View>
        ))}
      </View>
      <Text size="meta" tone="muted">
        {m.sportContext.sheet.footer}
      </Text>
    </Sheet>
  );
}
