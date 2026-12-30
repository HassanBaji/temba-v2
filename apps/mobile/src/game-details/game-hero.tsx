import { radii, spacing } from "@repo/design-tokens";
import type { FriendlyGameHeroModel } from "@repo/domain/friendly-game-hero";
import type { CourtFigure } from "@repo/domain/friendly-game-court";
import type { GameJoinSettings } from "@repo/domain/game-join-settings";
import { isSport } from "@repo/domain/sport";
import { MoreVertical, Navigation, Share } from "lucide-react-native";
import { View } from "react-native";

import { useLightStatusBar } from "../create-game/step-shell";
import { GenderTag } from "../games/gender-tag";
import {
  hasJoinSettingsTags,
  JoinSettingsTags,
} from "../games/join-settings-tags";
import { useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { hairline } from "../primitives/hairline-width";
import { ResultMark } from "../primitives/result-mark";
import { HeaderIconButton, ScreenHeader } from "../primitives/screen-header";
import { Surface } from "../primitives/surface";
import { useTonePalette } from "../primitives/surface-context";
import { ScoreLine } from "../primitives/score-pair";
import { Text } from "../primitives/text";
import {
  SeriesHeroLine,
  type SeriesHeroLineSeries,
} from "../series/series-hero-line";
import { SportCoin } from "../sport-context/sport-coin";
import { ChallengeTag } from "./challenge-tag";
import { FigurePair } from "./figure-pair";
import { HeroTopLine } from "./hero-top-line";

const HERO_PADDING_BOTTOM = 22;
const HERO_GAP = 14;
const GAMES_FALLBACK = "/games";

export type GameHeroPlace = {
  name: string | null;
  line: string | null;
  onDirections: (() => void) | null;
};

function LightStatusBar() {
  useLightStatusBar();
  return null;
}

/** The countdown tag: outlined while the Game is ahead, solid once it has started. */
function StatusPill({ label, solid }: { label: string; solid: boolean }) {
  const palette = useTonePalette();
  return (
    <View
      style={{
        borderRadius: radii.surface,
        paddingVertical: 3,
        paddingHorizontal: 9,
        borderWidth: hairline,
        borderColor: solid ? palette.foreground : palette.rule,
        backgroundColor: solid ? palette.foreground : "transparent",
      }}
    >
      <Text
        size="eyebrow"
        weight={solid ? "semibold" : "regular"}
        style={{ color: solid ? palette.background : palette.foreground }}
      >
        {label}
      </Text>
    </View>
  );
}

function PlaceRow({ place }: { place: GameHeroPlace }) {
  const m = useMessages();
  const palette = useTonePalette();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {place.name ? (
          <Text weight="semibold" numberOfLines={1}>
            {place.name}
          </Text>
        ) : null}
        {place.line ? (
          <Text size="meta" tone="muted" numberOfLines={1}>
            {place.line}
          </Text>
        ) : null}
      </View>
      {place.onDirections ? (
        <Button
          label={m.mobileGameDetails.hero.directions}
          accessibilityLabel={
            place.name
              ? m.mobileGameDetails.hero.directionsTo(place.name)
              : m.mobileGameDetails.hero.directions
          }
          variant="outline-inverse"
          size="sm"
          icon={<Navigation size={14} color={palette.foreground} />}
          onPress={place.onDirections}
        />
      ) : null}
    </View>
  );
}

function Figures({ figures }: { figures: CourtFigure[] }) {
  const palette = useTonePalette();
  return (
    <View
      style={{
        borderTopWidth: hairline,
        borderTopColor: palette.rule,
        paddingTop: 16,
      }}
    >
      <FigurePair figures={figures} />
    </View>
  );
}

/**
 * The full-bleed head of Game details: back and the Game's actions, when it
 * is, where, and how full the court is.
 */
