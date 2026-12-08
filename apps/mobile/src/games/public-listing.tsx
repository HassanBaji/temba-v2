import { sizes, spacing } from "@repo/design-tokens";
import {
  publicListing,
  type PublicListing,
  type PublicListingGame,
} from "@repo/domain/game-audience";
import { Globe, Users } from "lucide-react-native";
import { createContext, useContext } from "react";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Hairline } from "../primitives/hairline";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";

const PublicTabContext = createContext(false);

/** Cards under it say where a Game shown in Public comes from (ADR-0122). */
export function PublicTab({ children }: { children: React.ReactNode }) {
  return (
    <PublicTabContext.Provider value>{children}</PublicTabContext.Provider>
  );
}

/** What a card on the Public tab says about its Game; null on any other tab. */
export function usePublicListing(
  game: PublicListingGame,
): PublicListing | null {
  const locale = useLocale();
  const onPublicTab = useContext(PublicTabContext);
  return onPublicTab ? publicListing(game, locale) : null;
}

/** The card's first line: the Group's name, or Public game. */
export function ListingOrigin({ listing }: { listing: PublicListing }) {
  const palette = useTonePalette();
  const copy = useMessages().publicGames.card;
  const Icon = listing.origin.kind === "group" ? Users : Globe;
  return (
    <View
      accessible
      accessibilityLabel={copy.originA11y(listing.origin.label)}
      style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
    >
      <Icon size={sizes.iconRow} color={palette.foreground} />
      <Text size="meta" weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
        {listing.origin.label}
      </Text>
    </View>
  );
}

/** The card's last line: how a new player gets in, and what that takes or counts toward. */
export function ListingStrip({ listing }: { listing: PublicListing }) {
  return (
    <>
      <Hairline />
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          paddingHorizontal: spacing.surface,
          paddingVertical: 14,
        }}
      >
        <Text size="meta" weight="semibold" style={{ flexShrink: 1 }}>
          {listing.entry}
        </Text>
        <Text
          size="meta"
          tone="muted"
          style={{ flexShrink: 1, textAlign: "right" }}
        >
          {listing.note}
        </Text>
      </View>
    </>
  );
}
