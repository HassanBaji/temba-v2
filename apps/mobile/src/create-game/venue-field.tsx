import { radii, sizes } from "@repo/design-tokens";
import {
  createVenueCopy,
  venueCardMeta,
  venueMatchesQuery,
  VISIBLE_GROUP_CHIP_COUNT,
  visibleCreateGroups,
  type CreateVenuePicker,
} from "@repo/domain/create-game-flow";
import {
  publicGameVenueMeta,
  publicGameVenueNote,
} from "@repo/domain/game-audience";
import type { Sport } from "@repo/domain/sport";
import { Lock, MapPin, Search } from "lucide-react-native";
import { Fragment, useState } from "react";
import { View } from "react-native";

import type { Slot } from "../home/home-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { ChoiceCard } from "../primitives/choice-card";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { Skeleton } from "../primitives/skeleton";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { ChoiceChip, FieldError } from "./chips";
import { LockedRow } from "./locked-row";
import { SearchSheet } from "./search-sheet";
import { StepSection } from "./step-section";
import { venueSheetLabel } from "./venue-sheet";

const SKELETON_ROWS = 2;
const LIST_ROW_PADDING = { paddingVertical: 16, paddingHorizontal: 18 };

export function VenueField({
  unlocked,
  publicGame = false,
  picker,
  venueId,
  manyCourts,
  sport,
  error,
  initialSheetQuery,
  onSelect,
}: {
  unlocked: boolean;
  /** A Public Game: any Venue of its sport, and each row says whether a Game there counts. */
  publicGame?: boolean;
  picker: Slot<CreateVenuePicker> | null;
  venueId: string;
  manyCourts: boolean;
  sport: Sport;
  error?: string;
  initialSheetQuery?: string;
  onSelect: (venueId: string) => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const [sheetOpen, setSheetOpen] = useState(initialSheetQuery !== undefined);
  const ready = picker?.status === "ready" ? picker.value : null;
  const listed = ready !== null && !ready.locked && ready.venues.length > 0;
  const sportLabel = m.common[sport].toLocaleLowerCase(locale);
  const venueMeta = (venue: CreateVenuePicker["venues"][number]) =>
    publicGame
      ? publicGameVenueMeta(venue, locale)
      : venueCardMeta(venue.courts.length, venue.city, locale, sport);

  return (
    <StepSection
      title={m.mobileCreateGame.venue.title}
      locked={!unlocked}
      note={
        listed
          ? m.common.required
          : unlocked && ready?.locked
            ? m.publicGames.venue.setByGroup
            : undefined
      }
    >
      {!unlocked ? (
        <LockedPanel />
      ) : picker === null || picker.status === "loading" ? (
        <LoadingRows />
      ) : picker.status === "error" ? (
        <Text size="meta" weight="medium" accessibilityRole="alert">
          {picker.message}
        </Text>
      ) : picker.value.locked ? (
        <LinkedVenue
          picker={picker.value}
          manyCourts={manyCourts}
          sport={sport}
        />
      ) : picker.value.venues.length === 0 ? (
        <Text size="meta" weight="medium">
          {publicGame
            ? m.publicGames.venue.noneForSport(sportLabel)
            : m.mobileCreateGame.venue.noneYet}
        </Text>
      ) : (
        <>
          <VenueSheet
            visible={sheetOpen}
            venues={picker.value.venues}
            venueId={venueId}
            meta={venueMeta}
            initialQuery={initialSheetQuery}
            onSelect={onSelect}
            onClose={() => setSheetOpen(false)}
          />
          <VenueList
            venues={visibleCreateGroups(picker.value.venues, venueId)}
            venueId={venueId}
            meta={venueMeta}
            onSelect={onSelect}
          />
          {picker.value.venues.length > VISIBLE_GROUP_CHIP_COUNT ? (
            <ChoiceChip
              dashed
              fill
              icon={Search}
              label={m.publicGames.venue.allCount(picker.value.venues.length)}
              accessibilityLabel={m.mobileCreateGame.venue.searchAll}
              onPress={() => setSheetOpen(true)}
            />
          ) : null}
          <Text size="meta" tone="muted">
            {publicGame
              ? publicGameVenueNote(picker.value.venues, sportLabel, locale)
              : createVenueCopy(picker.value, locale, { manyCourts, sport })}
          </Text>
        </>
      )}
      <FieldError message={error} />
    </StepSection>
  );
}

function ListFrame({ children, ...props }: React.ComponentProps<typeof View>) {
  const palette = useTonePalette();
  return (
    <View
      {...props}
      style={{
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: palette.rule,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

function LockedPanel() {
  const palette = useTonePalette();
  const copy = useMessages().mobileCreateGame.venue;
  return (
    <View
      style={{
        minHeight: sizes.touchTarget,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        padding: 18,
        borderRadius: radii.card,
        overflow: "hidden",
      }}
    >
      <Hatch radius={radii.card} />
      <Lock size={sizes.iconRow} color={palette.muted} />
      <Text size="meta" tone="muted" style={{ flex: 1 }}>
        {copy.lockedNote}
      </Text>
    </View>
  );
}

function LoadingRows() {
  const copy = useMessages().mobileCreateGame.venue;
  return (
    <ListFrame
      accessibilityLabel={copy.loading}
      accessibilityState={{ busy: true }}
    >
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <Fragment key={index}>
          {index > 0 ? <Hairline /> : null}
          <View style={{ ...LIST_ROW_PADDING, gap: 6 }}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="40%" height={14} />
          </View>
        </Fragment>
      ))}
    </ListFrame>
  );
}

/** A Club Group's Venue: its Games are played there, so it is shown and not picked. */
function LinkedVenue({
  picker,
  manyCourts,
  sport,
}: {
  picker: CreateVenuePicker;
  manyCourts: boolean;
  sport: Sport;
}) {
  const locale = useLocale();
  const m = useMessages();
  const copy = m.publicGames.venue;
  const venue = picker.venues[0];
  const meta = venue
    ? venue.isPartner
      ? copy.verifiedLocked(venue.city)
      : venue.city
    : null;
  return (
    <>
      {venue ? (
        <LockedRow
          icon={MapPin}
          title={venue.name}
          meta={meta}
          accessibilityLabel={m.mobileCreateGame.venue.linkedA11y(
            venue.name,
            meta ?? "",
          )}
        />
      ) : null}
      <Text size="meta" tone="muted">
        {venue?.archivedAt
          ? createVenueCopy(picker, locale, { manyCourts, sport })
          : copy.belongsToVenue}
      </Text>
    </>
  );
}

type VenueMeta = (venue: CreateVenuePicker["venues"][number]) => string;

function VenueList({
  venues,
  venueId,
  meta,
  onSelect,
}: {
  venues: CreateVenuePicker["venues"];
  venueId: string;
  meta: VenueMeta;
  onSelect: (venueId: string) => void;
}) {
  const copy = useMessages().mobileCreateGame.venue;
  return (
    <ListFrame accessibilityRole="radiogroup" accessibilityLabel={copy.title}>
      {venues.map((venue, index) => (
        <Fragment key={venue.id}>
          {index > 0 ? <Hairline /> : null}
          <ChoiceCard
            role="radio"
            variant="row"
            trailing="check"
            selected={venue.id === venueId}
            title={venue.name}
            description={meta(venue)}
            onPress={() => onSelect(venue.id)}
          />
        </Fragment>
      ))}
    </ListFrame>
  );
}

function VenueSheet({
  visible,
  venues,
  venueId,
  meta,
  initialQuery,
  onSelect,
  onClose,
}: {
  visible: boolean;
  venues: CreateVenuePicker["venues"];
  venueId: string;
  meta: VenueMeta;
  initialQuery?: string;
  onSelect: (venueId: string) => void;
  onClose: () => void;
}) {
  const locale = useLocale();
  const copy = useMessages().mobileCreateGame.venue;
  return (
    <SearchSheet
      visible={visible}
      title={copy.find}
      placeholder={copy.searchPlaceholder}
      listLabel={copy.title}
      initialQuery={initialQuery}
      selectedId={venueId}
      filter={(query) =>
        venues
          .filter((venue) => venueMatchesQuery(venue, query))
          .map((venue) => ({
            id: venue.id,
            title: venue.name,
            description: meta(venue),
          }))
      }
      resultLabel={(query, count) => venueSheetLabel(query, count, locale)}
      emptyMessage={copy.noMatch}
      onPick={onSelect}
      onClose={onClose}
    />
  );
}
