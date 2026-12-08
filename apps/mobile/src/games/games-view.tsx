import { radii, sizes, spacing, type Palette } from "@repo/design-tokens";
import type { CardSeatPosition } from "@repo/domain/game-card";
import type { HubGameRow, HubHistoryRow } from "@repo/domain/hub-game-row";
import { Plus } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { hairline } from "../primitives/hairline-width";
import { HeaderIconButton, ScreenHeader } from "../primitives/screen-header";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import type { Slot } from "../home/home-model";
import { SportGlyph } from "../lib/sport-glyph";
import { useColors } from "../theme/theme-provider";
import {
  FootballGameCard,
  type FootballCardActions,
} from "./football-game-card";
import { GameCard, type GameCardActions } from "./game-card";
import {
  filterBySport,
  footballSections,
  sportFilters,
  type SportFilter,
} from "@repo/domain/football-hub";
import { hubItems, tabCount, type GamesTab } from "./games-model";
import { PlayedEmpty, PublicEmpty, UpcomingEmpty } from "./games-empty";
import { HistoryCard } from "./history-card";
import { KingPlayedCard } from "./king-played-card";
import { SeatPickerSheet } from "./seat-picker-sheet";
import { PublicTab } from "./public-listing";
import { TournamentCard, TournamentMatchCard } from "./tournament-cards";
import {
  TournamentGamesCard,
  TournamentPlayedCard,
} from "./tournament-games-cards";
import { isTournamentGamesCardRow } from "@repo/domain/tournament-games-card";
import { useNow } from "./use-now";

const LIST_GAP = 12;

export type GamesViewProps = {
  tab: GamesTab;
  onTabChange: (tab: GamesTab) => void;
  myGames: Slot<HubGameRow[]>;
  publicGames: Slot<HubGameRow[]>;
  history: Slot<HubHistoryRow[]>;
  historyHasMore: boolean;
  historyLoadingMore: boolean;
  historyLoadMoreFailed?: string | null;
  pendingGameId: string | null;
  pickerGame: HubGameRow | null;
  onOpenPicker: (game: HubGameRow | null) => void;
  onOpen: (gameId: string) => void;
  /** A Played card's Add photos: the Game with the Add photos sheet up. */
  onAddPhotos?: (gameId: string) => void;
  onJoinSeat: (
    gameId: string,
    sideIndex: number,
    position: CardSeatPosition,
  ) => void;
  onJoinWaitlist: (game: HubGameRow) => void;
  onRegister: (gameId: string) => void;
  sportFilter: SportFilter;
  onSportFilterChange: (filter: SportFilter) => void;
  football: Omit<FootballCardActions, "onOpen" | "onJoinWaitlist">;
  onLoadMore: () => void;
  onCreate: () => void;
  onFindGroup: () => void;
  onRetry: () => void;
};

function Failure({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const m = useMessages();
  return (
    <Surface accessibilityRole="alert" style={{ gap: 8 }}>
      <Text size="lead" weight="semibold">
        {m.mobileTournament.games.couldNotLoad}
      </Text>
      <Text size="meta" tone="muted">
        {message}
      </Text>
      <View style={{ flexDirection: "row", marginTop: 4 }}>
        <Button label={m.common.tryAgain} variant="outline" onPress={onRetry} />
      </View>
    </Surface>
  );
}

function ListSkeleton() {
  const m = useMessages().mobileTournament.games;
  return (
    <View style={{ gap: LIST_GAP }} accessibilityLabel={m.loading}>
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} height={220} radius={16} />
      ))}
    </View>
  );
}

function segmentBarStyle(colors: Palette) {
  return {
    flexDirection: "row",
    borderRadius: radii.lg,
    borderWidth: hairline,
    borderColor: colors.rule,
    overflow: "hidden",
  } as const;
}

