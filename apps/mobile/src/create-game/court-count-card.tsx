import { radii, sizes } from "@repo/design-tokens";
import {
  namedCourtsNote,
  namedCourtsValue,
  type SocialCourtsCard,
} from "@repo/domain/social-courts";
import { Table2 } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { ChipGrid, FieldError } from "./chips";
import { OptionRow } from "./option-row";

const COURT_COLUMNS = 3;
const CARD_PADDING = 14;

/**
 * The Court count a Social's size works out to, and the optional row that
 * names which Courts those are. Naming never goes past the count, and the row
 * is hidden when the Venue has no Court on record to pick from.
 */
export function CourtCountCard({
  card,
  courts,
  namedCourtIds,
  onToggle,
  error,
}: {
  card: SocialCourtsCard;
  courts: readonly { id: string; name: string }[];
  namedCourtIds: readonly string[];
  onToggle: (courtId: string) => void;
  error?: string;
}) {
  const locale = useLocale();
  const palette = useTonePalette();
  const copy = useMessages().socialCreate.courts;
  const [naming, setNaming] = useState(false);
  const named = namedCourtIds.length;
  const full = named >= card.courtCount;

  return (
    <View
      style={{
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: palette.rule,
        overflow: "hidden",
      }}
    >
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={[card.title, card.from, card.note].join(". ")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: CARD_PADDING,
        }}
      >
        <View
          style={{
            width: sizes.touchTarget,
            height: sizes.touchTarget,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: radii.sm,
            borderWidth: hairline,
            borderColor: palette.rule,
          }}
        >
          <Table2 size={sizes.iconAction} color={palette.foreground} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <Text size="lead" width="expanded" style={{ flexShrink: 1 }}>
              {card.title}
            </Text>
            <Text size="eyebrow" tone="muted">
              {card.from}
            </Text>
          </View>
          <Text size="meta" tone="muted">
            {card.note}
          </Text>
        </View>
      </View>
      {card.canName ? (
        <View
          style={{ borderTopWidth: hairline, borderTopColor: palette.rule }}
        >
          <OptionRow
            label={copy.name}
            value={namedCourtsValue(named, card.courtCount, locale)}
            expanded={naming || Boolean(error)}
            onToggle={() => setNaming((open) => !open)}
          >
            <ChipGrid
              label={copy.name}
              multiple
              columns={COURT_COLUMNS}
              chips={courts.map((court) => ({
                value: court.id,
                label: court.name,
                disabled: full && !namedCourtIds.includes(court.id),
              }))}
              isSelected={(courtId) => namedCourtIds.includes(courtId)}
              onSelect={onToggle}
            />
            <FieldError message={error} />
            <Text size="meta" tone="muted" accessibilityLiveRegion="polite">
              {namedCourtsNote(named, card.courtCount, locale)}
            </Text>
          </OptionRow>
        </View>
      ) : null}
    </View>
  );
}
