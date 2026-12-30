import { spacing } from "@repo/design-tokens";
import { isSport } from "@repo/domain/sport";
import type { SurfaceTone } from "@repo/domain/surface-tone";
import { View } from "react-native";

import { useLightStatusBar } from "../create-game/step-shell";
import type { footballHeroLines } from "@repo/domain/football-board";
import type { GameJoinSettings } from "@repo/domain/game-join-settings";
import { GenderTag } from "../games/gender-tag";
import { JoinSettingsTags } from "../games/join-settings-tags";
import { useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { ScreenHeader } from "../primitives/screen-header";
import { Surface } from "../primitives/surface";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import {
  SeriesHeadingLine,
  type SeriesHeroLineSeries,
} from "../series/series-hero-line";
import { SportCoin } from "../sport-context/sport-coin";
import { ChallengeTag } from "./challenge-tag";
import { HeroTopLine } from "./hero-top-line";

const HERO_PADDING_BOTTOM = 22;
const SEAT_HEIGHT = 24;
const NAV_TO_STATUS_GAP = 24;
const GAMES_FALLBACK = "/games";

function LightStatusBar() {
  useLightStatusBar();
  return null;
}

/** One square per side seat: filled when taken, hatched while open. */
export function SeatBar({ seats, filled }: { seats: number; filled: number }) {
  const palette = useTonePalette();
  const m = useMessages();
  return (
    <View
      accessible
      accessibilityLabel={m.mobileGameDetails.football.seatsTaken(
        Math.min(filled, seats),
        seats,
      )}
      style={{ flexDirection: "row", gap: 3 }}
    >
      {Array.from({ length: seats }, (_, index) => (
        <View key={index} style={{ flex: 1, height: SEAT_HEIGHT }}>
          {index < filled ? (
            <View
              style={{
                flex: 1,
                borderRadius: 3,
                backgroundColor: palette.foreground,
              }}
            />
          ) : (
            <Hatch radius={3} />
          )}
        </View>
      ))}
    </View>
  );
}

/**
 * The full-bleed head of a football Game: status, kick-off time, the day and
 * pitch, then whatever the Game shows next (the pool or the two teams).
 */
export function FootballHero({
  tone,
  lines,
  sport,
  tag,
  series,
  genderTag,
  joinSettings,
  actions,
  children,
}: {
  tone: SurfaceTone;
  lines: ReturnType<typeof footballHeroLines>;
  series?: SeriesHeroLineSeries | null;
  /** The Game's sport: its coin and name are the bar title (ADR-0124). */
  sport?: string | null;
  /**
   * "Challenge" on a Challenge Game, its format moved to the sub line: beside
   * share, or on the status line under a sport bar.
   */
  tag?: string;
  genderTag?: string | null;
  joinSettings?: GameJoinSettings;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const m = useMessages();
  const barSport = isSport(sport) ? sport : null;
  // The centred sport leaves room for the buttons, not for a tag as well.
  const barTag = barSport ? undefined : tag;
  return (
    <Surface
      tone={tone}
      style={{
        paddingTop: spacing.compact,
        paddingBottom: HERO_PADDING_BOTTOM,
        borderRadius: 0,
        borderWidth: 0,
        borderBottomWidth: tone === "paper" ? hairline : 0,
      }}
    >
      {tone === "ink" ? <LightStatusBar /> : null}
      <View style={{ gap: spacing.compact }}>
        <View style={{ gap: NAV_TO_STATUS_GAP }}>
          <ScreenHeader
            nav="back"
            fallback={GAMES_FALLBACK}
            barLeading={
              barSport ? <SportCoin sport={barSport} size="bar" /> : undefined
            }
            barTitle={barSport ? m.common[barSport] : undefined}
            actions={
              barTag ? (
                <>
                  <ChallengeTag label={barTag} />
                  {actions}
                </>
              ) : (
                actions
              )
            }
          />
          <View style={{ gap: 6 }}>
            <HeroTopLine
              left={lines.status}
              right={
                <View
                  style={{
                    flexShrink: 1,
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    columnGap: 8,
                    rowGap: 6,
                  }}
                >
                  {barSport && tag ? <ChallengeTag label={tag} /> : null}
                  <GenderTag genderTag={genderTag} />
                  {joinSettings ? (
                    <JoinSettingsTags game={joinSettings} />
                  ) : null}
                  {!tag && lines.sizeTag ? (
                    <Text size="eyebrow" tone="muted" mono>
                      {lines.sizeTag}
                    </Text>
                  ) : null}
                </View>
              }
            />
            {lines.time ? (
              <View
                accessible
                accessibilityLabel={`${lines.time} ${lines.meridiem ?? ""}`}
                style={{
                  flexDirection: "row",
                  alignItems: "baseline",
                  columnGap: 8,
                }}
              >
                <Text size="heroTime" width="expanded" weight="bold">
                  {lines.time}
                </Text>
                {lines.meridiem ? (
                  <Text size="title" tone="muted">
                    {lines.meridiem}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text size="display" width="expanded" weight="bold">
                {m.mobileGameDetails.hero.timeUnset}
              </Text>
            )}
            <View>
              {lines.dayLine ? (
                <Text size="lead" weight="semibold">
                  {lines.dayLine}
                </Text>
              ) : null}
              {lines.subLine ? (
                <Text size="meta" tone="muted">
                  {lines.subLine}
                </Text>
              ) : null}
            </View>
            <SeriesHeadingLine series={series} />
          </View>
        </View>
        {children}
      </View>
    </Surface>
  );
}