function Segment({
  role,
  selected,
  first,
  onPress,
  children,
}: {
  role: "tab" | "radio";
  selected: boolean;
  first: boolean;
  onPress: () => void;
  children: (color: string) => React.ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === "tab" ? { selected } : { checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: sizes.touchTarget,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        backgroundColor: selected ? colors.control : colors.paper,
        borderStartWidth: first ? 0 : hairline,
        borderStartColor: colors.rule,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {children(selected ? colors.onControl : colors.muted)}
    </Pressable>
  );
}

function TabButtons({
  tab,
  onTabChange,
  myGamesCount,
  publicCount,
  historyCount,
}: {
  tab: GamesTab;
  onTabChange: (tab: GamesTab) => void;
  myGamesCount: number | null;
  publicCount: number | null;
  historyCount: number | null;
}) {
  const m = useMessages().mobileTournament.games;
  const colors = useColors();
  const tabs = [
    { key: "my-games", label: m.upcomingTab, count: myGamesCount },
    { key: "public", label: m.publicTab, count: publicCount },
    { key: "history", label: m.playedTab, count: historyCount },
  ] as const;
  return (
    <View accessibilityRole="tablist" style={segmentBarStyle(colors)}>
      {tabs.map((entry, index) => {
        const selected = entry.key === tab;
        return (
          <Segment
            key={entry.key}
            role="tab"
            selected={selected}
            first={index === 0}
            onPress={() => onTabChange(entry.key)}
          >
            {(color) => (
              <>
                <Text
                  weight={selected ? "semibold" : "regular"}
                  style={{ color }}
                >
                  {entry.label}
                </Text>
                {entry.count ? (
                  <Text style={{ color }}>{entry.count}</Text>
                ) : null}
              </>
            )}
          </Segment>
        );
      })}
    </View>
  );
}

function SportFilterRow({
  filter,
  onChange,
}: {
  filter: SportFilter;
  onChange: (filter: SportFilter) => void;
}) {
  const locale = useLocale();
  const m = useMessages().mobileTournament.games;
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={m.sport}
      style={segmentBarStyle(colors)}
    >
      {sportFilters(locale).map((entry, index) => {
        const selected = entry.key === filter;
        return (
          <Segment
            key={entry.key}
            role="radio"
            selected={selected}
            first={index === 0}
            onPress={() => onChange(entry.key)}
          >
            {(color) => (
              <>
                <SportGlyph sport={entry.key} color={color} size={18} />
                <Text
                  weight={selected ? "semibold" : "regular"}
                  style={{ color }}
                >
                  {entry.label}
                </Text>
              </>
            )}
          </Segment>
        );
      })}
    </View>
  );
}

function SectionHead({ title, meta }: { title: string; meta: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
      <Text size="title" weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      <Text size="meta" tone="muted">
        {meta}
      </Text>
    </View>
  );
}

export function GamesView(props: GamesViewProps) {
  const { tab, myGames, publicGames, history } = props;
  const m = useMessages();
  const actions: GameCardActions = {
    onOpen: props.onOpen,
    onJoinSeat: props.onJoinSeat,
    onJoinWaitlist: props.onJoinWaitlist,
    onRegister: props.onRegister,
  };
  const myGamesCount =
    myGames.status === "ready" ? tabCount(myGames.value.length) : null;
  const publicCount =
    publicGames.status === "ready" ? tabCount(publicGames.value.length) : null;
  const historyCount =
    history.status === "ready" && !props.historyHasMore
      ? tabCount(history.value.length)
      : null;

  return (
    <View style={{ gap: spacing.compact }}>
      <ScreenHeader
        title={m.common.games}
        actions={
          <HeaderIconButton
            icon={Plus}
            accessibilityLabel={m.mobileTournament.games.createGame}
            onPress={props.onCreate}
          />
        }
      />
      <TabButtons
        tab={tab}
        onTabChange={props.onTabChange}
        myGamesCount={myGamesCount}
        publicCount={publicCount}
        historyCount={historyCount}
      />
      {tab !== "history" ? (
        <SportFilterRow
          filter={props.sportFilter}
          onChange={props.onSportFilterChange}
        />
      ) : null}
      {tab === "my-games" ? (
        <HubGamesList
          {...props}
          games={myGames}
          actions={actions}
          empty={
            <UpcomingEmpty
              sportFilter={props.sportFilter}
              onCreate={props.onCreate}
              onFindGroup={props.onFindGroup}
            />
          }
        />
      ) : tab === "public" ? (
        <PublicTab>
          <HubGamesList
            {...props}
            games={publicGames}
            actions={actions}
            empty={
              <PublicEmpty
                sportFilter={props.sportFilter}
                onCreate={props.onCreate}
              />
            }
          />
        </PublicTab>
      ) : (
        <HistoryList {...props} />
      )}
      <SeatPickerSheet
        game={props.pickerGame}
        pending={props.pendingGameId != null}
        onClose={() => props.onOpenPicker(null)}
        onPick={(gameId, sideIndex, position) => {
          props.onOpenPicker(null);
          props.onJoinSeat(gameId, sideIndex, position);
        }}
      />
    </View>
  );
}

