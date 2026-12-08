import { radii, sizes, spacing } from "@repo/design-tokens";
import {
  GAMES_HISTORY_PREVIEW_MARKS,
  gamesHistoryEmptyCopy,
  gamesHistoryPreviewFigures,
  gamesHubEmptyLine,
  gamesHubEmptySeats,
  publicGamesEmptyLine,
} from "@repo/domain/games-hub-empty-states";
import type { Sport } from "@repo/domain/sport";
import { Users } from "lucide-react-native";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { NotSetCell } from "../lib/not-set-cell";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { ResultMark } from "../primitives/result-mark";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";

const SEAT_SIZE = 32;

function MetaRow({ start, end }: { start: string; end: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text size="meta" tone="muted">
        {start}
      </Text>
      <Text size="meta" tone="muted">
        {end}
      </Text>
    </View>
  );
}

type SportEmptyProps = {
  sport: Sport;
  /** A player with both sports is told the other one may have some. */
  canSwitch: boolean;
};

function EmptyHeading({
  title,
  line,
  sport,
  canSwitch,
}: SportEmptyProps & { title: string; line: string }) {
  const m = useMessages().sportContext;
  return (
    <View style={{ gap: 8 }}>
      <Text size="h1" width="expanded" weight="bold" accessibilityRole="header">
        {title}
      </Text>
      <Text tone="muted">{line}</Text>
      {canSwitch ? (
        <Text size="meta" tone="muted">
          {m.otherSportMayHave[sport]}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The Upcoming tab before any Game, in the "Group empty states" language: the
 * next Game drawn as a placeholder card with every seat hatched.
 */
export function UpcomingEmpty({
  sport,
  canSwitch,
  onCreate,
  onFindGroup,
}: SportEmptyProps & {
  onCreate: () => void;
  onFindGroup: () => void;
}) {
  const locale = useLocale();
  const all = useMessages();
  const m = all.mobileTournament.games;
  const colors = useColors();
  return (
    <View style={{ gap: spacing.compact }}>
      <Surface padded={false} style={{ overflow: "hidden" }}>
        <View style={{ padding: spacing.surface, gap: spacing.compact }}>
          <MetaRow start={m.nextGame} end={m.notScheduled} />
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
          >
            {Array.from({ length: gamesHubEmptySeats(sport) }, (_, index) => (
              <View key={index} style={{ width: SEAT_SIZE, height: SEAT_SIZE }}>
                <Hatch radius={radii.sm} />
              </View>
            ))}
          </View>
          <EmptyHeading
            title={all.sportContext.noGamesComingUp[sport]}
            line={gamesHubEmptyLine(sport, locale)}
            sport={sport}
            canSwitch={canSwitch}
          />
        </View>
        <Hairline />
        <View style={{ flexDirection: "row" }}>
          <NotSetCell label={m.when} divided={false} />
          <NotSetCell label={m.where} divided />
        </View>
      </Surface>
      <View style={{ gap: 8 }}>
        <Button label={m.createGame} size="lg" onPress={onCreate} />
        <Button
          label={m.findAGroup}
          size="lg"
          variant="outline"
          icon={<Users size={sizes.iconAction} color={colors.ink} />}
          onPress={onFindGroup}
        />
      </View>
    </View>
  );
}

/**
 * The Public tab with no Public Game to show: an open Game drawn with every
 * seat hatched, and the way to make one.
 */
export function PublicEmpty({
  sport,
  canSwitch,
  onCreate,
}: SportEmptyProps & { onCreate: () => void }) {
  const locale = useLocale();
  const all = useMessages();
  const m = all.mobileTournament.games;
  return (
    <View style={{ gap: spacing.compact }}>
      <Surface padded={false} style={{ overflow: "hidden" }}>
        <View style={{ padding: spacing.surface, gap: spacing.compact }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
          >
            {Array.from({ length: gamesHubEmptySeats(sport) }, (_, index) => (
              <View key={index} style={{ width: SEAT_SIZE, height: SEAT_SIZE }}>
                <Hatch radius={radii.sm} />
              </View>
            ))}
          </View>
          <EmptyHeading
            title={all.sportContext.hubs.noPublicGames[sport]}
            line={publicGamesEmptyLine(sport, locale)}
            sport={sport}
            canSwitch={canSwitch}
          />
        </View>
      </Surface>
      <Button label={m.createGame} size="lg" onPress={onCreate} />
    </View>
  );
}

/**
 * The Played tab before the first result: the recent form drawn with
 * not-played marks and its figures at zero.
 */
export function PlayedEmpty({ sport, canSwitch }: SportEmptyProps) {
  const locale = useLocale();
  const all = useMessages();
  const m = all.mobileTournament.games;
  const colors = useColors();
  return (
    <Surface padded={false} style={{ overflow: "hidden" }}>
      <View style={{ padding: spacing.surface, gap: spacing.compact }}>
        <MetaRow start={m.recentForm} end={m.noResultsYet} />
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", gap: 6 }}
        >
          {Array.from({ length: GAMES_HISTORY_PREVIEW_MARKS }, (_, index) => (
            <ResultMark
              key={index}
              variant="not-played"
              size={SEAT_SIZE}
              decorative
            />
          ))}
        </View>
        <EmptyHeading
          title={all.sportContext.noGamesPlayed[sport]}
          line={gamesHistoryEmptyCopy(locale)}
          sport={sport}
          canSwitch={canSwitch}
        />
      </View>
      <Hairline />
      <View style={{ flexDirection: "row" }}>
        {gamesHistoryPreviewFigures(locale).map((label, index) => (
          <View
            key={label}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 4,
              paddingVertical: 16,
              borderStartWidth: index > 0 ? hairline : 0,
              borderStartColor: colors.rule,
            }}
          >
            <Text size="title" width="expanded" weight="bold" tone="muted">
              0
            </Text>
            <Text size="eyebrow" tone="muted" mono uppercase>
              {label}
            </Text>
          </View>
        ))}
      </View>
    </Surface>
  );
}