export function GameHero({
  model,
  place,
  figures,
  series,
  sport,
  tag,
  genderTag,
  joinSettings,
  onShare,
  onMore,
}: {
  model: FriendlyGameHeroModel;
  place: GameHeroPlace | null;
  figures: CourtFigure[];
  series?: SeriesHeroLineSeries | null;
  /** The Game's sport: its coin and name are the bar title (ADR-0124). */
  sport?: string | null;
  /**
   * "Challenge" on a Challenge Game: beside share, or on the hero's first
   * line under a sport bar.
   */
  tag?: string;
  genderTag?: string | null;
  joinSettings?: GameJoinSettings;
  onShare?: () => void;
  onMore?: () => void;
}) {
  const m = useMessages();
  const barSport = isSport(sport) ? sport : null;
  // The centred sport leaves room for the two buttons, not for a tag as well.
  const barTag = barSport ? undefined : tag;
  return (
    <Surface
      tone={model.tone}
      style={{
        paddingTop: spacing.compact,
        paddingBottom: HERO_PADDING_BOTTOM,
        borderRadius: 0,
        borderWidth: 0,
        borderBottomWidth: model.tone === "paper" ? hairline : 0,
      }}
    >
      {model.tone === "ink" ? <LightStatusBar /> : null}
      <View style={{ gap: HERO_GAP }}>
        <ScreenHeader
          nav="back"
          fallback={GAMES_FALLBACK}
          barLeading={
            barSport ? <SportCoin sport={barSport} size="bar" /> : undefined
          }
          barTitle={barSport ? m.common[barSport] : undefined}
          actions={
            barTag || onShare || onMore ? (
              <>
                {barTag ? <ChallengeTag label={barTag} /> : null}
                {onShare ? (
                  <HeaderIconButton
                    framed
                    icon={Share}
                    accessibilityLabel={m.mobileGameDetails.hero.shareGame}
                    onPress={onShare}
                  />
                ) : null}
                {onMore ? (
                  <HeaderIconButton
                    framed
                    icon={MoreVertical}
                    accessibilityLabel={m.mobileGameDetails.hero.gameActions}
                    onPress={onMore}
                  />
                ) : null}
              </>
            ) : undefined
          }
        />
        <HeroBody
          model={model}
          tag={barSport ? tag : undefined}
          genderTag={genderTag}
          joinSettings={joinSettings}
        />
        {model.kind !== "final" && place && (place.name || place.line) ? (
          <PlaceRow place={place} />
        ) : null}
        {model.kind !== "final" && series ? (
          <SeriesHeroLine series={series} />
        ) : null}
        {model.kind !== "final" ? <Figures figures={figures} /> : null}
      </View>
    </Surface>
  );
}

function HeroBody({
  model,
  tag,
  genderTag,
  joinSettings,
}: {
  model: FriendlyGameHeroModel;
  tag?: string;
  genderTag?: string | null;
  joinSettings?: GameJoinSettings;
}) {
  const m = useMessages();
  const challengeTag = tag ? <ChallengeTag label={tag} /> : null;
  if (model.kind === "time_unset") {
    return (
      <HeroTopLine
        left={m.mobileGameDetails.hero.timeUnset}
        right={challengeTag}
      />
    );
  }

  if (model.kind === "final") {
    return (
      <View style={{ gap: 12 }}>
        <HeroTopLine
          left={model.dateLabel}
          right={
            <>
              {challengeTag}
              <Text size="meta" tone="muted">
                {model.tag}
              </Text>
            </>
          }
        />
        {model.verdict && model.verdictWord ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <ResultMark variant={model.verdict} size={32} decorative />
            <Text size="h1Lg" width="expanded" weight="bold">
              {model.verdictWord}
            </Text>
          </View>
        ) : null}
        {model.setLine ? (
          <ScoreLine score={model.setLine} size="meta" tone="muted" />
        ) : null}
        <View>
          {model.venueName ? (
            <Text size="lead" weight="semibold">
              {model.venueName}
            </Text>
          ) : null}
          <Text size="meta" tone="muted">
            {model.courtClockLine}
          </Text>
          {model.venueCity ? (
            <Text size="meta" tone="muted">
              {model.venueCity}
            </Text>
          ) : null}
        </View>
        <FigurePair figures={model.figures} />
      </View>
    );
  }

  return (
    <View style={{ gap: HERO_GAP }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          size="meta"
          tone="muted"
          numberOfLines={1}
          style={{ flexShrink: 1 }}
        >
          {model.leftLabel}
        </Text>
        {model.statusLabel ? (
          <StatusPill
            label={model.statusLabel}
            solid={model.phase !== "upcoming"}
          />
        ) : null}
        {challengeTag ||
        genderTag ||
        (joinSettings && hasJoinSettingsTags(joinSettings)) ? (
          <View
            style={{
              marginStart: "auto",
              flexShrink: 1,
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "flex-end",
              gap: 6,
            }}
          >
            {challengeTag}
            <GenderTag genderTag={genderTag} />
            {joinSettings ? <JoinSettingsTags game={joinSettings} /> : null}
          </View>
        ) : null}
      </View>
      {model.partnerName ? (
        <View style={{ gap: 8 }}>
          <Text size="display" width="expanded" weight="bold">
            {m.mobileGameDetails.hero.youAnd(model.partnerName)}
          </Text>
          <Text size="lead">{model.dateLine}</Text>
        </View>
      ) : (
        <View
          accessible
          accessibilityLabel={m.mobileGameDetails.hero.kickoff(
            model.kickoffTime,
            model.trailer,
          )}
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "baseline",
            columnGap: 10,
          }}
        >
          <Text size="heroTime" width="expanded" weight="bold">
            {model.kickoffTime}
          </Text>
          <Text size="title" tone="muted">
            {model.trailer}
          </Text>
        </View>
      )}
    </View>
  );
}
