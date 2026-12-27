import { gamePaymentsTracked } from "@repo/domain/game-payments";
import { isPublicGame } from "@repo/domain/game-rating-scope";
import {
  friendlyGameDetailsPlan,
  type FriendlyGameDetails,
} from "@repo/domain/friendly-game-details";
import { friendlyGameCtaCopy } from "@repo/domain/friendly-game-actions";
import {
  courtPositionLabel,
  courtSpotsLabel,
  scoreLeadLine,
} from "@repo/domain/friendly-game-court";
import {
  vacantJoinSeats,
  type FriendlyGameJoinSeat,
} from "@repo/domain/friendly-game-cta";
import { editTeamsSpotLabel } from "@repo/domain/edit-teams";
import type { FriendlyGameOrganizerPlan } from "@repo/domain/friendly-game-organizer";
import type { OrganizerRequest } from "@repo/domain/game-requests";
import {
  friendlyGameVacantSeatAction,
  friendlyGameVacantSeatLabel,
} from "@repo/domain/friendly-game-players";
import {
  friendlyGameHeroInput,
  friendlyGameHeroModel,
} from "@repo/domain/friendly-game-hero";
import { ratingScopeOf } from "@repo/domain/game-rating-impact";
import { formatGameSideLabel } from "@repo/domain/game-side-label";
import { levelRangeRequestCard } from "@repo/domain/level-range-request";
import type { PlayedRow } from "@repo/domain/played-game";
import type { Locale } from "@repo/i18n/locale";
import type { Messages } from "@repo/i18n/messages";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { SeriesFactRows } from "../series/series-fact-rows";
import type { SeriesHeroLineSeries } from "../series/series-hero-line";
import { BookedCard } from "./booked-card";
import {
  BottomBar,
  ScoreReviewBar,
  type BottomBarHandlers,
  type BottomBarLines,
} from "./bottom-bar";
import type { setsToSave } from "./details-model";
import { JoinNoticeCard } from "./join-notice-card";
import { PublicDoorBar, PublicDoorCard } from "./public-door";
import { LevelRequestCard } from "./level-request-card";
import { LineupCard, type OpenSeatAction } from "./lineup-card";
import { GamePaymentsSection } from "../game-payments/game-payments-section";
import {
  OrganizerCard,
  RequestsSection,
  type OrganizerHandlers,
} from "./organizer-card";
import type { RequestDecisions } from "./use-request-decisions";
import { RatingImpactCard, RatingScopeCard } from "./rating-impact-card";
import { ScoreCard } from "./score-card";
import type { ScoreReview } from "./use-score-review";

const SECTION_GAP = 16;

export type DetailsHandlers = {
  movePending: boolean;
  scorePending: boolean;
  confirmPending: boolean;
  stampPending?: boolean;
  levelRequestPending: boolean;
  onMove: (sideIndex: number, position: "left" | "right") => void;
  onJoinSeat: (seat: FriendlyGameJoinSeat) => void;
  onAddPlayerAt?: (seat: FriendlyGameJoinSeat) => void;
  /** An Organizer who could also take the spot picks: add a player, or themselves. */
  onChooseOpenSpot?: (seat: FriendlyGameJoinSeat, own: "move" | "join") => void;
  onInvite?: () => void;
  onPressPlayer?: (row: PlayedRow) => void;
  onSaveSets: (payloads: ReturnType<typeof setsToSave>) => void;
  onConfirm: () => void;
  onStamp?: () => void;
  onRequestLevel: () => void;
};

export type DetailsOrganizer = {
  plan: FriendlyGameOrganizerPlan;
  handlers: OrganizerHandlers;
};

function openSeatActionFor(
  game: FriendlyGameDetails,
  handlers: DetailsHandlers,
  messages: Messages,
  locale: Locale,
) {
  const action = friendlyGameVacantSeatAction({
    cancelled: game.cancelledAt != null,
    canMove: game.canMove,
    canRegister: game.canRegister,
    canPickSeat: false,
    canWaitlist: false,
  });
  return (
    sideIndex: number,
    position: "left" | "right",
  ): OpenSeatAction | null => {
    const sideLabel = formatGameSideLabel("friendly_game", sideIndex, locale);
    const positionLabel = courtPositionLabel(position, locale);
    const seat = { sideIndex, position };
    const chooseOpenSpot = handlers.onChooseOpenSpot;
    if ((action === "move" || action === "join") && chooseOpenSpot) {
      return {
        accessibilityLabel: messages.editTeams.openSpot.title(
          editTeamsSpotLabel("friendly_game", seat, locale),
        ),
        onPress: () => chooseOpenSpot(seat, action),
      };
    }
    if (action === "move" || action === "join") {
      return {
        accessibilityLabel:
          friendlyGameVacantSeatLabel(
            action,
            sideLabel,
            positionLabel,
            locale,
          ) ?? positionLabel,
        onPress: () =>
          action === "move"
            ? handlers.onMove(sideIndex, position)
            : handlers.onJoinSeat(seat),
      };
    }
    const addPlayerAt = handlers.onAddPlayerAt;
    return addPlayerAt
      ? {
          accessibilityLabel: messages.mobileGameDetails.lineup.addPlayerTo(
            sideLabel,
            positionLabel,
          ),
          onPress: () => addPlayerAt(seat),
        }
      : null;
  };
}

