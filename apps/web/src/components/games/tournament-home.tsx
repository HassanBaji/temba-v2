"use client";

import { joinActionLabel } from "@repo/domain/game-join-settings";
import { gamePaymentsTracked } from "@repo/domain/game-payments";
import { GameTvCardSlot } from "~/components/live-board/game-tv";
import { GamePaymentsSection } from "~/components/game-payments/game-payments-section";
import {
  ArrowLeftRight,
  Ban,
  LogOutIcon,
  RotateCcwIcon,
  LockIcon,
  LockOpenIcon,
  PencilIcon,
  UserMinusIcon,
  UserPlusIcon,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, type ComponentProps, type ReactNode } from "react";

import { ConfirmDialog } from "~/components/common/confirm-dialog";
import {
  ACTION_MENU_INK_BOXED_TRIGGER,
  ACTION_MENU_PAPER_BOXED_TRIGGER,
} from "~/components/common/action-menu";
import { GameAlbumSections } from "~/components/game-album/game-album-sections";
import {
  GameActionsSheet,
  type GameActionsSheetRow,
} from "~/components/games/game-actions-sheet";
import { GameLevelRangePanel } from "~/components/games/game-level-range-panel";
import { TournamentDetailRows } from "~/components/games/tournament-detail-rows";
import { TournamentDrawnHome } from "~/components/games/tournament-drawn-home";
import {
  plannedSocialRoundMatches,
  SocialEstimateLine,
  socialCourtCountOf,
  type WithSocialCourtCount,
} from "~/components/games/social-estimate-line";
import { ShareButton } from "~/components/ui/nav-icon-button";
import {
  TournamentDrawDrawer,
  TournamentDrawEntry,
  TournamentUndoPoolDraw,
} from "~/components/games/tournament-draw-drawer";
import {
  FinishedShareLink,
  TournamentFinishedHeader,
} from "~/components/games/tournament-finished-parts";
import { TournamentHero } from "~/components/games/tournament-hero";
import { TournamentAmericanoHome } from "~/components/games/tournament-americano-home";
import { TournamentAloneHome } from "~/components/games/tournament-alone-home";
import {
  AlonePlayerCard,
  AlonePostedOrganizerCard,
  HeroPadelTag,
} from "~/components/games/tournament-alone-parts";
import {
  alonePlayerCard,
  alonePostedTitle,
} from "~/components/games/alone-teams-view";
import { TournamentKingHome } from "~/components/games/tournament-king-home";
import {
  KingDrawEntry,
  KingDrawSheet,
  KingHowItRuns,
  type KingActions,
} from "~/components/games/tournament-king-parts";
import {
  useMatchStamping,
  type MatchStamping,
} from "~/components/games/match-stamp";
import { TournamentKnockoutTree } from "~/components/games/tournament-knockout-tree";
import { TournamentPlayerActionsProvider } from "~/components/games/tournament-player-dialog";
import {
  TournamentMergeBanner,
  TournamentMergeDrawer,
  TournamentMergeEntry,
} from "~/components/games/tournament-merge-drawer";
import { TournamentSeatsGrid } from "~/components/games/tournament-seats-grid";
import {
  TournamentStandingsHeader,
  TournamentStandingsSection,
} from "~/components/games/tournament-standings-section";
import { TournamentTeamsSection } from "~/components/games/tournament-teams-section";
import { TournamentYourRounds } from "~/components/games/tournament-your-rounds";
import { withSeriesFactRow } from "@repo/domain/series-fact-row";
import { SeriesGameCard } from "~/components/series/series-game-card";
import { SeriesWinnersCard } from "~/components/series/series-winners-card";
import type { WithGameSeries } from "~/components/series/series-hero-line";
import { Button } from "~/components/ui/button";
import { Field, FieldLabel } from "~/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useLocale, useMessages } from "~/components/locale-provider";
import { detailBackHref } from "~/lib/dashboard-paths";
import {
  tournamentHomeView,
  tournamentStandingsView,
  type TournamentDetails,
  type TournamentStandingsView,
} from "@repo/domain/tournament-details";
import {
  tournamentFinishedView,
  type TournamentFinishedView,
} from "@repo/domain/tournament-finished";
import {
  kickableTournamentOccupants,
  tournamentOrganizerView,
} from "@repo/domain/tournament-organizer";
import { type TournamentHomeJoinKind } from "@repo/domain/tournament-home";
import { playedDateLine, playedVenueLine } from "@repo/domain/played-game";
import {
  hasDraftKnockoutDraw,
  type KnockoutMatchPlace,
} from "@repo/domain/tournament-knockout-view";
import { hasDraftPoolDraw } from "@repo/domain/tournament-pool-draw";
import { kingCourtCount } from "@repo/domain/tournament-king";
import { isAmericano } from "@repo/domain/tournament-americano";
import { type TournamentRoundScheduleEntry } from "@repo/domain/tournament-rounds";
import { cn } from "~/lib/utils";

type GameDetail = TournamentDetails &
  WithSocialCourtCount & {
    canMakeTeamsAlone?: boolean;
    aloneTeamsMinPlayers?: number;
    roster?: {
      users: readonly { id: string; name: string; image: string | null }[];
      count: number;
      cap: number | null;
    } | null;
  } & WithGameSeries;

