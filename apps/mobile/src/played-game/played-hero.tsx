import { radii, spacing } from "@repo/design-tokens";
import {
  playedTagLabel,
  type PlayedResultLine,
  type PlayedYouLine,
} from "@repo/domain/played-game";
import { isSport } from "@repo/domain/sport";
import { MoreVertical, Share } from "lucide-react-native";
import { View } from "react-native";

import { useLightStatusBar } from "../create-game/step-shell";
import { HeroTopLine } from "../game-details/hero-top-line";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Avatar } from "../primitives/avatar";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { ResultMark } from "../primitives/result-mark";
import { HeaderIconButton, ScreenHeader } from "../primitives/screen-header";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import {
  SeriesHeroLine,
  type SeriesHeroLineSeries,
} from "../series/series-hero-line";
import { SportCoin } from "../sport-context/sport-coin";
import { useColors } from "../theme/theme-provider";

const HERO_PADDING_BOTTOM = 22;
const NAV_TO_DATE_GAP = 24;
const GAMES_FALLBACK = "/games";

function LightStatusBar() {
  useLightStatusBar();
  return null;
}

/** A small mono tag: solid for a win, outlined otherwise. */
function Pill({ label, solid = false }: { label: string; solid?: boolean }) {
  const colors = useColors();
  return (
    <View
      style={{
        borderRadius: radii.slot + 1,
        paddingVertical: 5,
        paddingHorizontal: 8,
        borderWidth: hairline,
        borderColor: solid ? colors.onFocus : colors.muted,
        backgroundColor: solid ? colors.onFocus : "transparent",
      }}
    >
      <Text
        size="eyebrow"
        mono
        style={{ color: solid ? colors.focus : colors.onFocus }}
      >
        {label}
      </Text>
    </View>
  );
}

export type PlayedHeroProps = {
  dateLine: string;
  tag: string | null;
  result: PlayedResultLine;
  venueLine: string | null;
  whenLine: string | null;
  you: PlayedYouLine | null;
  avatar: { name: string; image: string | null } | null;
  /** The Game's Series and Edition, under where it was played. */
  series?: SeriesHeroLineSeries | null;
  /** The Game's sport: its coin and name are the bar title (ADR-0124). */
  sport?: string | null;
  onShare: () => void;
  onMore?: () => void;
  /** Under everything else on black: the MVP row while there is one. */
  footer?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * The black head of a played Game: the result leads, then where it was and
 * your own line. Join and leave are gone; share and the organizer's menu
 * take their place.
 */
export function PlayedHero({
  dateLine,
  tag,
  result,
  venueLine,
  whenLine,
  you,
  avatar,
  series,
  sport,
  onShare,
  onMore,
  footer,
  children,
}: PlayedHeroProps) {
  const colors = useColors();
  const locale = useLocale();
  const m = useMessages();
  const barSport = isSport(sport) ? sport : null;
  return (
    <Surface
      tone="ink"
      style={{
        paddingTop: spacing.compact,
        paddingBottom: HERO_PADDING_BOTTOM,
        borderRadius: 0,
        borderWidth: 0,
      }}
    >
      <LightStatusBar />
      <View style={{ gap: 16 }}>
        <View style={{ gap: NAV_TO_DATE_GAP }}>
          <ScreenHeader
            nav="back"
            fallback={GAMES_FALLBACK}
            barLeading={
              barSport ? <SportCoin sport={barSport} size="bar" /> : undefined
            }
            barTitle={barSport ? m.common[barSport] : undefined}
            actions={
              <>
                <HeaderIconButton
                  framed
                  icon={Share}
                  accessibilityLabel={m.game.cta.shareResult}
                  onPress={onShare}
                />
                {onMore ? (
                  <HeaderIconButton
                    framed
                    icon={MoreVertical}
                    accessibilityLabel={m.common.more}
                    onPress={onMore}
                  />
                ) : null}
              </>
            }
          />
          <HeroTopLine
            left={dateLine}
            right={
              tag ? (
                <Text size="eyebrow" tone="muted" mono>
                  {tag}
                </Text>
              ) : null
            }
          />
        </View>

        {children}

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {result.hasWinner ? (
            <ResultMark variant="won" size={16} decorative />
          ) : null}
          <Text
            weight="semibold"
            numberOfLines={2}
            style={{ flex: 1, minWidth: 0 }}
          >
            {result.line}
          </Text>
          <View
            style={{
              borderRadius: radii.slot + 1,
              paddingVertical: 4,
              paddingHorizontal: 7,
              borderWidth: hairline,
              borderColor: colors.dimrule,
            }}
          >
            <Text size="eyebrow" tone="muted" mono>
              {m.mobilePlayer.played.confirmed}
            </Text>
          </View>
        </View>

        {venueLine || whenLine ? (
          <View style={{ marginTop: 6 }}>
            {venueLine ? <Text size="lead">{venueLine}</Text> : null}
            {whenLine ? (
              <Text size="meta" tone="muted">
                {whenLine}
              </Text>
            ) : null}
          </View>
        ) : null}

        {series ? <SeriesHeroLine series={series} /> : null}

        {you ? (
          <View style={{ gap: 16, marginTop: 6 }}>
            <Hairline />
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              {avatar ? (
                <Avatar name={avatar.name} uri={avatar.image} size="lg" />
              ) : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text weight="semibold" numberOfLines={1}>
                  {you.line}
                </Text>
                <Text size="meta" tone="muted" numberOfLines={2}>
                  {you.ratingLine}
                </Text>
                {you.proveItLine ? (
                  <Text size="meta" tone="muted">
                    {you.proveItLine}
                  </Text>
                ) : null}
                {you.lowerBandLine ? (
                  <Text size="meta" tone="muted">
                    {you.lowerBandLine}
                  </Text>
                ) : null}
                {you.heldAtLine ? (
                  <Text size="meta" tone="muted">
                    {you.heldAtLine}
                  </Text>
                ) : null}
              </View>
              <Pill label={playedTagLabel(you.tag, locale)} solid={you.won} />
            </View>
          </View>
        ) : null}

        {footer}
      </View>
    </Surface>
  );
}