export function GameDetailsContent({
  game,
  series = null,
  handlers,
  organizer = null,
  playerRequests = null,
  review = null,
}: {
  game: FriendlyGameDetails;
  series?: SeriesHeroLineSeries | null;
  handlers: DetailsHandlers;
  organizer?: DetailsOrganizer | null;
  /** The Game join requests a registered player votes on (ADR-0127). */
  playerRequests?: {
    requests: readonly OrganizerRequest[];
    decisions: RequestDecisions;
  } | null;
  review?: ScoreReview | null;
}) {
  const m = useMessages();
  const locale = useLocale();
  const plan = friendlyGameDetailsPlan(game);
  const levelCard = levelRangeRequestCard(game, locale);
  const { phase } = game;
  const { firstMatch } = plan;
  const live = phase && phase !== "cancelled" ? phase : null;
  const vacantSeatCount = vacantJoinSeats(game.sides).length;
  const canInvite = handlers.onInvite != null && vacantSeatCount > 0;
  const addsPlayers = handlers.onAddPlayerAt != null && vacantSeatCount > 0;

  return (
    <View style={{ gap: SECTION_GAP }}>
      {game.cancelledAt ? (
        <Surface accessibilityRole="alert">
          <Text size="title" weight="semibold">
            {m.mobileGameDetails.cancelledTitle}
          </Text>
        </Surface>
      ) : null}
      {organizer?.plan.showRequests ? (
        <RequestsSection
          gameId={game.id}
          groupName={game.groupName}
          viewerDecides
          requests={organizer.plan.requests}
          decisions={organizer.handlers}
          game={game}
        />
      ) : playerRequests ? (
        <RequestsSection
          gameId={game.id}
          groupName={game.groupName}
          viewerDecides={false}
          requests={playerRequests.requests}
          decisions={playerRequests.decisions}
        />
      ) : null}
      {game.booking ? (
        <BookedCard booking={game.booking} ratingScope={ratingScopeOf(game)} />
      ) : (
        <RatingScopeCard
          scope={ratingScopeOf(game)}
          sport={game.sport}
          publicGame={isPublicGame(game)}
        />
      )}
      <SeriesFactRows series={series} />
      {levelCard ? (
        <LevelRequestCard
          card={levelCard}
          pending={handlers.levelRequestPending}
          onRequest={handlers.onRequestLevel}
        />
      ) : null}
      {game.publicDoor ? (
        <PublicDoorCard door={game.publicDoor} game={game} />
      ) : (
        <JoinNoticeCard gameId={game.id} game={game} />
      )}
      <LineupCard
        sides={game.sides}
        viewerUserId={game.viewerUserId}
        vacantSeatCount={vacantSeatCount}
        hint={addsPlayers ? m.game.court.addPlayerHint : null}
        busy={handlers.movePending}
        openSeatAction={openSeatActionFor(game, handlers, m, locale)}
        onInvite={canInvite ? handlers.onInvite : undefined}
        onPressPlayer={handlers.onPressPlayer}
        isOrganizer={game.isOrganizer}
      />
      <GamePaymentsSection
        gameId={game.id}
        tracked={gamePaymentsTracked(game)}
      />
      {live && firstMatch ? (
        <ScoreCard
          phase={live}
          match={firstMatch}
          sides={game.sides}
          viewerUserId={game.viewerUserId}
          winningGameTeamId={plan.winningGameTeamId}
          confirmation={game.matchResultConfirmation}
          confirmWindow={game.confirmWindow}
          isOrganizer={
            game.matchResultConfirmation?.viewerConfirmsAsOrganizer ?? false
          }
          courtFull={vacantSeatCount === 0}
          scorePending={handlers.scorePending}
          confirmPending={handlers.confirmPending}
          stampPending={handlers.stampPending}
          review={review}
          onSaveSets={handlers.onSaveSets}
          onConfirm={handlers.onConfirm}
          onStamp={handlers.onStamp}
        />
      ) : null}
      {phase === "final" && game.ratingImpact ? (
        <RatingImpactCard ratingImpact={game.ratingImpact} />
      ) : null}
      {organizer ? (
        <OrganizerCard plan={organizer.plan} handlers={organizer.handlers} />
      ) : null}
    </View>
  );
}

export function gameHeroModel(
  game: FriendlyGameDetails,
  now: Date,
  locale: Locale,
) {
  const input = friendlyGameHeroInput(game);
  return input ? friendlyGameHeroModel(input, now, locale) : null;
}

export function GameDetailsBar({
  game,
  handlers,
  review = null,
  inset = true,
}: {
  game: FriendlyGameDetails;
  handlers: BottomBarHandlers;
  review?: ScoreReview | null;
  inset?: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  const plan = friendlyGameDetailsPlan(game);
  if (game.publicDoor) {
    return <PublicDoorBar door={game.publicDoor} game={game} inset={inset} />;
  }
  if (review?.bar) {
    return (
      <ScoreReviewBar
        bar={review.bar}
        pending={review.pending}
        onAction={review.onAction}
        inset={inset}
      />
    );
  }
  return (
    <BottomBar
      family={plan.ctaFamily}
      lines={bottomBarLines(game, m, locale)}
      needsApproval={game.viewerNeedsApproval === true}
      handlers={handlers}
      inset={inset}
    />
  );
}

function bottomBarLines(
  game: FriendlyGameDetails,
  messages: Messages,
  locale: Locale,
): BottomBarLines | null {
  const plan = friendlyGameDetailsPlan(game);
  const family = plan.ctaFamily;
  if (family.kind === "join") {
    return {
      title: courtSpotsLabel(vacantJoinSeats(game.sides).length, locale),
      subline: messages.game.court.joinSubline,
    };
  }
  if (family.kind === "needs_score" && plan.firstMatch) {
    const lead = scoreLeadLine(plan.firstMatch, plan.viewerGameTeamId, locale);
    return lead
      ? {
          title: lead,
          subline: friendlyGameCtaCopy(family, locale)?.subline ?? null,
        }
      : null;
  }
  return null;
}