/** An Alone-only Social whose teams are posted, until the draw (ADR-0096). */
type AlonePosted = {
  gameId: string;
  title: string;
  onEditTeams?: () => void;
  playerCard: { viewerName: string; title: string; body: string } | null;
  teamsCountLine?: string;
  listNote: string;
  lockNote: string | null;
  unseated: readonly { id: string; name: string }[];
};

type OpenSeatHandler = (
  seat: { sideIndex: number; position: "left" | "right" },
  canJoin: boolean,
) => void;

export function TournamentHome({
  data,
  sharePending,
  joinPending,
  leavePending,
  kickPending,
  closePending,
  reopenPending,
  mergePending,
  mergeError,
  drawPending,
  drawError,
  postPending,
  postError,
  undoPending,
  undoError,
  onShare,
  onInvite,
  onJoin,
  onJoinWaitlist,
  onLeaveGame,
  onLeaveWaitlist,
  onEdit,
  onCloseRegistration,
  onReopenRegistration,
  onCancelGame,
  onKick,
  onKickWaitlist,
  onAddPlayer,
  onEditTeams,
  tvRow,
  onShareGame,
  onOpenSeat,
  teamId,
  onTeamIdChange,
  onRegisterTeam,
  registerTeamPending,
  onMerge,
  onDraw,
  onPost,
  onUndo,
  onCancelKnockoutMatch,
  linkToPlayers = false,
  roundsPreview,
  kingActions,
}: {
  data: GameDetail;
  sharePending: boolean;
  joinPending: boolean;
  leavePending: boolean;
  kickPending: boolean;
  closePending: boolean;
  reopenPending: boolean;
  mergePending: boolean;
  mergeError: { message: string; data?: { zodError?: unknown } | null } | null;
  drawPending: boolean;
  drawError: { message: string; data?: { zodError?: unknown } | null } | null;
  postPending: boolean;
  postError: { message: string; data?: { zodError?: unknown } | null } | null;
  undoPending: boolean;
  undoError: { message: string; data?: { zodError?: unknown } | null } | null;
  onShare?: () => void;
  onInvite?: () => void;
  onJoin?: (seat?: { sideIndex: number; position: "left" | "right" }) => void;
  onJoinWaitlist?: () => void;
  onLeaveGame?: () => void;
  onLeaveWaitlist?: () => void;
  onEdit?: () => void;
  onCloseRegistration?: () => void;
  onReopenRegistration?: () => void;
  onCancelGame?: () => void;
  onKick?: (userId: string) => void;
  onKickWaitlist?: (waitlistId: string) => void;
  onAddPlayer?: () => void;
  onEditTeams?: () => void;
  /** Show on TV, when the viewer runs a Social that has a Live board. */
  tvRow?: GameActionsSheetRow | null;
  /** The header's Share while the Social is on: the invite link or the Game page. */
  onShareGame?: () => void;
  /** The Organizer clicked an open seat; `canJoin` when they could take it too. */
  onOpenSeat?: OpenSeatHandler;
  teamId: string;
  onTeamIdChange: (teamId: string) => void;
  onRegisterTeam: (teamId: string) => void;
  registerTeamPending: boolean;
  onMerge: (input: {
    firstGameTeamId: string;
    secondGameTeamId: string;
    firstPosition: "left" | "right";
    secondPosition: "left" | "right";
  }) => void | Promise<void>;
  onDraw: () => void | Promise<void>;
  onPost: () => void | Promise<void>;
  onUndo: () => void | Promise<void>;
  onCancelKnockoutMatch?: (place: KnockoutMatchPlace) => void;
  linkToPlayers?: boolean;
  roundsPreview?: ComponentProps<typeof TournamentDrawnHome>["preview"];
  /** The King of the court posts: the starting courts and the final order. */
  kingActions: KingActions;
}) {
  const m = useMessages();
  const locale = useLocale();
  const [mergeOpen, setMergeOpen] = useState(false);
  const [drawOpen, setDrawOpen] = useState(false);
  const [undoOpen, setUndoOpen] = useState(false);
  const backHref = detailBackHref(usePathname()) ?? "/dashboard/games";
  const view = tournamentHomeView(data, locale);
  const stamping = useMatchStamping(data);
  const { partnerRequired, joinKind, drawn, schedule } = view;
  const finished = tournamentFinishedView(data, locale);
  const album = drawn ? (
    <GameAlbumSections
      gameId={data.id}
      enabled={roundsPreview == null}
      place={playedVenueLine({ ...data, courtName: null }, locale) ?? ""}
      context={playedDateLine(data.windowStart, locale)}
    />
  ) : null;
  const isOrganizerActive = data.isOrganizer && !data.cancelledAt;
  const organizer = tournamentOrganizerView(data, {
    drawn,
    partnerRequired,
  });
  const { halfTeams } = organizer;
  const showMergeBanner = organizer.merge === "banner";
  const showMergeEntry = organizer.merge === "entry";
  const showDrawEntry = organizer.showDrawEntry;
  const showUndo = organizer.showUndo;

  const king = view.kingOfTheCourt;
  const americano = isAmericano(data.format, data.tournamentShape);
  const roundsAsYouGo = drawn && !view.knockoutOnly && !king && !americano;
  const canJoin = view.canJoin && Boolean(onJoin);
  const canJoinWaitlist = view.canWaitlist && Boolean(onJoinWaitlist);
  const showJoinBar = canJoin || canJoinWaitlist;
  const teamPlayers =
    linkToPlayers || isOrganizerActive ? data.gameTeams : undefined;

  const canLeaveSeat = americano
    ? !drawn && data.isRegistered && data.canLeave
    : view.canLeaveGame;
  const onLeaveSeat = canLeaveSeat ? onLeaveGame : undefined;
  const org = isOrganizerActive;

  // Pools and Knockouts undo from the standings; these undo from the menu.
  const undoCopy = !drawn
    ? null
    : americano
      ? m.tournamentAmericano.undo
      : king
        ? m.tournamentKing.undo
        : roundsAsYouGo
          ? {
              ...m.tournamentRounds.undo,
              confirmTitle: m.tournament.poolDraw.undoConfirmTitle,
              confirmCopy: m.tournament.poolDraw.undoConfirmCopy,
              confirmLabel: m.tournament.poolDraw.undoConfirmLabel,
            }
          : null;
  const undoDialog = undoCopy ? (
    <>
      <ConfirmDialog
        open={undoOpen}
        onOpenChange={setUndoOpen}
        title={undoCopy.confirmTitle}
        description={undoCopy.confirmCopy}
        confirmLabel={undoCopy.confirmLabel}
        pending={undoPending}
        onConfirm={async () => {
          try {
            await onUndo();
          } catch {
            // The page shows the failure as a toast.
          }
        }}
      />
      {undoError ? (
        <p role="alert" className="text-destructive text-meta">
          {undoError.message}
        </p>
      ) : null}
    </>
  ) : null;

  const actionsMenu = (ink: boolean) =>
    org || onLeaveSeat ? (
      <TournamentActionsMenu
        title={view.hero.name}
        description={view.hero.startLine}
        ink={ink}
        registrationClosed={Boolean(data.registrationClosedAt)}
        closePending={closePending}
        reopenPending={reopenPending}
        kickPending={kickPending}
        leavePending={leavePending}
        waitlist={data.waitlist}
        onEdit={org ? onEdit : undefined}
        onCloseRegistration={org && !finished ? onCloseRegistration : undefined}
        onReopenRegistration={
          org && !finished ? onReopenRegistration : undefined
        }
        onCancelGame={org ? onCancelGame : undefined}
        onKickWaitlist={org ? onKickWaitlist : undefined}
        onAddPlayer={org ? onAddPlayer : undefined}
        onEditTeams={org ? onEditTeams : undefined}
        tvRow={org ? tvRow : null}
        onLeaveSeat={onLeaveSeat}
        undoDraw={
          org && undoCopy
            ? {
                copy: undoCopy,
                locked: !data.canUndoDraw,
                pending: undoPending,
                onSelect: () => setUndoOpen(true),
              }
            : undefined
        }
      />
    ) : null;

  // A drawn Social's header carries Share beside its menu while it is on; a
  // finished one shares its result instead.
  const headerActions = (ink: boolean, live: boolean) => (
    <>
      {drawn && live && onShareGame ? (
        <ShareButton
          label={m.webDashboard.game.shareGame}
          onClick={onShareGame}
          surface={ink ? "ink" : "paper"}
          variant="boxed"
        />
      ) : null}
      {actionsMenu(ink)}
    </>
  );

  if (view.aloneOnly?.awaitingTeams && !drawn) {
    return (
      <TournamentAloneHome
        data={data}
        backHref={backHref}
        tags={<HeroPadelTag />}
        actions={actionsMenu(true)}
        sharePending={sharePending}
        leavePending={leavePending}
        onShare={onShare}
        onInvite={onInvite}
        onLeaveWaitlist={onLeaveWaitlist}
        onKick={onKick}
        kickPending={kickPending}
        linkToPlayers={linkToPlayers}
      />
    );
  }

  const viewerName =
    data.registeredPlayers.find((player) => player.id === data.viewerUserId)
      ?.name ?? "";
  const alonePosted: AlonePosted | null =
    view.aloneOnly?.teamsPosted && !drawn
      ? {
          gameId: data.id,
          title: alonePostedTitle(
            { knockoutOnly: view.knockoutOnly, king },
            locale,
          ),
          onEditTeams,
          playerCard:
            !isOrganizerActive && data.isRegistered && !data.isWaitlisted
              ? {
                  viewerName,
                  ...alonePlayerCard(
                    view.viewerSide,
                    data.viewerUserId,
                    locale,
                  ),
                }
              : null,
          teamsCountLine: isOrganizerActive
            ? m.aloneTeams.posted.teamsMadeByYou(
                view.field.full,
                data.teamsAllowed ?? data.sides.length,
              )
            : undefined,
          listNote: m.aloneTeams.posted.listNote(data.registeredUserCount),
          lockNote: isOrganizerActive ? m.aloneTeams.posted.lockNote : null,
          unseated: data.unseatedPlayers,
        }
      : null;

  if (americano) {
    return (
      <>
        <TournamentAmericanoHome
          data={data}
          backHref={backHref}
          actions={headerActions(!finished, !finished)}
          album={album}
          sharePending={sharePending}
          leavePending={leavePending}
          kickPending={kickPending}
          onShare={onShare}
          onInvite={onInvite}
          onLeaveWaitlist={onLeaveWaitlist}
          onKick={onKick}
          linkToPlayers={linkToPlayers}
        />
        {undoDialog}
      </>
    );
  }

  return (
    <TournamentPlayerActionsProvider
      enabled={isOrganizerActive}
      canOpenProfile={linkToPlayers}
      kickableUserIds={kickableTournamentOccupants(data).map(
        (occupant) => occupant.userId,
      )}
      kickPending={kickPending}
      onKick={onKick}
    >
      <div
        className={cn(
          "space-y-6",
          showJoinBar && "max-lg:pb-20",
          canJoin && canJoinWaitlist && "max-lg:pb-36",
        )}
      >
        {king && drawn ? (
          <>
            <TournamentKingHome
              data={data}
              backHref={backHref}
              actions={headerActions(
                data.finalOrderPostedAt == null,
                data.finalOrderPostedAt == null,
              )}
              album={album}
              onChangeCourts={() => setDrawOpen(true)}
              orderPending={kingActions.orderPending}
              orderError={kingActions.orderError}
              onPostFinalOrder={kingActions.onPostFinalOrder}
            />
            {undoDialog}
          </>
        ) : roundsAsYouGo ? (
          <>
            <TournamentDrawnHome
              data={data}
              standings={tournamentStandingsView(data, locale)}
              finished={finished}
              backHref={backHref}
              actions={headerActions(!finished, !finished)}
              album={album}
              gameTeams={teamPlayers}
              onCancelMatch={
                isOrganizerActive ? onCancelKnockoutMatch : undefined
              }
              stamping={stamping}
              preview={roundsPreview}
            />
            {undoDialog}
          </>
        ) : drawn ? (
          <TournamentStandingsTree
            gameId={data.id}
            hasSeries={data.series != null}
            windowStart={data.windowStart}
            finished={finished}
            album={album}
            standings={tournamentStandingsView(data, locale)}
            estimate={
              <SocialEstimateLine
                roundMatches={plannedSocialRoundMatches(data)}
                courtCount={socialCourtCountOf(data)}
                matchMinutes={data.matchMinutes}
                windowStart={data.windowStart}
                windowEnd={data.windowEnd}
                className="text-muted-foreground mt-1"
              />
            }
            poolTables={data.poolTables}
            knockout={data.knockout}
            gameTeams={teamPlayers}
            backHref={backHref}
            showUndo={showUndo}
            undoPending={undoPending}
            undoError={undoError}
            onUndo={onUndo}
            onCancelMatch={
              isOrganizerActive ? onCancelKnockoutMatch : undefined
            }
            stamping={stamping}
            actions={headerActions(false, !finished)}
          />
        ) : (
          <>
            <TournamentHero
              name={view.hero.name}
              eyebrow={view.hero.eyebrow}
              genderTag={view.hero.genderTag}
              joinSettings={data}
              startLine={view.hero.startLine}
              sizeLine={view.hero.sizeLine}
              statusLine={view.hero.statusLine}
              stats={view.hero.stats}
              estimate={
                <SocialEstimateLine
                  roundMatches={plannedSocialRoundMatches(data)}
                  courtCount={socialCourtCountOf(data)}
                  matchMinutes={data.matchMinutes}
                  windowStart={data.windowStart}
                  windowEnd={data.windowEnd}
                  className="text-dim mt-3.5"
                />
              }
              series={data.series}
              viewerUserId={data.viewerUserId}
              left={view.viewerSide?.left ?? null}
              right={view.viewerSide?.right ?? null}
              showYourTeam={view.seated}
              backHref={backHref}
              onShare={onShare}
              sharePending={sharePending}
              onInvite={onInvite}
              tags={alonePosted ? <HeroPadelTag /> : undefined}
              actions={actionsMenu(true)}
            />
            {data.series ? (
              <SeriesGameCard gameId={data.id} game="social" />
            ) : null}
            <GameTvCardSlot />
            <TournamentPredrawTree
              alonePosted={alonePosted}
              sides={data.sides}
              viewerUserId={data.viewerUserId}
              canTakeSeat={view.canTakeSeat}
              linkToPlayers={linkToPlayers}
              venueName={data.venue?.name ?? null}
              schedule={schedule}
              teamCount={data.teamsAllowed}
              completeTeams={view.field.full}
              gameTeams={data.gameTeams}
              storedRoundCount={data.roundCount}
              windowStart={data.windowStart}
              windowEnd={data.windowEnd}
              courtNames={data.recordedCourts.map((court) => court.name)}
              knockoutOnly={view.knockoutOnly}
              king={king}
              showMergeBanner={showMergeBanner}
              showMergeEntry={showMergeEntry}
              showDrawEntry={showDrawEntry}
              halfTeamCount={halfTeams.length}
              mergeOpen={mergeOpen}
              mergePending={mergePending}
              mergeError={mergeError}
              drawOpen={drawOpen}
              drawPending={drawPending}
              drawError={drawError}
              postPending={postPending}
              postError={postError}
              onOpenMerge={() => setMergeOpen(true)}
              onMergeOpenChange={setMergeOpen}
              onMerge={onMerge}
              onOpenDraw={() => setDrawOpen(true)}
              onDrawOpenChange={setDrawOpen}
              onDraw={onDraw}
              onPost={onPost}
              onTakeSeat={
                onJoin
                  ? (seat) => {
                      onJoin(seat);
                    }
                  : undefined
              }
              onOpenSeat={onOpenSeat}
              onInvite={onInvite}
            />
          </>
        )}

        <TournamentDetailRows
          rows={withSeriesFactRow(
            view.detailRows,
            m.tournament.home.groupRow,
            data.series,
            m,
          )}
        />
        {finished || king ? null : (
          <p className="text-muted-foreground text-meta leading-relaxed">
            {m.tournament.home.closingLine}
          </p>
        )}

        <TournamentHomeActions
          joinKind={joinKind}
          isWaitlisted={data.isWaitlisted}
          onInvite={
            isOrganizerActive && drawn && !finished ? onInvite : undefined
          }
          leavePending={leavePending}
          eligibleTeams={data.eligibleTeams}
          teamId={teamId}
          onTeamIdChange={onTeamIdChange}
          onRegisterTeam={onRegisterTeam}
          registerTeamPending={registerTeamPending}
          onLeaveWaitlist={onLeaveWaitlist}
        />

        <GameLevelRangePanel game={data} />

        {/* Above the pre-draw and drawn screens, so it stays open across the post. */}
        {king && isOrganizerActive ? (
          <KingDrawSheet
            open={drawOpen}
            onOpenChange={setDrawOpen}
            gameTeams={data.gameTeams}
            viewerUserId={data.viewerUserId}
            courtsPosted={drawn}
            orderPosted={data.finalOrderPostedAt != null}
            pending={kingActions.courtsPending}
            error={kingActions.courtsError}
            onPost={kingActions.onPostCourts}
          />
        ) : null}

        <GamePaymentsSection
          gameId={data.id}
          tracked={gamePaymentsTracked(data)}
        />

        {showJoinBar ? (
          <TournamentJoinBar
            pending={joinPending}
            viewerNeedsApproval={data.viewerNeedsApproval ?? false}
            onJoin={canJoin && onJoin ? () => onJoin() : undefined}
            onJoinWaitlist={canJoinWaitlist ? onJoinWaitlist : undefined}
          />
        ) : null}
      </div>
    </TournamentPlayerActionsProvider>
  );
}

