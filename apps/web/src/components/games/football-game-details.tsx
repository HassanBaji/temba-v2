"use client";

import {
  Ban,
  FlagIcon,
  LockIcon,
  LockOpenIcon,
  PencilIcon,
  ShirtIcon,
  UserPlusIcon,
  UserRoundPlusIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import {
  ACTION_MENU_INK_BOXED_TRIGGER,
  ACTION_MENU_PAPER_BOXED_TRIGGER,
} from "~/components/common/action-menu";
import { ConfirmDialog } from "~/components/common/confirm-dialog";
import { RenameUnclaimedPlayerDialog } from "~/components/common/rename-unclaimed-player-dialog";
import { ListRow, RowList } from "~/components/common/row-list";
import { UserAvatar } from "~/components/common/user-avatar";
import { DashboardShell } from "~/components/dashboard-shell";
import { AddPlayerDialog } from "~/components/games/add-player-dialog";
import { challengeInfoRows } from "~/components/games/challenge-details-block";
import { GameShareButton } from "~/components/games/game-share-button";
import { ChallengeSquads } from "~/components/games/challenge-squad-grid";
import { ChallengeTeamVsTeam } from "~/components/games/challenge-team-vs-team";
import { NameSquadDialog } from "~/components/games/name-squad-dialog";
import { FootballGameHeroCard } from "~/components/games/football-game-hero";
import { seriesFactRows } from "@repo/domain/series-fact-row";
import { SeriesGameCard } from "~/components/series/series-game-card";
import {
  FootballInfoRows,
  type FootballInfoRow,
} from "~/components/games/football-info-rows";
import { FootballCaptainDraftPanel } from "~/components/games/football-captain-draft-panel";
import { FootballDraftCard } from "~/components/games/football-draft-card";
import { withDraftSides } from "~/components/games/football-draft-view";
import { FootballPickInProgressCard } from "~/components/games/football-pick-in-progress-card";
import { FootballJoinDialog } from "~/components/games/football-join-dialog";
import { FriendlyGameCtaBar } from "~/components/games/friendly-game-cta-bar";
import { GameLevelRangePanel } from "~/components/games/game-level-range-panel";
import { FootballPlayerDialog } from "~/components/games/football-player-dialog";
import { PoolSections, SeatBar } from "~/components/games/football-pool-grid";
import { FootballMatchLogCard } from "~/components/games/football-match-timeline";
import { FootballScoreCard } from "~/components/games/football-score-card";
import { TeamColumns } from "~/components/games/football-team-columns";
import { PlayedFootballBoard } from "~/components/games/played/played-football-board";
import { MatchDisputeRow } from "~/components/games/played/match-dispute-row";
import {
  PlayedGameView,
  shareResultHref,
} from "~/components/games/played/played-game-view";
import { OvrImpactCard } from "~/components/games/ovr-impact-card";
import { GamePaymentsSection } from "~/components/game-payments/game-payments-section";
import { gamePaymentsTracked } from "@repo/domain/game-payments";
import {
  footballScoreAwaitsConfirmation,
  playedGameShareMessage,
} from "@repo/domain/game-result-share";
import { PerformanceResultCard } from "~/components/games/performance-result-card";
import { RateGameCard } from "~/components/games/rate-game-card";
import { RatingSummaryCard } from "~/components/games/rating-summary-card";
import {
  GameActionsSheet,
  type GameActionsSheetRow,
} from "~/components/games/game-actions-sheet";
import { GameTvCardSlot } from "~/components/live-board/game-tv";
import { GameEditDialog } from "~/components/games/game-edit-dialog";
import {
  gameInviteSubtitle,
  InviteDoorDialog,
} from "~/components/invites/invite-door-dialog";
import { useLocale, useMessages } from "~/components/locale-provider";
import { GameAlbumSections } from "~/components/game-album/game-album-sections";
import { MarksSection } from "~/components/marks/marks-section";
import { MvpRow } from "~/components/marks/mvp-row";
import { useGameMarks } from "~/components/marks/use-game-marks";
import { Button } from "~/components/ui/button";
import { gamePickRoomHref, playerProfilePath } from "~/lib/dashboard-paths";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { useGameEdit } from "~/components/games/use-game-edit";
import { useGameEditSeries } from "~/components/games/use-game-edit-series";
import { gameEditSectionsFor } from "@repo/domain/game-edit-form";
import { gamePlayersLink } from "~/lib/game-player-links";
import { shareLinkWithFeedback } from "~/lib/share-link";
import { cn } from "~/lib/utils";
import {
  bibNames,
  footballHeroLines,
  ofSide,
  poolLayout,
  slotCode,
  viewerSideLine,
  type BoardPlayer,
} from "@repo/domain/football-board";
import {
  footballGameDetailsModel,
  type FootballGameDetailsInput,
} from "@repo/domain/football-game-details";
import {
  footballDraftCaptainViewLine,
  footballDraftVisibilityLine,
} from "@repo/domain/football-draft";
import {
  footballTeamsMethodLabel,
  type FootballPosition,
  type FootballRole,
} from "@repo/domain/football-lineup";
import {
  cancelGameAction,
  cancelGameConsequence,
  closeRegistrationAction,
  editGameAction,
  gameJoinResultToast,
  gameToast,
  kickAction,
  kickedToast,
  leaveGameAction,
  leaveGameConsequence,
  leaveWaitlistAction,
  leaveWaitlistConsequence,
  reopenRegistrationAction,
  reportWrongScoreAction,
  reportWrongScoreConsequence,
} from "@repo/domain/game-copy";
import { footballReportWrongScoreAction } from "@repo/domain/friendly-game-actions";
import { scoreConfirmWindowLine } from "@repo/domain/friendly-game-score";
import { organizerCanAddPlayer } from "@repo/domain/add-player-by-phone";
import { squadButtonCopy } from "@repo/domain/matchday-squad";
import { challengeHeroSubLine } from "@repo/domain/challenge-game-details";
import {
  gameKickConfirmCopy,
  gameKickTarget,
  type GameKickRequest,
  type GameKickTarget,
} from "@repo/domain/game-kick-confirm";
import { gameCanShareInviteLink } from "@repo/domain/friendly-game-cta";
import {
  gameInviteClipboardText,
  waitingForApprovalNames,
} from "@repo/domain/game-invite-share-message";
import { gameInviteAccess } from "@repo/domain/invites";
import { gameIsPlayed, playedFootballModel } from "@repo/domain/played-game";
import { formatPricePerPlayerFils } from "@repo/domain/price-per-player";
import { gameCustomName, gameDisplayName } from "@repo/domain/game-custom-name";
import { ratingScopeOf, ratingScopeTag } from "@repo/domain/game-rating-impact";
import { countsForRatingValue } from "@repo/domain/game-rating-scope";
import { invalidateRatingReads } from "~/trpc/invalidate-rating-reads";
import { api, type RouterOutputs } from "~/trpc/react";
import { OWN_ERROR_UI } from "~/trpc/query-client";

type FootballGame = RouterOutputs["games"]["byId"];

export function FootballGameDetails({
  gameId,
  game,
  openInvites,
  openJoin,
  tvRow,
}: {
  gameId: string;
  game: FootballGame;
  openInvites: boolean;
  openJoin: boolean;
  /** Show on TV for the Organizer: the menu row and the On TV card. */
  tvRow?: GameActionsSheetRow | null;
}) {
  const m = useMessages();
  const locale = useLocale();
  const t = m.webTournament.footballDetails;
  const toastCopy = gameToast(locale);
  const utils = api.useUtils();
  const router = useRouter();
  const [now] = React.useState(() => new Date());
  const [editOpen, setEditOpen] = React.useState(false);
  const [addPlayerOpen, setAddPlayerOpen] = React.useState(false);
  const [invitesOpen, setInvitesOpen] = React.useState(openInvites);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [reportWrongScoreOpen, setReportWrongScoreOpen] = React.useState(false);
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  const [leaveWaitlistOpen, setLeaveWaitlistOpen] = React.useState(false);
  const [kickConfirm, setKickConfirm] = React.useState<GameKickTarget | null>(
    null,
  );
  const [joinMode, setJoinMode] = React.useState<"join" | "edit" | null>(null);
  const [selected, setSelected] = React.useState<BoardPlayer | null>(null);
  const [renaming, setRenaming] = React.useState<{
    userId: string;
    name: string;
    guest?: boolean;
  } | null>(null);
  const [squadTeamId, setSquadTeamId] = React.useState<string | null>(null);
  const autoJoined = React.useRef(false);
  const challenge = game.challenge;

  const board = api.games.footballBoard.useQuery({ gameId });
  const players = board.data?.players ?? [];
  const teams = board.data?.teams ?? null;
  const draft = teams ? null : (board.data?.draft ?? null);
  const names = teams ? bibNames(teams.bibs, locale) : null;
  const draftSideCaptainOf =
    draft && !board.data?.isOrganizer
      ? (board.data?.viewer.captainOf ?? null)
      : null;
  const pickStatus = draft?.pick?.status;
  const runningPick =
    pickStatus === "waiting" || pickStatus === "live" ? pickStatus : null;
  const viewer = players.find((player) => player.isViewer) ?? null;
  const marks = useGameMarks(gameId, board.data?.match?.status === "completed");

  const input: FootballGameDetailsInput = {
    ...game,
    roster: game.roster ?? { users: [], count: 0, cap: game.playersAllowed },
  };
  const model = footballGameDetailsModel(input, now, locale);
  const played = gameIsPlayed(
    { windowEnd: game.windowEnd, matches: game.matches },
    now,
  );
  const price = formatPricePerPlayerFils(game.pricePerPlayerFils, locale);
  const layout = poolLayout(players, game.sideSize, game.playersAllowed);
  const baseLines = footballHeroLines(
    {
      windowStart: game.windowStart,
      windowEnd: game.windowEnd,
      cancelledAt: game.cancelledAt,
      sideSize: game.sideSize,
      venueName: game.venue?.name ?? null,
      pitchName: game.recordedCourts[0]?.name ?? null,
      teamsSet: teams != null && !challenge,
      scored: board.data?.match?.score != null,
      draftSaved: draft != null,
      draftSideCaptainOf:
        draft && draftSideCaptainOf
          ? ofSide(bibNames(draft.bibs, locale), draftSideCaptainOf)
          : null,
    },
    now,
    locale,
  );
  const lines = challenge
    ? {
        ...baseLines,
        subLine: challengeHeroSubLine(
          {
            pitchName: game.recordedCourts[0]?.name ?? null,
            sideSize: game.sideSize,
            windowStart: game.windowStart,
            windowEnd: game.windowEnd,
            posted: challenge.posted,
          },
          locale,
        ),
      }
    : baseLines;

  const savedCustomName = gameCustomName(game);

  async function refreshGame() {
    await utils.games.byId.invalidate({ id: gameId });
    await utils.series.edition.invalidate({ gameId });
    await utils.games.footballBoard.invalidate({ gameId });
    await utils.users.home.invalidate();
    await utils.games.listPublicPickup.invalidate();
    await utils.games.listMyGames.invalidate();
  }

  function refreshRatings() {
    return invalidateRatingReads(utils, { groupId: game.groupId });
  }

  const onError = toastGlobalFormError;
  const register = api.games.register.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async (result) => {
      setJoinMode(null);
      toast.success(gameJoinResultToast(result, locale));
      await refreshGame();
    },
  });
  const setRole = api.games.setFootballRole.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      setJoinMode(null);
      toast.success(m.common.saved);
      await refreshGame();
    },
  });
  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: async () => {
      toast.success(t.scoreConfirmedToast);
      await Promise.all([refreshGame(), refreshRatings()]);
    },
    onError,
  });
  const stampMatch = api.games.stampMatch.useMutation({
    onSuccess: async () => {
      toast.success(m.rating.verifier.stamp.stamped);
      await Promise.all([
        refreshGame(),
        refreshRatings(),
        utils.games.listMatchesToStamp.invalidate(),
      ]);
    },
    onError,
  });
  const leave = api.games.leave.useMutation({
    onSuccess: async () => {
      toast.success(toastCopy.left);
      await refreshGame();
    },
    onError,
  });
  const leaveWaitlist = api.games.leaveWaitlist.useMutation({
    onSuccess: async () => {
      toast.success(toastCopy.leftWaitlist);
      await refreshGame();
    },
    onError,
  });
  const kick = api.games.kick.useMutation({
    onSuccess: refreshGame,
    onError,
  });
  const cancel = api.games.cancel.useMutation({
    onSuccess: async () => {
      toast.success(toastCopy.gameCancelled);
      await refreshGame();
    },
    onError,
  });
  const closeRegistration = api.games.closeRegistration.useMutation({
    onSuccess: async () => {
      toast.success(toastCopy.registrationClosed);
      await refreshGame();
    },
    onError,
  });
  const reopenRegistration = api.games.reopenRegistration.useMutation({
    onSuccess: async () => {
      toast.success(toastCopy.registrationReopened);
      await refreshGame();
    },
    onError,
  });
  const publishDraft = api.games.publishFootballTeams.useMutation({
    onSuccess: () => {
      toast.success(m.webTournament.footballTeams.publishedToast);
    },
    onError,
    onSettled: refreshGame,
  });
  const answerDraft = api.games.answerFootballDraft.useMutation({
    onError,
    onSettled: () => utils.games.footballBoard.invalidate({ gameId }),
  });
  const reportWrongScore = api.games.reportWrongScore.useMutation({
    onSuccess: async () => {
      toast.success(m.webDashboard.game.toast.scoreReopened);
      await refreshGame();
      await refreshRatings();
    },
    onError,
  });
  const editSeries = useGameEditSeries(game);
  const editSections = gameEditSectionsFor({
    format: game.format,
    sport: game.sport,
    groupId: game.groupId,
    tournamentRounds: false,
    booked: game.booking != null,
    challenge: game.challenge != null,
    series: editSeries.shown,
  });
  const edit = useGameEdit({
    gameId,
    game,
    sections: editSections,
    seasons: game.groupSeasons,
    open: editOpen,
    mvpEnabled:
      game.isOrganizer &&
      game.format === "friendly_game" &&
      game.cancelledAt == null,
    onSaved: refreshGame,
    onClose: () => setEditOpen(false),
  });

  const inviteAccess = game.canInvite
    ? gameInviteAccess({
        friendlyChrome: false,
        isOrganizer: game.isOrganizer,
        registrationStatus: game.registrationStatus,
        cancelledAt: game.cancelledAt,
        registrationMode: game.registrationMode,
        partnerRequired: false,
      })
    : { canManage: false, canSendLookup: false };
  const createInviteLink = api.games.createInviteLink.useMutation({
    onSuccess: () => utils.games.getInviteLink.invalidate({ gameId }),
    onError,
  });
  // An Invite link opens for anyone, the Game page only for whoever may
  // already see the Game, so whoever may mint one shares it (ADR-0110). A
  // played Game shares its result instead, or that it was played while no
  // Score is entered.
  function shareGame() {
    if (footballScoreAwaitsConfirmation(board.data?.match)) {
      router.push(shareResultHref(gameId));
      return;
    }
    if (game.phase === "needs_results") {
      void shareLinkWithFeedback(
        utils.games.resultLink
          .fetch({ gameId })
          .then((page) => ({
            text: playedGameShareMessage(game, page.url, locale),
          }))
          .catch(() => null),
        m.webUi.shareResult.messageCopied,
        locale,
      );
      return;
    }
    const mints = gameCanShareInviteLink(game);
    const url = mints
      ? createInviteLink
          .mutateAsync({ gameId })
          .then((link) => link.shortUrl ?? link.inviteUrl)
      : utils.games.resultLink.fetch({ gameId }).then((page) => page.url);
    const toasts = m.webDashboard.game.toast;
    void shareLinkWithFeedback(
      url.then((link) => ({ text: inviteShareText(link) })).catch(() => null),
      mints ? toasts.inviteLinkCopied : toasts.linkCopied,
      locale,
    );
  }
  function inviteShareText(url: string) {
    return gameInviteClipboardText({
      format: game.format,
      registrationMode: game.registrationMode,
      shortUrl: url,
      sport: game.sport,
      roster: {
        gameName: gameDisplayName(game, locale),
        venueName: game.venue?.name ?? t.venueFallback,
        courtName: game.recordedCourts[0]?.name ?? null,
        windowStart: game.windowStart,
        windowEnd: game.windowEnd,
        sides: [],
        shortUrl: url,
        football: {
          sideSize: game.sideSize,
          playersAllowed: game.playersAllowed,
          players,
        },
        levelMinTenths: game.levelMinTenths,
        levelMaxTenths: game.levelMaxTenths,
        waitlist: game.waitlist,
        waitingForApproval: waitingForApprovalNames(game.pendingJoinRequests),
        locale,
      },
    });
  }

  React.useEffect(() => {
    if (openJoin && !autoJoined.current && model.cta?.kind === "join") {
      autoJoined.current = true;
      setJoinMode("join");
    }
  }, [openJoin, model.cta?.kind]);

  function requestKick(request: GameKickRequest) {
    setKickConfirm(
      gameKickTarget(
        {
          registeredPlayers: game.registeredPlayers,
          sides: [],
          waitlist: game.waitlist,
        },
        request,
        locale,
      ),
    );
  }

  const kickCopy = kickConfirm
    ? gameKickConfirmCopy(
        kickConfirm,
        {
          partnerRequired: false,
          drawPosted: false,
        },
        locale,
      )
    : null;
  const gameName = gameDisplayName(game, locale);
  const organizer = model.organizer;
  const cta = model.cta;

  function submitJoin(role: FootballRole, position: FootballPosition) {
    if (joinMode === "edit") {
      setRole.mutate({ gameId, role, position });
    } else {
      register.mutate({ gameId, football: { role, position } });
    }
  }

  const canOpenProfiles = gamePlayersLink(game);
  function onPressPlayer(userId: string) {
    const player = players.find((row) => row.userId === userId);
    if (player && organizer && !player.isViewer) {
      setSelected(player);
    } else if (canOpenProfiles && !player?.guest) {
      router.push(playerProfilePath(userId, "football"));
    }
  }
  const pressPlayer = organizer || canOpenProfiles ? onPressPlayer : undefined;
  const teamsHref = `/dashboard/games/${gameId}/teams`;
  const pickRoomHref = gamePickRoomHref(gameId);
  const shareDraftHref = `/dashboard/games/${gameId}/share-draft`;
  const scoreHref = `/dashboard/games/${gameId}/score`;
  const canMakeTeams =
    game.canMakeTeams && (board.data?.viewer.canMakeTeams ?? false);
  const viewerCode = viewer ? slotCode(viewer, locale) : null;
  const heroMuted =
    model.hero.tone === "ink" ? "text-dim" : "text-muted-foreground";
  const joinSubtitle = [
    lines.dayLine,
    game.sideSize ? m.createGame.sideSize(game.sideSize) : null,
    m.football.board.seatsOpen(layout.openSeats),
  ]
    .filter(Boolean)
    .join(", ");
  const gameInfoRows: FootballInfoRow[] = [
    ...(game.groupName
      ? [{ label: m.game.played.group, value: game.groupName }]
      : []),
    ...seriesFactRows(game.series, m),
    ...(game.season ? [{ label: t.seasonRow, value: game.season.name }] : []),
    ...(price
      ? [
          {
            label: t.pitchCost,
            value:
              price === m.createGame.price.free
                ? price
                : m.game.partner.priceEach(price),
          },
        ]
      : []),
    {
      label: m.common.teams,
      value: teams
        ? footballTeamsMethodLabel(teams.method, locale)
        : m.football.draft.notPublished.value,
    },
    ...(names
      ? [
          {
            label: m.game.played.bibs,
            value: m.game.played.bibsLine(names.slot1, names.slot2),
          },
        ]
      : []),
    {
      label: m.game.played.countsForRatingLabel,
      value: countsForRatingValue(ratingScopeOf(game), locale),
    },
  ];
  const infoRows: FootballInfoRow[] = challenge
    ? challengeInfoRows(challenge, game.sport, game.rated, locale)
    : gameInfoRows;
  const squadSide = challenge?.sides.find(
    (side) => side.teamId === squadTeamId,
  );
  const namableSide = challenge?.viewerCanNameSide
    ? challenge.sides.find(
        (side) => side.teamId === challenge.viewerCanNameSide,
      )
    : undefined;
  const onInk = model.hero.tone === "ink";
  const joinFamily =
    !game.isChallengeGame &&
    (cta?.kind === "join" || cta?.kind === "join_waitlist")
      ? { kind: cta.kind }
      : null;

  const showHeroActions =
    !challenge &&
    (cta?.kind === "registered" ||
      cta?.kind === "waitlisted" ||
      (inviteAccess.canManage && !teams));
  const heroActions = showHeroActions ? (
    <div className="mt-4 space-y-2">
      {cta?.kind === "registered" ? (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 font-semibold">
            {viewerCode ? t.youreInAs(viewerCode) : m.game.cta.youreIn}
          </p>
          {board.data?.match?.score == null && !played ? (
            <Button
              type="button"
              size="sm"
              variant={onInk ? "outline-inverse" : "outline"}
              onClick={() => {
                setRole.reset();
                setJoinMode("edit");
              }}
            >
              {t.change}
            </Button>
          ) : null}
          {played ? null : (
            <Button
              type="button"
              size="sm"
              variant={onInk ? "outline-inverse" : "outline"}
              onClick={() => setLeaveOpen(true)}
            >
              {leaveGameAction(locale)}
            </Button>
          )}
        </div>
      ) : null}
      {cta?.kind === "waitlisted" ? (
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 font-semibold">{cta.title}</p>
          <Button
            type="button"
            size="sm"
            variant={onInk ? "outline-inverse" : "outline"}
            onClick={() => setLeaveWaitlistOpen(true)}
          >
            {leaveWaitlistAction(locale)}
          </Button>
        </div>
      ) : null}
      {inviteAccess.canManage && !teams ? (
        <Button
          type="button"
          size="lg"
          variant={onInk ? "outline-inverse" : "outline"}
          className="w-full"
          onClick={() => setInvitesOpen(true)}
        >
          {t.invitePlayers}
        </Button>
      ) : null}
    </div>
  ) : null;

  const gameHeroBody =
    teams && names ? (
      <>
        <TeamColumns
          players={players}
          bibs={teams.bibs}
          names={names}
          balanceOn={board.data?.balanceOn ?? "ovr"}
          muted={heroMuted}
          sideCaptains={teams.captains}
          onOpenPlayer={pressPlayer}
        />
        <p className={`${heroMuted} text-meta mt-3`}>
          {[
            viewerSideLine(
              board.data?.viewer ?? { sideIndex: null },
              players,
              names,
              locale,
            ),
            t.captainsPickBeforeKickoff,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
        {heroActions}
      </>
    ) : (
      <>
        <div
          className={`border-t pt-4 ${onInk ? "border-dimrule" : "border-rule"}`}
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className={`${heroMuted} text-meta`}>{t.playersIn}</p>
              <p className="flex items-baseline gap-1.5">
                <span className="font-expanded text-display tabular-nums leading-none">
                  {players.length}
                </span>
                <span className={heroMuted}>{t.ofSeats(layout.seats)}</span>
              </p>
            </div>
            <p className={`${heroMuted} text-meta text-end`}>
              {t.teamsByOrganizer}
            </p>
          </div>
          <div className="mt-3">
            <SeatBar
              seats={layout.seats}
              filled={players.length}
              tone={model.hero.tone}
            />
          </div>
        </div>
        {heroActions}
      </>
    );

  const heroBody = challenge ? (
    <div
      className={`border-t pt-[18px] ${onInk ? "border-dimrule" : "border-rule"}`}
    >
      <ChallengeTeamVsTeam
        sides={challenge.sides}
        sport={game.sport}
        tone={model.hero.tone}
      />
      <ChallengeSquads
        sides={challenge.sides}
        tone={model.hero.tone}
        action={
          namableSide?.teamId
            ? {
                ...squadButtonCopy(
                  namableSide.named.length,
                  namableSide.name ?? m.team.memberFallback,
                  locale,
                ),
                onClick: () => setSquadTeamId(namableSide.teamId),
              }
            : undefined
        }
      />
    </div>
  ) : (
    gameHeroBody
  );

  const score = board.data?.match?.score ?? null;
  const boardMatch = game.matches.find(
    (match) => match.id === board.data?.match?.id,
  );
  const playedModel =
    teams && names && score && board.data?.match?.status === "completed"
      ? playedFootballModel(
          {
            players,
            bibs: teams.bibs,
            score,
            confirmed: board.data.match.confirmed,
            enteredByName: board.data.match.enteredByName,
            teamsMethod: teams.method,
            sideSize: game.sideSize,
            windowStart: game.windowStart,
            windowEnd: game.windowEnd,
            venue: game.venue,
            courtName: game.recordedCourts[0]?.name ?? null,
            groupName: game.groupName,
            genderTag: game.genderTag,
            rated: game.rated,
            ratingImpact: game.ratingImpact,
            stoodUnconfirmed: boardMatch?.stoodUnconfirmed ?? false,
            stampedByName: boardMatch?.stamp?.verifierName ?? null,
          },
          locale,
        )
      : null;
  const canAddPlayer = game.canAddPlayer && organizerCanAddPlayer(game);
  const playedMatchId = playedModel ? board.data?.match?.id : undefined;
  const wrongScore = playedMatchId
    ? footballReportWrongScoreAction(game, locale)
    : null;
  const menu = organizer ? (
    <GameActionsSheet
      title={savedCustomName ?? m.football.details.fallbackTitle}
      description={lines.dayLine}
      triggerClassName={
        playedModel || model.hero.tone === "ink"
          ? ACTION_MENU_INK_BOXED_TRIGGER
          : ACTION_MENU_PAPER_BOXED_TRIGGER
      }
      groups={[
        [
          {
            key: "edit",
            label: editGameAction(locale),
            icon: PencilIcon,
            onSelect: () => setEditOpen(true),
          },
          ...(canMakeTeams
            ? [
                {
                  key: "teams",
                  label: teams
                    ? m.webTournament.footballTeams.editTeams
                    : runningPick
                      ? m.football.pick.inProgress.open
                      : draft
                        ? m.webTournament.footballTeams.editDraft
                        : m.webTournament.footballTeams.makeTeams,
                  icon: ShirtIcon,
                  href: runningPick ? pickRoomHref : teamsHref,
                },
              ]
            : []),
          ...(challenge
            ? []
            : [
                organizer.registration === "reopen"
                  ? {
                      key: "reopen_registration",
                      label: reopenRegistrationAction(locale),
                      icon: LockOpenIcon,
                      disabled: reopenRegistration.isPending,
                      onSelect: () => reopenRegistration.mutate({ gameId }),
                    }
                  : {
                      key: "close_registration",
                      label: closeRegistrationAction(locale),
                      icon: LockIcon,
                      disabled: closeRegistration.isPending,
                      onSelect: () => closeRegistration.mutate({ gameId }),
                    },
              ]),
          ...(inviteAccess.canManage
            ? [
                {
                  key: "invite",
                  label: m.tournament.home.inviteAction,
                  icon: UserRoundPlusIcon,
                  onSelect: () => setInvitesOpen(true),
                },
              ]
            : []),
          ...(canAddPlayer
            ? [
                {
                  key: "add_player",
                  label: m.group.addPlayer.action,
                  icon: UserPlusIcon,
                  onSelect: () => setAddPlayerOpen(true),
                },
              ]
            : []),
          ...(tvRow ? [tvRow] : []),
          ...(wrongScore
            ? [
                {
                  key: wrongScore.kind,
                  label: wrongScore.label,
                  hint: wrongScore.consequence,
                  icon: FlagIcon,
                  disabled: !wrongScore.enabled,
                  onSelect: () => setReportWrongScoreOpen(true),
                },
              ]
            : []),
        ],
        [
          {
            key: "cancel",
            label: organizer.cancelLabel,
            icon: Ban,
            tone: "danger",
            onSelect: () => setCancelOpen(true),
          },
        ],
      ]}
    />
  ) : null;

  return (
    <DashboardShell
      title={m.football.details.fallbackTitle}
      hidePageHeader
      hideMobileTopBar
      isSubPage={true}
      hideNav={true}
    >
      <div
        className={cn(
          "space-y-6",
          game.cancelledAt != null && "max-md:pt-4",
          joinFamily && !playedModel && "max-lg:pb-20",
        )}
      >
        {game.cancelledAt ? (
          <section
            role="status"
            className="bg-destructive/10 text-destructive rounded-xl p-4"
          >
            <div className="flex gap-3">
              <Ban
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0"
                strokeWidth={2}
              />
              <p className="text-title font-semibold tracking-[-0.01em]">
                {t.cancelledHeading}
              </p>
            </div>
          </section>
        ) : null}

        {playedModel ? (
          <PlayedGameView
            gameId={gameId}
            menu={menu ?? undefined}
            hero={{
              dateLine: playedModel.dateLine,
              tag: playedModel.tag,
              result: playedModel.result,
              venueLine: playedModel.venueLine,
              whenLine: playedModel.whenLine,
              you: playedModel.you,
              avatar: viewer
                ? { name: viewer.name, image: viewer.image }
                : null,
              series: game.series,
            }}
            board={
              <PlayedFootballBoard
                sides={playedModel.board}
                hasWinner={playedModel.result.hasWinner}
                scorers={playedModel.scorers}
              />
            }
            heroFooter={
              <MvpRow marks={marks} canOpenProfile={canOpenProfiles} />
            }
            seriesCard={
              game.series ? (
                <SeriesGameCard gameId={gameId} game="played" />
              ) : null
            }
            task={
              <>
                {teams && names && (board.data?.match?.log.length ?? 0) > 0 ? (
                  <FootballMatchLogCard
                    lines={board.data?.match?.log ?? []}
                    players={players}
                    names={names}
                    confirmedByName={board.data?.match?.confirmedByName ?? null}
                  />
                ) : null}
                <GamePaymentsSection
                  gameId={gameId}
                  tracked={gamePaymentsTracked(game)}
                />
                <OvrImpactCard ratingImpact={game.ratingImpact} />
                <RateGameCard gameId={gameId} window={game.ratingWindow} />
                <PerformanceResultCard
                  gameId={gameId}
                  window={game.ratingWindow}
                />
                <RatingSummaryCard
                  gameId={gameId}
                  window={game.ratingWindow}
                  isOrganizer={game.isOrganizer}
                />
              </>
            }
            marks={<MarksSection marks={marks} />}
            album={
              <GameAlbumSections
                gameId={gameId}
                place={playedModel.venueLine ?? ""}
                context={playedModel.dateLine}
              />
            }
            columns={playedModel.columns}
            unplaced={playedModel.unplaced}
            facts={playedModel.facts}
            dispute={<MatchDisputeRow match={boardMatch} />}
            onPressPlayer={
              pressPlayer ? (row) => pressPlayer(row.userId) : undefined
            }
          />
        ) : (
          <FootballGameHeroCard
            tone={model.hero.tone}
            lines={lines}
            series={game.series}
            genderTag={game.genderTag}
            joinSettings={game}
            tag={
              ratingScopeOf(game) === "temba"
                ? (ratingScopeTag(game, locale) ?? undefined)
                : challenge
                  ? m.challenge.gameDetails.tag
                  : undefined
            }
            actions={
              game.cancelledAt ? (
                menu
              ) : (
                <>
                  <GameShareButton onShare={shareGame} tone={model.hero.tone} />
                  {menu}
                </>
              )
            }
          >
            {heroBody}
          </FootballGameHeroCard>
        )}
        {!playedModel && game.series ? (
          <SeriesGameCard gameId={gameId} game="played" />
        ) : null}
        <GameTvCardSlot />

        {joinFamily && !playedModel ? (
          <div className="max-lg:contents">
            <FriendlyGameCtaBar
              family={joinFamily}
              lines={
                joinFamily.kind === "join"
                  ? {
                      title: m.football.board.seatsOpen(layout.openSeats),
                      subline:
                        price && price !== m.createGame.price.free
                          ? m.game.partner.priceEach(price)
                          : null,
                    }
                  : null
              }
              joinLabel={
                game.viewerNeedsApproval
                  ? m.game.joinApproval.requestToJoin
                  : undefined
              }
              joinPending={register.isPending && joinMode == null}
              waitlistPending={register.isPending && joinMode == null}
              onJoin={() => {
                register.reset();
                setJoinMode("join");
              }}
              onJoinWaitlist={() => {
                if (register.isPending) {
                  return;
                }
                register.mutate({ gameId }, { onError });
              }}
              onLeaveWaitlist={() => setLeaveWaitlistOpen(true)}
              onAddResult={() => undefined}
            />
          </div>
        ) : null}

        {game.cancelledAt ? null : <GameLevelRangePanel game={game} />}

        {board.error ? (
          <p role="alert" className="text-destructive text-meta">
            {t.lineupLoadFailed} {board.error.message}
          </p>
        ) : null}

        {board.data &&
        !teams &&
        !draft &&
        !game.isOrganizer &&
        !challenge &&
        !game.cancelledAt ? (
          <section className="border-rule bg-paper space-y-1 rounded-xl border p-5">
            <h2 className="font-semibold">
              {m.football.draft.notPublished.title}
            </h2>
            <p className="text-muted-foreground text-meta">
              {m.football.draft.notPublished.body}
            </p>
          </section>
        ) : null}

        {draft ? (
          <section className="space-y-3">
            <TeamColumns
              players={withDraftSides(players, draft.sides)}
              bibs={draft.bibs}
              names={bibNames(draft.bibs, locale)}
              balanceOn={board.data?.balanceOn ?? "ovr"}
              sideCaptains={draft.captains}
              onOpenPlayer={pressPlayer}
            />
            <p className="text-muted-foreground text-meta">
              {draftSideCaptainOf
                ? footballDraftCaptainViewLine(draft, game, locale)
                : footballDraftVisibilityLine(
                    game,
                    draft.captains.slot1 != null ||
                      draft.captains.slot2 != null,
                    locale,
                  )}
            </p>
            {runningPick ? (
              <FootballPickInProgressCard
                status={runningPick}
                href={pickRoomHref}
              />
            ) : draftSideCaptainOf ? (
              <FootballCaptainDraftPanel
                draft={draft}
                side={draftSideCaptainOf}
                players={players}
                balanceOn={board.data?.balanceOn ?? "ovr"}
                pending={
                  answerDraft.isPending
                    ? (answerDraft.variables?.answer ?? "undo")
                    : null
                }
                onAnswer={(answer, note) =>
                  answerDraft.mutate({ gameId, answer, note })
                }
                shareHref={shareDraftHref}
              />
            ) : (
              <FootballDraftCard
                draft={draft}
                players={players}
                game={game}
                publishPending={publishDraft.isPending}
                onPublish={() =>
                  publishDraft.mutate({
                    gameId,
                    method: draft.method,
                    bibs: draft.bibs,
                    slot1: draft.sides.slot1,
                    slot2: draft.sides.slot2,
                    captains: draft.captains,
                    draftUpdatedAt: draft.updatedAt,
                  })
                }
                shareHref={shareDraftHref}
                editHref={teamsHref}
              />
            )}
          </section>
        ) : null}

        {!teams && !draft ? (
          <section
            aria-labelledby="football-players-heading"
            className="space-y-3"
          >
            <PoolSections
              players={layout.pool}
              seats={layout.seats}
              headingId="football-players-heading"
              onOpenPlayer={pressPlayer}
            />
            <p className="text-muted-foreground text-meta">{t.positionsNote}</p>
          </section>
        ) : null}

        {teams && names && !playedModel ? (
          <FootballScoreCard
            bibs={teams.bibs}
            names={names}
            players={players}
            match={board.data?.match ?? null}
            canEnterScore={board.data?.viewer.canEnterScore ?? false}
            canConfirm={board.data?.viewer.canConfirm ?? false}
            canConfirmAsOrganizer={
              board.data?.viewer.canConfirmAsOrganizer ?? false
            }
            confirmWindowLine={scoreConfirmWindowLine(
              game.confirmWindow,
              now,
              locale,
            )}
            confirmPending={confirmScore.isPending}
            canStamp={boardMatch?.canStamp ?? false}
            stampPending={stampMatch.isPending}
            scoreHref={scoreHref}
            onConfirm={() => {
              const matchId = board.data?.match?.id;
              if (matchId) {
                confirmScore.mutate({ gameId, matchId });
              }
            }}
            onStamp={() => {
              if (boardMatch) {
                stampMatch.mutate({ matchId: boardMatch.id });
              }
            }}
          />
        ) : null}

        {playedModel ? null : (
          <GamePaymentsSection
            gameId={gameId}
            tracked={gamePaymentsTracked(game)}
          />
        )}

        {playedModel ? null : <FootballInfoRows rows={infoRows} />}

        {canMakeTeams ? (
          <section className="border-rule bg-paper flex items-center justify-between gap-3 rounded-xl border p-5">
            <div>
              <h2 className="font-medium">{m.common.teams}</h2>
              <p className="text-muted-foreground text-meta">
                {teams
                  ? footballTeamsMethodLabel(teams.method, locale)
                  : runningPick
                    ? m.football.pick.inProgress.title
                    : draft
                      ? t.draftSaved
                      : t.teamsNotSetYet}
              </p>
            </div>
            <Button asChild>
              <Link href={runningPick ? pickRoomHref : teamsHref}>
                {teams
                  ? m.webTournament.footballTeams.editTeams
                  : runningPick
                    ? m.football.pick.inProgress.open
                    : draft
                      ? m.webTournament.footballTeams.editDraft
                      : m.webTournament.footballTeams.makeTeams}
              </Link>
            </Button>
          </section>
        ) : null}

        {organizer && model.waitlistRows.length > 0 ? (
          <section
            aria-labelledby="football-waitlist-heading"
            className="space-y-3"
          >
            <h2
              id="football-waitlist-heading"
              className="text-title font-semibold tracking-[-0.01em]"
            >
              {t.waitlistHeading}
            </h2>
            <RowList>
              {game.waitlist.map((entry) => (
                <ListRow
                  key={entry.id}
                  leading={
                    <UserAvatar
                      name={entry.name}
                      image={entry.image}
                      size="lg"
                    />
                  }
                  title={entry.name}
                  trailing={
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={kick.isPending}
                      aria-label={m.webTournament.kickName(entry.name)}
                      onClick={() => requestKick({ waitlistId: entry.id })}
                    >
                      {kickAction(locale)}
                    </Button>
                  }
                />
              ))}
            </RowList>
          </section>
        ) : null}
      </div>

      <FootballJoinDialog
        open={joinMode != null}
        onOpenChange={(next) => {
          if (!next) {
            setJoinMode(null);
          }
        }}
        mode={joinMode ?? "join"}
        subtitle={joinSubtitle}
        players={players}
        viewer={{
          role: viewer?.role ?? null,
          position: viewer?.position ?? null,
        }}
        price={price}
        teamsLine={teams ? t.teamsSet : t.teamsMadeByOrganizer}
        pending={register.isPending || setRole.isPending}
        viewerNeedsApproval={game.viewerNeedsApproval}
        error={
          (joinMode === "edit" ? setRole.error : register.error)?.message ??
          null
        }
        onSubmit={submitJoin}
      />
      {canAddPlayer || addPlayerOpen ? (
        <AddPlayerDialog
          open={addPlayerOpen}
          onOpenChange={setAddPlayerOpen}
          gameId={gameId}
          placement="football"
          sides={[]}
          groupName={game.groupName}
          onAdded={refreshGame}
        />
      ) : null}
      <FootballPlayerDialog
        player={selected}
        canOpenProfile={canOpenProfiles}
        onOpenChange={(next) => {
          if (!next) {
            setSelected(null);
          }
        }}
        onRemove={(userId) => {
          setSelected(null);
          requestKick({ userId });
        }}
        canRename={
          selected != null &&
          game.registeredPlayers.some(
            (player) => player.id === selected.userId && player.canRename,
          )
        }
        onRename={(player) => {
          setSelected(null);
          setRenaming(player);
        }}
      />
      {organizer ? (
        <RenameUnclaimedPlayerDialog
          player={renaming}
          onClose={() => setRenaming(null)}
        />
      ) : null}

      {organizer ? (
        <GameEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          edit={edit}
          sections={editSections}
          context={{
            venueName: game.venue?.name ?? null,
            courtName:
              game.booking?.courtName ?? game.recordedCourts[0]?.name ?? null,
            groupName: game.groupName,
            joined: game.registeredUserCount,
            teams: null,
            seasons: game.groupSeasons,
            canChangeSeason: game.canChangeSeason,
            series: editSeries.context,
            rounds: null,
          }}
        />
      ) : null}

      {inviteAccess.canManage ? (
        <InviteDoorDialog
          door={{
            kind: "game",
            gameId,
            canLookup: inviteAccess.canSendLookup,
            canLink: true,
            subtitle: gameInviteSubtitle(
              {
                windowStart: game.windowStart,
                courtName: game.recordedCourts[0]?.name ?? null,
                venueName: game.venue?.name ?? null,
                sides: [],
              },
              locale,
            ),
            shareMessage: inviteShareText,
          }}
          open={invitesOpen}
          onOpenChange={setInvitesOpen}
        />
      ) : null}

      {squadSide?.teamId ? (
        <NameSquadDialog
          open
          onOpenChange={(next) => {
            if (!next) {
              setSquadTeamId(null);
            }
          }}
          gameId={gameId}
          teamId={squadSide.teamId}
          sideSize={squadSide.sideSize}
          kickoff={game.windowStart}
          namedUserIds={squadSide.named.map((player) => player.userId)}
          onSaved={() =>
            Promise.all([refreshGame(), utils.challenges.invalidate()])
          }
        />
      ) : null}

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={t.cancelTitle(gameName)}
        description={cancelGameConsequence(model.rosterRows.length, locale)}
        confirmLabel={cancelGameAction(locale)}
        pending={cancel.isPending}
        onConfirm={async () => {
          await cancel.mutateAsync({ gameId });
        }}
      />
      <ConfirmDialog
        open={reportWrongScoreOpen}
        onOpenChange={setReportWrongScoreOpen}
        title={m.webDashboard.game.reportWrongScoreTitle}
        description={reportWrongScoreConsequence(locale)}
        confirmLabel={reportWrongScoreAction(locale)}
        pending={reportWrongScore.isPending}
        onConfirm={async () => {
          if (!playedMatchId) {
            return;
          }
          await reportWrongScore.mutateAsync({
            gameId,
            matchId: playedMatchId,
          });
        }}
      />
      <ConfirmDialog
        open={leaveOpen}
        onOpenChange={setLeaveOpen}
        title={t.leaveTitle(gameName)}
        description={leaveGameConsequence(locale)}
        confirmLabel={leaveGameAction(locale)}
        pending={leave.isPending}
        onConfirm={async () => {
          await leave.mutateAsync({ gameId });
        }}
      />
      <ConfirmDialog
        open={leaveWaitlistOpen}
        onOpenChange={setLeaveWaitlistOpen}
        title={t.leaveWaitlistTitle}
        description={leaveWaitlistConsequence(locale)}
        confirmLabel={leaveWaitlistAction(locale)}
        pending={leaveWaitlist.isPending}
        onConfirm={async () => {
          await leaveWaitlist.mutateAsync({ gameId });
        }}
      />
      <ConfirmDialog
        open={kickConfirm != null}
        onOpenChange={(open) => {
          if (!open) {
            setKickConfirm(null);
          }
        }}
        title={kickCopy?.title ?? t.kickPlayerTitle}
        description={kickCopy?.description}
        confirmLabel={kickAction(locale)}
        pending={kick.isPending}
        onConfirm={async () => {
          if (!kickConfirm) {
            return;
          }
          await kick.mutateAsync(
            kickConfirm.kind === "player"
              ? { gameId, userId: kickConfirm.userId }
              : { gameId, waitlistId: kickConfirm.waitlistId },
          );
          toast.success(kickedToast(kickConfirm.name, locale));
        }}
      />
    </DashboardShell>
  );
}
