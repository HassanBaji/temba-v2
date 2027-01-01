import { radii, spacing } from "@repo/design-tokens";
import { footballSections } from "@repo/domain/football-hub";
import type { CardSeatPosition } from "@repo/domain/game-card";
import { gamesHubEmptySeats } from "@repo/domain/games-hub-empty-states";
import type { HubGameRow } from "@repo/domain/hub-game-row";
import type { Sport } from "@repo/domain/sport";
import { View } from "react-native";

import {
  FootballGameCard,
  type FootballCardActions,
} from "../games/football-game-card";
import { GameCard, type GameCardActions } from "../games/game-card";
import { hubItems } from "../games/games-model";
import { PublicTab } from "../games/public-listing";
import { SeatPickerSheet } from "../games/seat-picker-sheet";
import { TournamentCard, TournamentMatchCard } from "../games/tournament-cards";
import { TournamentGamesCard } from "../games/tournament-games-cards";
import { useNow } from "../games/use-now";
import { Notice } from "../groups/notice";
import type { Slot } from "../home/home-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Hatch } from "../primitives/hatch";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { ModeHeader } from "./mode-header";

const BODY_TOP = 20;
const LIST_GAP = 12;
const CARD_SKELETON = 220;
const EMPTY_SEAT = 32;

export type RushViewProps = {
  /** The Sport context: the games are already this sport's. */
  sport: Sport;
  canSwitch: boolean;
  games: Slot<HubGameRow[]>;
  pendingGameId: string | null;
  pickerGame: HubGameRow | null;
  onBack: () => void;
  onOpenPicker: (game: HubGameRow | null) => void;
  onOpen: (gameId: string) => void;
  onJoinSeat: (
    gameId: string,
    sideIndex: number,
    position: CardSeatPosition,
  ) => void;
  onJoinWaitlist: (game: HubGameRow) => void;
  onRegister: (gameId: string) => void;
  football: Omit<FootballCardActions, "onOpen" | "onJoinWaitlist">;
  onRetry: () => void;
};

function RushSkeleton() {
  const m = useMessages();
  return (
    <View
      accessible
      accessibilityLabel={m.mobileTournament.games.loading}
      accessibilityState={{ busy: true }}
      style={{ gap: LIST_GAP }}
    >
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} height={CARD_SKELETON} radius={radii.surface} />
      ))}
    </View>
  );
}

/** Rush with no game of the sport: an open game drawn with every seat hatched. */
function RushEmpty({
  sport,
  canSwitch,
}: Pick<RushViewProps, "sport" | "canSwitch">) {
  const m = useMessages();
  return (
    <Surface style={{ gap: spacing.compact }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
      >
        {Array.from({ length: gamesHubEmptySeats(sport) }, (_, index) => (
          <View key={index} style={{ width: EMPTY_SEAT, height: EMPTY_SEAT }}>
            <Hatch radius={radii.sm} />
          </View>
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Text size="title" weight="semibold" accessibilityRole="header">
          {m.maidan.rush.emptyTitle}
        </Text>
        <Text tone="muted">{m.maidan.rush.emptyCopy}</Text>
        {canSwitch ? (
          <Text size="meta" tone="muted">
            {m.sportContext.otherSportMayHave[sport]}
          </Text>
        ) : null}
      </View>
    </Surface>
  );
}

function FootballSectionHead({ title, meta }: { title: string; meta: string }) {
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

/**
 * Rush's games as the Games tab's Public list draws the same rows: football
 * in its sections, padel one card after another.
 */
function RushGames({
  rows,
  ...props
}: RushViewProps & { rows: readonly HubGameRow[] }) {
  const now = useNow();
  const locale = useLocale();
  const actions: GameCardActions = {
    onOpen: props.onOpen,
    onJoinSeat: props.onJoinSeat,
    onPickSeat: props.onOpenPicker,
    onJoinWaitlist: props.onJoinWaitlist,
    onRegister: props.onRegister,
  };
  const footballActions: FootballCardActions = {
    ...props.football,
    onOpen: props.onOpen,
    onJoinWaitlist: props.onJoinWaitlist,
  };
  if (props.sport === "football") {
    return (
      <View style={{ gap: spacing.section }}>
        {footballSections(rows, now, locale).map((section) => (
          <View key={section.key} style={{ gap: LIST_GAP }}>
            <FootballSectionHead title={section.title} meta={section.meta} />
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
              onOpen={() => props.onOpen(item.game.id)}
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

/** Maidan › Play › Rush: the games Temba posts for a player to join on their own. */
export function RushView(props: RushViewProps) {
  const m = useMessages();
  const { games } = props;
  return (
    <View style={{ gap: BODY_TOP }}>
      <ModeHeader
        title={m.maidan.rush.title}
        lead={m.maidan.rush.lead[props.sport]}
        onBack={props.onBack}
      />
      {games.status === "loading" ? (
        <RushSkeleton />
      ) : games.status === "error" ? (
        <Notice
          alert
          title={m.maidan.rush.errorTitle}
          description={games.message}
          onRetry={props.onRetry}
        />
      ) : games.value.length === 0 ? (
        <RushEmpty sport={props.sport} canSwitch={props.canSwitch} />
      ) : (
        <PublicTab>
          <RushGames {...props} rows={games.value} />
        </PublicTab>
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