function TournamentPredrawTree({
  alonePosted,
  sides,
  viewerUserId,
  canTakeSeat,
  venueName,
  schedule,
  teamCount,
  completeTeams,
  gameTeams,
  storedRoundCount,
  windowStart,
  windowEnd,
  courtNames,
  knockoutOnly,
  king,
  showMergeBanner,
  showMergeEntry,
  showDrawEntry,
  halfTeamCount,
  mergeOpen,
  mergePending,
  mergeError,
  drawOpen,
  drawPending,
  drawError,
  postPending,
  postError,
  onOpenMerge,
  onMergeOpenChange,
  onMerge,
  onOpenDraw,
  onDrawOpenChange,
  onDraw,
  onPost,
  onTakeSeat,
  onOpenSeat,
  onInvite,
  linkToPlayers,
}: {
  alonePosted: AlonePosted | null;
  sides: GameDetail["sides"];
  viewerUserId: string;
  canTakeSeat: boolean;
  linkToPlayers: boolean;
  venueName: string | null;
  schedule: TournamentRoundScheduleEntry[];
  teamCount: number | null;
  completeTeams: number;
  gameTeams: GameDetail["gameTeams"];
  storedRoundCount: number | null;
  windowStart: Date | string | null;
  windowEnd: Date | string | null;
  courtNames: readonly string[];
  knockoutOnly: boolean;
  /** King of the court swaps the Pool draw and the Rounds for the starting courts. */
  king: boolean;
  showMergeBanner: boolean;
  showMergeEntry: boolean;
  showDrawEntry: boolean;
  halfTeamCount: number;
  mergeOpen: boolean;
  mergePending: boolean;
  mergeError: { message: string; data?: { zodError?: unknown } | null } | null;
  drawOpen: boolean;
  drawPending: boolean;
  drawError: { message: string; data?: { zodError?: unknown } | null } | null;
  postPending: boolean;
  postError: { message: string; data?: { zodError?: unknown } | null } | null;
  onOpenMerge: () => void;
  onMergeOpenChange: (open: boolean) => void;
  onMerge: (input: {
    firstGameTeamId: string;
    secondGameTeamId: string;
    firstPosition: "left" | "right";
    secondPosition: "left" | "right";
  }) => void | Promise<void>;
  onOpenDraw: () => void;
  onDrawOpenChange: (open: boolean) => void;
  onDraw: () => void | Promise<void>;
  onPost: () => void | Promise<void>;
  onTakeSeat?: (seat: {
    sideIndex: number;
    position: "left" | "right";
  }) => void;
  onOpenSeat?: OpenSeatHandler;
  onInvite?: () => void;
}) {
  const fieldSize = teamCount ?? sides.length;
  return (
    <div className="space-y-6">
      {showMergeBanner ? (
        <TournamentMergeBanner
          sides={sides}
          teamCount={teamCount}
          onOpen={onOpenMerge}
        />
      ) : null}
      {showMergeEntry ? (
        <TournamentMergeEntry
          halfTeamCount={halfTeamCount}
          onOpen={onOpenMerge}
        />
      ) : null}
      {showDrawEntry && alonePosted ? (
        <AlonePostedOrganizerCard
          gameId={alonePosted.gameId}
          title={alonePosted.title}
          onOpenDraw={onOpenDraw}
          onEditTeams={alonePosted.onEditTeams}
        />
      ) : null}
      {alonePosted?.playerCard ? (
        <AlonePlayerCard {...alonePosted.playerCard} />
      ) : null}
      {showDrawEntry && king && !alonePosted ? (
        <KingDrawEntry
          completeTeams={completeTeams}
          teamCount={fieldSize}
          onOpen={onOpenDraw}
        />
      ) : null}
      {showDrawEntry && !king && !alonePosted ? (
        <TournamentDrawEntry
          completeTeams={completeTeams}
          teamCount={fieldSize}
          hasDraft={
            knockoutOnly
              ? hasDraftKnockoutDraw(gameTeams)
              : hasDraftPoolDraw(gameTeams)
          }
          knockoutOnly={knockoutOnly}
          onOpen={onOpenDraw}
        />
      ) : null}
      <TournamentMergeDrawer
        open={mergeOpen}
        onOpenChange={onMergeOpenChange}
        sides={sides}
        teamCount={teamCount}
        mergePending={mergePending}
        mergeError={mergeError}
        onMerge={onMerge}
        knockoutOnly={knockoutOnly}
        linkToPlayers={linkToPlayers}
      />
      {king ? null : (
        <TournamentDrawDrawer
          open={drawOpen}
          onOpenChange={onDrawOpenChange}
          knockoutOnly={knockoutOnly}
          viewerUserId={viewerUserId}
          gameTeams={gameTeams}
          teamCount={fieldSize}
          completeTeams={completeTeams}
          storedRoundCount={storedRoundCount}
          windowStart={windowStart}
          windowEnd={windowEnd}
          courtNames={courtNames}
          drawPending={drawPending}
          drawError={drawError}
          onDraw={onDraw}
          postPending={postPending}
          postError={postError}
          onPost={onPost}
        />
      )}
      <TournamentTeamsSection
        sides={sides}
        viewerUserId={viewerUserId}
        canTakeSeat={canTakeSeat}
        onTakeSeat={onTakeSeat}
        onOpenSeat={onOpenSeat}
        linkToPlayers={linkToPlayers}
        countLine={alonePosted?.teamsCountLine}
      />
      {alonePosted ? <AlonePostedNotes posted={alonePosted} /> : null}
      <TournamentSeatsGrid sides={sides} onInvite={onInvite} />
      {king ? (
        <KingHowItRuns courtCount={kingCourtCount(fieldSize)} />
      ) : (
        <TournamentYourRounds
          mode="schedule"
          venueName={venueName}
          rounds={schedule}
        />
      )}
    </div>
  );
}