function HubGamesList(
  props: GamesViewProps & {
    games: Slot<HubGameRow[]>;
    actions: GameCardActions;
    empty: React.ReactNode;
  },
) {
  const { games, actions } = props;
  const now = useNow();
  const locale = useLocale();
  const footballActions: FootballCardActions = {
    ...props.football,
    onOpen: actions.onOpen,
    onJoinWaitlist: actions.onJoinWaitlist,
  };
  if (games.status === "loading") {
    return <ListSkeleton />;
  }
  if (games.status === "error") {
    return <Failure message={games.message} onRetry={props.onRetry} />;
  }
  const rows = filterBySport(games.value, props.sportFilter);
  if (rows.length === 0) {
    return props.empty;
  }
  if (props.sportFilter === "football") {
    return (
      <View style={{ gap: spacing.section }}>
        {footballSections(rows, now, locale).map((section) => (
          <View key={section.key} style={{ gap: LIST_GAP }}>
            <SectionHead title={section.title} meta={section.meta} />
            {section.rows.map((game) => (
              <FootballGameCard
                key={game.id}
                game={game}
                pending={props.pendingGameId === game.id}
                actions={footballActions}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ gap: LIST_GAP }}>
      {hubItems(rows).map((item, index) => {
        const pending = props.pendingGameId === item.game.id;
        if (item.kind === "my-tournament") {
          return (
            <TournamentGamesCard
              key={item.key}
              game={item.game}
              lifted={index === 0}
              onOpen={() => actions.onOpen(item.game.id)}
            />
          );
        }
        if (item.kind === "football") {
          return (
            <FootballGameCard
              key={item.key}
              game={item.game}
              pending={pending}
              actions={footballActions}
            />
          );
        }
        if (item.kind === "match") {
          return (
            <TournamentMatchCard
              key={item.key}
              game={item.game}
              actions={actions}
            />
          );
        }
        if (item.kind === "tournament") {
          return (
            <TournamentCard
              key={item.key}
              game={item.game}
              pending={pending}
              actions={actions}
              onPickSeat={props.onOpenPicker}
            />
          );
        }
        return (
          <GameCard
            key={item.key}
            item={item}
            pending={pending}
            actions={actions}
          />
        );
      })}
    </View>
  );
}

function HistoryList(props: GamesViewProps) {
  const { history } = props;
  const m = useMessages().mobileTournament.games;
  if (history.status === "loading") {
    return <ListSkeleton />;
  }
  if (history.status === "error") {
    return <Failure message={history.message} onRetry={props.onRetry} />;
  }
  if (history.value.length === 0) {
    return <PlayedEmpty />;
  }
  return (
    <View style={{ gap: LIST_GAP }}>
      {history.value.map((row) =>
        row.kingOfTheCourt ? (
          <KingPlayedCard
            key={row.matchId}
            row={{ ...row, kingOfTheCourt: row.kingOfTheCourt }}
            onOpen={() => props.onOpen(row.id)}
          />
        ) : isTournamentGamesCardRow(row) ? (
          <TournamentPlayedCard
            key={row.matchId}
            row={{ ...row, myTournament: row.myTournament }}
            onOpen={() => props.onOpen(row.id)}
          />
        ) : (
          <HistoryCard
            key={row.matchId}
            row={row}
            onOpen={props.onOpen}
            onAddPhotos={props.onAddPhotos}
          />
        ),
      )}
      {props.historyLoadMoreFailed ? (
        <Failure
          message={props.historyLoadMoreFailed}
          onRetry={props.onLoadMore}
        />
      ) : props.historyHasMore ? (
        <View style={{ alignItems: "center" }}>
          <Button
            label={m.loadMore}
            variant="outline"
            pending={props.historyLoadingMore}
            onPress={props.onLoadMore}
          />
        </View>
      ) : null}
    </View>
  );
}