function AlonePostedNotes({ posted }: { posted: AlonePosted }) {
  const m = useMessages().aloneTeams;
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-meta leading-relaxed">
        {[posted.listNote, posted.lockNote].filter(Boolean).join(" ")}
      </p>
      {posted.unseated.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-body font-semibold">{m.players.waitingTitle}</h2>
          <ul className="flex flex-wrap gap-1.5">
            {posted.unseated.map((player) => (
              <li
                key={player.id}
                dir="auto"
                className="border-rule text-meta rounded-md border px-3 py-2"
              >
                {player.name}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-meta leading-relaxed">
            {m.players.waitingNote}
          </p>
        </section>
      ) : null}
    </div>
  );
}

function TournamentStandingsTree({
  gameId,
  hasSeries,
  windowStart,
  finished,
  album,
  standings,
  estimate,
  poolTables,
  knockout,
  gameTeams,
  backHref,
  showUndo,
  undoPending,
  undoError,
  onUndo,
  onCancelMatch,
  stamping,
  actions,
}: {
  gameId: string;
  hasSeries: boolean;
  windowStart: GameDetail["windowStart"];
  finished: TournamentFinishedView | null;
  album: ReactNode;
  standings: TournamentStandingsView;
  estimate: ReactNode;
  poolTables: GameDetail["poolTables"];
  knockout: GameDetail["knockout"];
  gameTeams: GameDetail["gameTeams"] | undefined;
  backHref: string;
  showUndo: boolean;
  undoPending: boolean;
  undoError: { message: string; data?: { zodError?: unknown } | null } | null;
  onUndo: () => void | Promise<void>;
  onCancelMatch?: (place: KnockoutMatchPlace) => void;
  stamping: MatchStamping;
  actions?: ReactNode;
}) {
  const m = useMessages();
  return (
    <div className="space-y-6">
      <div>
        {finished ? (
          <TournamentFinishedHeader
            view={finished}
            gameId={gameId}
            backHref={backHref}
            chip={null}
            actions={actions}
            lead={
              hasSeries ? (
                <SeriesWinnersCard gameId={gameId} windowStart={windowStart} />
              ) : null
            }
          />
        ) : (
          <TournamentStandingsHeader
            actions={actions}
            name={standings.name}
            roundsPlayed={standings.roundsPlayed}
            finished={standings.finished}
            backHref={backHref}
            heading={standings.heading}
            lead={standings.lead}
            championLine={standings.championLine}
            estimate={estimate}
          />
        )}
        {hasSeries ? (
          <SeriesGameCard gameId={gameId} game="social" className="mt-[18px]" />
        ) : null}
        <GameTvCardSlot className="pt-[18px]" />
        {standings.showKnockoutTree && knockout ? (
          <div className="pt-[18px]">
            <TournamentKnockoutTree
              rounds={knockout}
              onCancelMatch={onCancelMatch}
              stamping={stamping}
              gameTeams={gameTeams}
            />
          </div>
        ) : null}
        {standings.showPoolTables && poolTables ? (
          <div className="pt-[18px]">
            <TournamentStandingsSection
              poolTables={poolTables}
              gameTeams={gameTeams}
            />
          </div>
        ) : null}
      </div>
      {standings.knockoutSectionTitle && knockout ? (
        <section aria-labelledby="tournament-knockout-heading">
          <h2
            id="tournament-knockout-heading"
            className="font-expanded text-h2 tracking-[-0.03em]"
          >
            {standings.knockoutSectionTitle}
          </h2>
          {standings.notThrough ? (
            <p className="text-muted-foreground text-meta mt-1 leading-relaxed">
              {m.tournament.knockoutView.notThrough}
            </p>
          ) : null}
          <div className="pt-[18px]">
            <TournamentKnockoutTree
              rounds={knockout}
              headingLevel="h3"
              onCancelMatch={onCancelMatch}
              stamping={stamping}
              gameTeams={gameTeams}
            />
          </div>
        </section>
      ) : null}
      {showUndo ? (
        <TournamentUndoPoolDraw
          knockoutOnly={standings.knockoutOnly}
          undoPending={undoPending}
          undoError={undoError}
          onUndo={onUndo}
        />
      ) : null}
      {album}
      {finished ? (
        <FinishedShareLink gameId={gameId} label={finished.share.label} />
      ) : null}
    </div>
  );
}

function TournamentJoinBar({
  pending,
  viewerNeedsApproval,
  onJoin,
  onJoinWaitlist,
}: {
  pending: boolean;
  viewerNeedsApproval: boolean;
  onJoin?: () => void;
  onJoinWaitlist?: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const game = { viewerNeedsApproval };
  return (
    <div
      data-slot="tournament-join-bar"
      className={cn(
        "bg-background border-border flex flex-col gap-2 max-lg:border-t max-lg:px-4 max-lg:py-3 max-lg:pb-6",
        "max-lg:fixed max-lg:inset-x-0 max-lg:z-40",
        "lg:sticky lg:z-10 lg:py-4",
      )}
      style={{
        bottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {onJoin ? (
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={onJoin}
        >
          {joinActionLabel(game, m.game.cta.join, locale)}
        </Button>
      ) : null}
      {onJoinWaitlist ? (
        <Button
          type="button"
          className="min-h-11 w-full"
          disabled={pending}
          onClick={onJoinWaitlist}
        >
          {joinActionLabel(game, m.game.cta.joinWaitlist, locale)}
        </Button>
      ) : null}
    </div>
  );
}

function TournamentHomeActions({
  joinKind,
  isWaitlisted,
  leavePending,
  eligibleTeams,
  teamId,
  onTeamIdChange,
  onRegisterTeam,
  registerTeamPending,
  onLeaveWaitlist,
  onInvite,
}: {
  joinKind: TournamentHomeJoinKind | null;
  isWaitlisted: boolean;
  leavePending: boolean;
  eligibleTeams: GameDetail["eligibleTeams"];
  teamId: string;
  onTeamIdChange: (teamId: string) => void;
  onRegisterTeam: (teamId: string) => void;
  registerTeamPending: boolean;
  onLeaveWaitlist?: () => void;
  onInvite?: () => void;
}) {
  const m = useMessages();

  return (
    <div className="flex flex-col gap-2">
      {joinKind === "register_team" ? (
        eligibleTeams.length === 0 ? (
          <p className="text-muted-foreground text-meta leading-relaxed">
            {m.webTournament.home.needCompleteTeam}
          </p>
        ) : (
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (teamId.length === 0) {
                return;
              }
              onRegisterTeam(teamId);
            }}
          >
            {eligibleTeams.length > 1 ? (
              <Field>
                <FieldLabel htmlFor="tournament-team-id">
                  {m.webTournament.home.teamLabel}
                </FieldLabel>
                <Select value={teamId} onValueChange={onTeamIdChange}>
                  <SelectTrigger id="tournament-team-id">
                    <SelectValue
                      placeholder={m.webTournament.home.selectTeam}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {eligibleTeams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {m.webTournament.home.teamOption(
                          team.name,
                          team.memberNames.join(" / "),
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            <Button
              type="submit"
              className="min-h-11 w-full"
              disabled={registerTeamPending || teamId.length === 0}
            >
              {registerTeamPending
                ? m.webTournament.home.registering
                : m.game.action.registerTeam}
            </Button>
          </form>
        )
      ) : null}
      {isWaitlisted && onLeaveWaitlist ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          disabled={leavePending}
          onClick={onLeaveWaitlist}
        >
          {m.game.action.leaveWaitlist}
        </Button>
      ) : null}
      {onInvite ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full"
          onClick={onInvite}
        >
          {m.tournament.home.inviteAction}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Everything behind the ⋮ at the top of a Tournament: the Organizer's tools,
 * then waitlist kicks, then leaving or cancelling the Game. Seated players are
 * kicked from their seat or Game team, not from here.
 */
function TournamentActionsMenu({
  title,
  description,
  ink,
  registrationClosed,
  closePending,
  reopenPending,
  kickPending,
  leavePending,
  waitlist,
  onEdit,
  onCloseRegistration,
  onReopenRegistration,
  onCancelGame,
  onKickWaitlist,
  onAddPlayer,
  onEditTeams,
  tvRow,
  onLeaveSeat,
  undoDraw,
}: {
  title: string;
  description: string | null;
  ink: boolean;
  registrationClosed: boolean;
  closePending: boolean;
  reopenPending: boolean;
  kickPending: boolean;
  leavePending: boolean;
  waitlist: GameDetail["waitlist"];
  onEdit?: () => void;
  onCloseRegistration?: () => void;
  onReopenRegistration?: () => void;
  onCancelGame?: () => void;
  onKickWaitlist?: (waitlistId: string) => void;
  onAddPlayer?: () => void;
  onEditTeams?: () => void;
  tvRow?: GameActionsSheetRow | null;
  onLeaveSeat?: () => void;
  undoDraw?: {
    copy: { action: string; locked: string };
    locked: boolean;
    pending: boolean;
    onSelect: () => void;
  };
}) {
  const m = useMessages();

  const tools: GameActionsSheetRow[] = [];
  if (onAddPlayer) {
    tools.push({
      key: "add_player",
      label: m.group.addPlayer.action,
      icon: UserPlusIcon,
      onSelect: onAddPlayer,
    });
  }
  if (onEditTeams) {
    tools.push({
      key: "edit_teams",
      label: m.editTeams.action,
      hint: m.editTeams.tournamentMenuHint,
      icon: ArrowLeftRight,
      onSelect: onEditTeams,
    });
  }
  if (tvRow) {
    tools.push(tvRow);
  }
  if (registrationClosed && onReopenRegistration) {
    tools.push({
      key: "reopen_registration",
      label: m.game.action.reopenRegistration,
      icon: LockOpenIcon,
      disabled: reopenPending,
      onSelect: onReopenRegistration,
    });
  } else if (!registrationClosed && onCloseRegistration) {
    tools.push({
      key: "close_registration",
      label: m.game.action.closeRegistration,
      icon: LockIcon,
      disabled: closePending,
      onSelect: onCloseRegistration,
    });
  }
  if (onEdit) {
    tools.push({
      key: "edit",
      label: m.game.action.editGame,
      icon: PencilIcon,
      onSelect: onEdit,
    });
  }

  const kicks: GameActionsSheetRow[] = onKickWaitlist
    ? waitlist.map((entry) => ({
        key: `kick-waitlist-${entry.id}`,
        label: m.webTournament.kickFromWaitlist(entry.name),
        icon: UserMinusIcon,
        tone: "danger" as const,
        disabled: kickPending,
        onSelect: () => onKickWaitlist(entry.id),
      }))
    : [];

  const undo: GameActionsSheetRow[] = undoDraw
    ? [
        {
          key: "undo_draw",
          label: undoDraw.locked ? undoDraw.copy.locked : undoDraw.copy.action,
          icon: RotateCcwIcon,
          tone: "danger",
          disabled: undoDraw.locked || undoDraw.pending,
          onSelect: undoDraw.onSelect,
        },
      ]
    : [];

  const leave: GameActionsSheetRow[] = onLeaveSeat
    ? [
        {
          key: "leave",
          label: m.tournament.home.leaveTheSeat,
          icon: LogOutIcon,
          iconClassName: "rtl:-scale-x-100",
          tone: "danger",
          disabled: leavePending,
          onSelect: onLeaveSeat,
        },
      ]
    : [];

  const cancel: GameActionsSheetRow[] = onCancelGame
    ? [
        {
          key: "cancel_game",
          label: m.game.action.cancelGame,
          icon: Ban,
          tone: "danger",
          onSelect: onCancelGame,
        },
      ]
    : [];

  return (
    <GameActionsSheet
      title={title}
      description={description}
      triggerClassName={
        ink ? ACTION_MENU_INK_BOXED_TRIGGER : ACTION_MENU_PAPER_BOXED_TRIGGER
      }
      groups={[tools, kicks, undo, leave, cancel]}
    />
  );
}
