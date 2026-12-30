import { organizerCanAddPlayer } from "@repo/domain/add-player-by-phone";
import { squadButtonCopy } from "@repo/domain/matchday-squad";
import { challengeHeroSubLine } from "@repo/domain/challenge-game-details";
import { ratingScopeOf, ratingScopeTag } from "@repo/domain/game-rating-impact";
import { countsForRatingValue } from "@repo/domain/game-rating-scope";
import { gameEditSectionsFor } from "@repo/domain/game-edit-form";
import { footballReportWrongScoreAction } from "@repo/domain/friendly-game-actions";
import {
  gameOrganizerRequests,
  gameRequestsVisible,
} from "@repo/domain/game-requests";
import { waitingForApprovalNames } from "@repo/domain/game-invite-share-message";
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
  gameJoinResultToast,
  gameToast,
  kickAction,
  kickedToast,
  leaveGameAction,
  leaveGameConsequence,
  leaveWaitlistAction,
  leaveWaitlistConsequence,
  reportWrongScoreAction,
  reportWrongScoreConsequence,
} from "@repo/domain/game-copy";
import {
  gameKickConfirmCopy,
  gameKickTarget,
  type GameKickRequest,
} from "@repo/domain/game-kick-confirm";
import { gameInviteAccess } from "@repo/domain/invites";
import { levelRangeRequestCard } from "@repo/domain/level-range-request";
import { scoreConfirmWindowLine } from "@repo/domain/friendly-game-score";
import {
  gameIsPlayed,
  playedFootballModel,
  type PlayedRow,
} from "@repo/domain/played-game";
import { formatPricePerPlayerFils } from "@repo/domain/price-per-player";
import { gamePaymentsTracked } from "@repo/domain/game-payments";
import { useRouter, useSegments, type Href } from "expo-router";
import { Share } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import {
  bibNames,
  footballHeroLines,
  ofSide,
  poolLayout,
  slotCode,
  viewerSideLine,
  type BoardPlayer,
} from "@repo/domain/football-board";
import { seriesFactRows } from "@repo/domain/series-fact-row";
import { CaptainDraftPanel } from "../football/captain-draft-panel";
import { DraftCard } from "../football/draft-card";
import { PickInProgressCard } from "../football/pick-in-progress-card";
import { footballPickRoomPath } from "../games/games-model";
import { InfoRows, type InfoRow } from "../football/info-rows";
import { FootballJoinSheet } from "../football/join-sheet";
import { PlayerSheet } from "../football/player-sheet";
import { PoolSections } from "../football/pool-grid";
import { FootballScoreCard } from "../football/score-card";
import { TeamColumns } from "../football/team-columns";
import { useNow } from "../games/use-now";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { InviteDoorSheet } from "../invites/invite-door-sheet";
import { InviteIconEntry } from "../invites/invite-entry";
import { MarksSection } from "../marks/marks-section";
import { MvpRow } from "../marks/mvp-row";
import { useGameMarks } from "../marks/use-game-marks";
import { GameAlbumSections } from "../game-album/game-album-sections";
import { GamePaymentsSection } from "../game-payments/game-payments-section";
import { useGameAlbum } from "../game-album/use-game-album";
import { PlayedFootballBoard } from "../played-game/played-football-board";
import { footballScoreAwaitsConfirmation } from "@repo/domain/game-result-share";
import { sharePath } from "../played-game/played-friendly-game";
import { shareDraftPath } from "../share-draft/share-draft-screen";
import { MatchDisputeSection } from "../played-game/match-dispute-section";
import { PlayedGameView } from "../played-game/played-game-view";
import {
  PlayedMenuSheet,
  type PlayedMenuItem,
} from "../played-game/played-menu-sheet";
import { PlayedPlayerSheet } from "../played-game/played-player-sheet";
import { gamePlayersLink } from "../player-profile/game-player-links";
import { playerPath } from "../player-profile/player-path";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { Screen } from "../primitives/screen";
import { HeaderIconButton } from "../primitives/screen-header";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { SeriesGameCard } from "../series/series-game-card";
import { invalidateRatingReads } from "../trpc/invalidate-rating-reads";
import { api, type RouterOutputs } from "../trpc/react";
import { AddPlayerSheet } from "./add-player-sheet";
import { BottomBar } from "./bottom-bar";
import { ConfirmSheet, type ConfirmRequest } from "./confirm-sheet";
import { gameTitle } from "./details-model";
import { FootballHero, SeatBar } from "./football-hero";
import { FootballOrganizerCard } from "./football-organizer-card";
import { RequestsSection } from "./organizer-card";
import { OvrImpactCard } from "./ovr-impact-card";
import { PerformanceResultCard } from "./performance-result-card";
import { RateGameCard } from "./rate-game-card";
import { RatingSummaryCard } from "./rating-summary-card";
import { GameEditSheet } from "./game-edit-sheet";
import { useGameEditSeries } from "./use-game-edit-series";
import { JoinNoticeCard } from "./join-notice-card";
import { PublicDoorBar, PublicDoorCard } from "./public-door";
import { LevelRequestCard } from "./level-request-card";
import { challengeInfoRows } from "./challenge-details-card";
import { NameSquadSheet } from "./name-squad-sheet";
import { ChallengeSquads } from "./squad-grid";
import { useShareGame } from "./use-share-game";
import { useSharePlayedGame } from "./use-share-played-game";
import { TeamVsTeamRow } from "./team-vs-team-row";
import { useGameEdit } from "./use-game-edit";
import { useRequestDecisions } from "./use-request-decisions";

type FootballGame = RouterOutputs["games"]["byId"];

const SECTION_GAP = 16;
const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

function SectionHead({ title, meta }: { title: string; meta?: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <Text size="title" weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      {meta ? (
        <Text size="meta" tone="muted">
          {meta}
        </Text>
      ) : null}
    </View>
  );
}

export function FootballGameDetails({
  gameId,
  game,
  openJoin,
  openAddPhotos = false,
  refreshing,
  onRefresh,
}: {
  gameId: string;
  game: FootballGame;
  openJoin: boolean;
  /** Opened from the Played list's Add photos. */
  openAddPhotos?: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const m = useMessages();
  const copy = m.mobileGameDetails;
  const locale = useLocale();
  const router = useRouter();
  const segments = useSegments();
  const toast = useToast();
  const utils = api.useUtils();
  const now = useNow();
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [addPlayerOpen, setAddPlayerOpen] = useState(false);
  const [joinMode, setJoinMode] = useState<"join" | "edit" | null>(null);
  const [selected, setSelected] = useState<BoardPlayer | null>(null);
  const [playedMenuOpen, setPlayedMenuOpen] = useState(false);
  const [playedSelected, setPlayedSelected] = useState<PlayedRow | null>(null);
  const [squadTeamId, setSquadTeamId] = useState<string | null>(null);
  const autoJoined = useRef(false);
  const challenge = game.challenge;

  const board = api.games.footballBoard.useQuery(
    { gameId },
    REFETCH_ON_FOREGROUND,
  );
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
  const preferences = api.users.onboardingState.useQuery().data;
  const marks = useGameMarks(gameId, board.data?.match?.status === "completed");
  const album = useGameAlbum(gameId, board.data?.match?.status === "completed");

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
  const paymentsTracked = gamePaymentsTracked(game);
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
  const shareGame = useShareGame(gameId);
  const sharePlayedGame = useSharePlayedGame(gameId);

  const refresh = () =>
    Promise.all([
      utils.games.byId.invalidate({ id: gameId }),
      utils.series.edition.invalidate({ gameId }),
      utils.games.footballBoard.invalidate({ gameId }),
      utils.games.listMyGames.invalidate(),
      utils.games.listPublicPickup.invalidate(),
      utils.users.home.invalidate(),
    ]);
  const refreshRatings = () =>
    invalidateRatingReads(utils, { groupId: game.groupId });
  const failure = (error: { message: string }) => toast.show(error.message);
  const settled = async () => {
    setConfirm(null);
    setSelected(null);
    await refresh();
  };

  const register = api.games.register.useMutation({
    onSuccess: (result) => {
      setJoinMode(null);
      toast.show(gameJoinResultToast(result, locale));
    },
    onSettled: refresh,
  });
  const decisions = useRequestDecisions({ refresh });
  const requests =
    gameRequestsVisible(game) && !game.cancelledAt
      ? gameOrganizerRequests(game, locale, now)
      : null;
  const setRole = api.games.setFootballRole.useMutation({
    onSuccess: () => {
      setJoinMode(null);
      toast.show(m.common.saved);
    },
    onSettled: refresh,
  });
  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: () => toast.show(copy.toast.scoreConfirmed),
    onError: failure,
    onSettled: () => Promise.all([refresh(), refreshRatings()]),
  });
  const stampMatch = api.games.stampMatch.useMutation({
    onSuccess: () => toast.show(m.rating.verifier.stamp.stamped),
    onError: failure,
    onSettled: () =>
      Promise.all([
        refresh(),
        refreshRatings(),
        utils.games.listMatchesToStamp.invalidate(),
      ]),
  });
  const leave = api.games.leave.useMutation({
    onSuccess: () => toast.show(gameToast(locale).left),
    onError: failure,
    onSettled: settled,
  });
  const leaveWaitlist = api.games.leaveWaitlist.useMutation({
    onSuccess: () => toast.show(gameToast(locale).leftWaitlist),
    onError: failure,
    onSettled: settled,
  });
  const kick = api.games.kick.useMutation({
    onError: failure,
    onSettled: settled,
  });
  const cancel = api.games.cancel.useMutation({
    onSuccess: () => toast.show(gameToast(locale).gameCancelled),
    onError: failure,
    onSettled: settled,
  });
  const closeRegistration = api.games.closeRegistration.useMutation({
    onSuccess: () => toast.show(gameToast(locale).registrationClosed),
    onError: failure,
    onSettled: refresh,
  });
  const reopenRegistration = api.games.reopenRegistration.useMutation({
    onSuccess: () => toast.show(gameToast(locale).registrationReopened),
    onError: failure,
    onSettled: refresh,
  });
  const requestLevel = api.games.requestLevelRange.useMutation({
    onSuccess: () => toast.show(m.level.request.sent),
    onError: failure,
    onSettled: refresh,
  });
  const levelCard = game.cancelledAt
    ? null
    : levelRangeRequestCard(game, locale);
  const publishDraft = api.games.publishFootballTeams.useMutation({
    onSuccess: () => toast.show(m.mobileTournament.makeTeams.published),
    onError: failure,
    onSettled: refresh,
  });
  const answerDraft = api.games.answerFootballDraft.useMutation({
    onError: failure,
    onSettled: () => utils.games.footballBoard.invalidate({ gameId }),
  });
  const reportWrongScore = api.games.reportWrongScore.useMutation({
    onSuccess: () => toast.show(copy.toast.scoreReopened),
    onError: failure,
    onSettled: async () => {
      await settled();
      await refreshRatings();
    },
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
    mvpEnabled: model.organizer != null && game.format === "friendly_game",
    onSaved: refresh,
    onClose: () => setEditOpen(false),
  });

  useEffect(() => {
    if (openJoin && !autoJoined.current && model.cta?.kind === "join") {
      autoJoined.current = true;
      setJoinMode("join");
    }
  }, [openJoin, model.cta?.kind]);

  function askLeave() {
    setConfirm({
      title: copy.confirm.leaveTitle(gameTitle(game, locale)),
      description: leaveGameConsequence(locale),
      confirmLabel: leaveGameAction(locale),
      onConfirm: () => leave.mutate({ gameId }),
    });
  }

  function askLeaveWaitlist() {
    setConfirm({
      title: copy.confirm.leaveWaitlistTitle(leaveWaitlistAction(locale)),
      description: leaveWaitlistConsequence(locale),
      confirmLabel: leaveWaitlistAction(locale),
      onConfirm: () => leaveWaitlist.mutate({ gameId }),
    });
  }

  function askKick(request: GameKickRequest) {
    const target = gameKickTarget(
      {
        registeredPlayers: game.registeredPlayers,
        sides: [],
        waitlist: game.waitlist,
      },
      request,
      locale,
    );
    const kickCopy = gameKickConfirmCopy(
      target,
      { partnerRequired: false, drawPosted: false },
      locale,
    );
    setSelected(null);
    setConfirm({
      title: kickCopy.title,
      description: kickCopy.description,
      confirmLabel: kickAction(locale),
      onConfirm: () =>
        kick.mutate(
          target.kind === "player"
            ? { gameId, userId: target.userId }
            : { gameId, waitlistId: target.waitlistId },
          { onSuccess: () => toast.show(kickedToast(target.name, locale)) },
        ),
    });
  }

  function askCancel() {
    setConfirm({
      title: copy.confirm.cancelTitle(gameTitle(game, locale)),
      description: cancelGameConsequence(model.rosterRows.length, locale),
      confirmLabel: model.organizer?.cancelLabel ?? cancelGameAction(locale),
      onConfirm: () => cancel.mutate({ gameId }),
    });
  }

  function askReportWrongScore(matchId: string) {
    setConfirm({
      title: copy.confirm.reportWrongScoreTitle,
      description: reportWrongScoreConsequence(locale),
      confirmLabel: reportWrongScoreAction(locale),
      onConfirm: () => reportWrongScore.mutate({ gameId, matchId }),
    });
  }

  function submitJoin(role: FootballRole, position: FootballPosition) {
    if (joinMode === "edit") {
      setRole.mutate({ gameId, role, position });
    } else {
      register.mutate({ gameId, football: { role, position } });
    }
  }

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
  const canAddPlayer = game.canAddPlayer && organizerCanAddPlayer(game);
  const canOpenProfile = gamePlayersLink(game);
  const openProfile = (userId: string) => {
    if (players.some((row) => row.userId === userId && row.guest)) {
      return;
    }
    router.push(playerPath(segments, userId, "football"));
  };
  const onPressPlayer = (userId: string) => {
    const player = players.find((row) => row.userId === userId);
    if (player && model.organizer && !player.isViewer) {
      setSelected(player);
    } else if (canOpenProfile) {
      openProfile(userId);
    }
  };
  const teamsPath = `/games/${gameId}/teams` as Href;
  const pickRoomPath = footballPickRoomPath(gameId) as Href;
  const scorePath = `/games/${gameId}/score` as Href;
  const viewerCode = viewer ? slotCode(viewer, locale) : null;
  const subtitle = [
    lines.dayLine,
    game.sideSize ? m.createGame.sideSize(game.sideSize) : null,
    m.football.board.seatsOpen(layout.openSeats),
  ]
    .filter(Boolean)
    .join(copy.listSeparator);

  const gameInfoRows: InfoRow[] = [
    ...(game.groupName
      ? [{ label: copy.football.group, value: game.groupName }]
      : []),
    ...seriesFactRows(game.series, m),
    ...(game.season
      ? [{ label: copy.football.season, value: game.season.name }]
      : []),
    ...(price
      ? [
          {
            label: copy.football.pitchCost,
            value:
              price === m.createGame.price.free
                ? price
                : m.game.partner.priceEach(price),
          },
        ]
      : []),
    {
      label: copy.football.teams,
      value: teams
        ? footballTeamsMethodLabel(teams.method, locale)
        : m.football.draft.notPublished.value,
    },
    ...(names
      ? [
          {
            label: copy.football.bibs,
            value: m.game.played.bibsLine(names.slot1, names.slot2),
          },
        ]
      : []),
    {
      label: m.game.partner.countsForRating,
      value: countsForRatingValue(ratingScopeOf(game), locale),
    },
  ];
  const infoRows = challenge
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

  const showHeroActions =
    !challenge &&
    (model.cta?.kind === "registered" ||
      model.cta?.kind === "waitlisted" ||
      (inviteAccess.canManage && !teams));
  const heroActions = showHeroActions ? (
    <View style={{ gap: 8 }}>
      {model.cta?.kind === "registered" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text weight="semibold">
              {viewerCode
                ? copy.football.youreInAs(viewerCode)
                : m.game.cta.youreIn}
            </Text>
          </View>
          {board.data?.match?.score == null && !played ? (
            <Button
              label={copy.football.change}
              variant="outline-inverse"
              size="sm"
              onPress={() => {
                setRole.reset();
                setJoinMode("edit");
              }}
            />
          ) : null}
          {played ? null : (
            <Button
              label={leaveGameAction(locale)}
              variant="outline-inverse"
              size="sm"
              pending={leave.isPending}
              onPress={askLeave}
            />
          )}
        </View>
      ) : null}
      {model.cta?.kind === "waitlisted" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text weight="semibold">{model.cta.title}</Text>
          </View>
          <Button
            label={leaveWaitlistAction(locale)}
            variant="outline-inverse"
            size="sm"
            pending={leaveWaitlist.isPending}
            onPress={askLeaveWaitlist}
          />
        </View>
      ) : null}
      {inviteAccess.canManage && !teams ? (
        <Button
          label={copy.football.invitePlayers}
          variant="outline-inverse"
          size="lg"
          onPress={() => setInviteOpen(true)}
        />
      ) : null}
    </View>
  ) : null;

  const gameHeroBody =
    teams && names ? (
      <View style={{ gap: 12 }}>
        <TeamColumns
          players={players}
          bibs={teams.bibs}
          names={names}
          balanceOn={board.data?.balanceOn ?? "ovr"}
          sideCaptains={teams.captains}
          onOpenPlayer={onPressPlayer}
        />
        <Text size="meta" tone="muted">
          {[
            viewerSideLine(
              board.data?.viewer ?? { sideIndex: null },
              players,
              names,
              locale,
            ),
            copy.football.captainsNote,
          ]
            .filter(Boolean)
            .join(" ")}
        </Text>
        {heroActions}
      </View>
    ) : (
      <View style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 12,
          }}
        >
          <View>
            <Text size="meta" tone="muted">
              {copy.football.playersIn}
            </Text>
            <View
              style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}
            >
              <Text size="display" width="expanded" weight="bold">
                {String(players.length)}
              </Text>
              <Text tone="muted">{copy.football.ofSeats(layout.seats)}</Text>
            </View>
          </View>
          <Text size="meta" tone="muted" style={{ textAlign: "right" }}>
            {copy.football.teamsByOrganizer}
          </Text>
        </View>
        <SeatBar seats={layout.seats} filled={players.length} />
        {heroActions}
      </View>
    );
  const heroBody = challenge ? (
    <View style={{ gap: 16 }}>
      <Hairline />
      <TeamVsTeamRow sides={challenge.sides} sport={game.sport} />
      <ChallengeSquads
        sides={challenge.sides}
        action={
          namableSide?.teamId
            ? {
                ...squadButtonCopy(
                  namableSide.named.length,
                  namableSide.name ?? m.team.memberFallback,
                  locale,
                ),
                onPress: () => setSquadTeamId(namableSide.teamId),
              }
            : undefined
        }
      />
    </View>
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
  const playedMatchId = board.data?.match?.id;
  const wrongScore = footballReportWrongScoreAction(game, locale);
  const playedMenuItems: PlayedMenuItem[] = [
    ...(canAddPlayer
      ? [
          {
            key: "add_player",
            label: m.group.addPlayer.action,
            hint: m.group.addPlayer.menuHint,
            onPress: () => setAddPlayerOpen(true),
          },
        ]
      : []),
    ...(wrongScore && playedMatchId
      ? [
          {
            key: wrongScore.kind,
            label: wrongScore.label,
            hint: wrongScore.consequence,
            disabled: !wrongScore.enabled,
            onPress: () => askReportWrongScore(playedMatchId),
          },
        ]
      : []),
  ];
  const refreshAll = () => {
    onRefresh();
    void board.refetch();
    if (playedModel) {
      void marks.refetch();
      void album.refetch();
    }
  };

  const screen = playedModel ? (
    <PlayedGameView
      hero={{
        dateLine: playedModel.dateLine,
        tag: playedModel.tag,
        result: playedModel.result,
        venueLine: playedModel.venueLine,
        whenLine: playedModel.whenLine,
        you: playedModel.you,
        avatar: viewer ? { name: viewer.name, image: viewer.image } : null,
        series: game.series,
        sport: game.sport,
      }}
      board={
        <PlayedFootballBoard
          sides={playedModel.board}
          hasWinner={playedModel.result.hasWinner}
          scorers={playedModel.scorers}
          log={{
            lines: board.data?.match?.log ?? [],
            players,
            confirmedByName: board.data?.match?.confirmedByName ?? null,
          }}
        />
      }
      heroFooter={
        <MvpRow
          marks={marks}
          onOpenPlayer={canOpenProfile ? openProfile : undefined}
        />
      }
      seriesCard={
        game.series ? <SeriesGameCard gameId={gameId} game="played" /> : null
      }
      task={
        <>
          <GamePaymentsSection gameId={gameId} tracked={paymentsTracked} />
          <OvrImpactCard ratingImpact={game.ratingImpact} />
          <RateGameCard gameId={gameId} window={game.ratingWindow} />
          <PerformanceResultCard gameId={gameId} window={game.ratingWindow} />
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
          album={album}
          place={playedModel.venueLine ?? ""}
          context={playedModel.dateLine}
          openAdd={openAddPhotos}
        />
      }
      columns={playedModel.columns}
      unplaced={playedModel.unplaced}
      facts={playedModel.facts}
      dispute={<MatchDisputeSection match={boardMatch} />}
      refreshing={refreshing}
      onRefresh={refreshAll}
      onShare={() => router.push(sharePath(gameId))}
      onMore={
        playedMenuItems.length > 0 ? () => setPlayedMenuOpen(true) : undefined
      }
      onPressPlayer={
        model.organizer || canOpenProfile ? setPlayedSelected : undefined
      }
    />
  ) : (
    <Screen
      refreshing={refreshing}
      onRefresh={refreshAll}
      statusBarTone={model.hero.tone}
      header={
        <FootballHero
          tone={model.hero.tone}
          lines={lines}
          sport={game.sport}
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
            !game.cancelledAt &&
            footballScoreAwaitsConfirmation(board.data?.match) ? (
              <HeaderIconButton
                framed
                icon={Share}
                accessibilityLabel={m.game.cta.shareResult}
                onPress={() => router.push(sharePath(gameId))}
              />
            ) : !game.cancelledAt && game.phase === "needs_results" ? (
              <HeaderIconButton
                framed
                icon={Share}
                accessibilityLabel={m.mobileGameDetails.hero.shareGame}
                onPress={() => void sharePlayedGame(game)}
              />
            ) : challenge && !game.cancelledAt ? (
              <HeaderIconButton
                framed
                icon={Share}
                accessibilityLabel={m.mobileGameDetails.hero.shareGame}
                onPress={() =>
                  void shareGame(
                    {
                      gameName: gameTitle(game, locale),
                      format: game.format,
                      sport: game.sport,
                      registrationMode: game.registrationMode,
                      venueName: game.venue?.name ?? null,
                      courtName: game.recordedCourts[0]?.name ?? null,
                      windowStart: game.windowStart,
                      windowEnd: game.windowEnd,
                      sides: [],
                    },
                    "game_page",
                  )
                }
              />
            ) : inviteAccess.canManage ? (
              <InviteIconEntry onPress={() => setInviteOpen(true)} />
            ) : null
          }
        >
          {heroBody}
        </FootballHero>
      }
    >
      <View style={{ gap: SECTION_GAP }}>
        {game.series ? <SeriesGameCard gameId={gameId} game="played" /> : null}
        {game.cancelledAt ? (
          <Surface accessibilityRole="alert">
            <Text size="title" weight="semibold">
              {copy.cancelledTitle}
            </Text>
          </Surface>
        ) : null}
        {requests ? (
          <RequestsSection
            gameId={gameId}
            groupName={game.groupName}
            viewerDecides={game.isOrganizer}
            requests={requests}
            decisions={decisions}
            game={game}
          />
        ) : null}
        {levelCard ? (
          <LevelRequestCard
            card={levelCard}
            pending={requestLevel.isPending}
            onRequest={() => requestLevel.mutate({ gameId })}
          />
        ) : null}
        {game.publicDoor ? (
          <PublicDoorCard door={game.publicDoor} game={game} />
        ) : (
          <JoinNoticeCard gameId={gameId} game={game} />
        )}
        {board.error ? (
          <Surface accessibilityRole="alert" style={{ gap: 8 }}>
            <Text weight="semibold">{copy.football.lineupLoadFailed}</Text>
            <Text size="meta" tone="muted">
              {board.error.message}
            </Text>
          </Surface>
        ) : null}
        {!teams &&
        !draft &&
        !game.isOrganizer &&
        !challenge &&
        !game.cancelledAt ? (
          <Surface style={{ gap: 4 }}>
            <Text weight="semibold">{m.football.draft.notPublished.title}</Text>
            <Text size="meta" tone="muted">
              {m.football.draft.notPublished.body}
            </Text>
          </Surface>
        ) : null}
        {draft ? (
          <View style={{ gap: 12 }}>
            <TeamColumns
              players={players.map((player) => ({
                ...player,
                sideIndex: draft.sides.slot1.includes(player.userId)
                  ? (1 as const)
                  : draft.sides.slot2.includes(player.userId)
                    ? (2 as const)
                    : null,
              }))}
              bibs={draft.bibs}
              names={bibNames(draft.bibs, locale)}
              balanceOn={board.data?.balanceOn ?? "ovr"}
              sideCaptains={draft.captains}
              onOpenPlayer={onPressPlayer}
            />
            <Text size="meta" tone="muted">
              {draftSideCaptainOf
                ? footballDraftCaptainViewLine(draft, game, locale)
                : footballDraftVisibilityLine(
                    game,
                    draft.captains.slot1 != null ||
                      draft.captains.slot2 != null,
                    locale,
                  )}
            </Text>
            {runningPick ? (
              <PickInProgressCard
                status={runningPick}
                onOpen={() => router.push(pickRoomPath)}
              />
            ) : draftSideCaptainOf ? (
              <CaptainDraftPanel
                draft={draft}
                side={draftSideCaptainOf}
                players={players}
                balanceOn={board.data?.balanceOn ?? "ovr"}
                pending={answerDraft.isPending}
                onAnswer={(answer, note) =>
                  answerDraft.mutate({ gameId, answer, note })
                }
                onShare={() => router.push(shareDraftPath(gameId))}
              />
            ) : (
              <DraftCard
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
                onShare={() => router.push(shareDraftPath(gameId))}
                onEdit={() => router.push(teamsPath)}
              />
            )}
          </View>
        ) : null}
        {!teams && !draft ? (
          <View style={{ gap: 12 }}>
            {players.length === 0 && layout.openSeats === 0 ? (
              <>
                <SectionHead title={copy.football.players} />
                <Text size="meta" tone="muted">
                  {copy.football.nobodyJoined}
                </Text>
              </>
            ) : (
              <PoolSections
                players={layout.pool}
                seats={layout.seats}
                onOpenPlayer={onPressPlayer}
              />
            )}
            <Text size="meta" tone="muted">
              {copy.football.positionsNote}
            </Text>
          </View>
        ) : null}
        {teams && names ? (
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
            stampedByName={boardMatch?.stamp?.verifierName ?? null}
            onEnterScore={() => router.push(scorePath)}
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
        <GamePaymentsSection gameId={gameId} tracked={paymentsTracked} />
        <InfoRows rows={infoRows} />
        {model.organizer ? (
          <FootballOrganizerCard
            organizer={model.organizer}
            waitlist={model.waitlistRows}
            playersAllowed={game.playersAllowed}
            fixedShape={challenge != null}
            teams={
              game.canMakeTeams && board.data?.viewer.canMakeTeams
                ? {
                    status: teams
                      ? footballTeamsMethodLabel(teams.method, locale)
                      : runningPick
                        ? m.football.pick.inProgress.title
                        : draft
                          ? copy.football.draftSaved
                          : copy.football.teamsNotSet,
                    actionLabel: teams
                      ? copy.football.editTeams
                      : runningPick
                        ? m.football.pick.inProgress.open
                        : draft
                          ? copy.football.editDraft
                          : copy.football.makeTeams,
                  }
                : null
            }
            handlers={{
              registrationPending:
                closeRegistration.isPending || reopenRegistration.isPending,
              cancelPending: cancel.isPending,
              onToggleRegistration: () =>
                model.organizer?.registration === "reopen"
                  ? reopenRegistration.mutate({ gameId })
                  : closeRegistration.mutate({ gameId }),
              onChangeCap: () => setEditOpen(true),
              onEdit: () => setEditOpen(true),
              onCancel: askCancel,
              onKickWaitlist: (waitlistId) => askKick({ waitlistId }),
              onAddPlayer: canAddPlayer
                ? () => setAddPlayerOpen(true)
                : undefined,
              onMakeTeams: () =>
                router.push(runningPick ? pickRoomPath : teamsPath),
            }}
          />
        ) : null}
      </View>
    </Screen>
  );

  const joinFamily =
    !game.isChallengeGame &&
    (model.cta?.kind === "join" || model.cta?.kind === "join_waitlist")
      ? { kind: model.cta.kind }
      : null;

  return (
    <View style={{ flex: 1 }}>
      {screen}
      {game.publicDoor && !playedModel ? (
        <PublicDoorBar door={game.publicDoor} game={game} />
      ) : joinFamily && !playedModel ? (
        <BottomBar
          family={joinFamily}
          needsApproval={game.viewerNeedsApproval === true}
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
          handlers={{
            joinPending: register.isPending && joinMode == null,
            leaveWaitlistPending: leaveWaitlist.isPending,
            onJoin: () => {
              register.reset();
              setJoinMode("join");
            },
            onJoinWaitlist: () => register.mutate({ gameId }),
            onLeaveWaitlist: askLeaveWaitlist,
            onBrowse: () => router.push("/games"),
          }}
        />
      ) : null}
      {playedModel ? (
        <>
          <PlayedMenuSheet
            visible={playedMenuOpen}
            title={gameTitle(game, locale)}
            items={playedMenuItems}
            onClose={() => setPlayedMenuOpen(false)}
          />
          <PlayedPlayerSheet
            player={playedSelected}
            canOpenProfile={canOpenProfile}
            canKick={
              model.organizer != null &&
              playedSelected != null &&
              !playedSelected.isYou
            }
            canRename={false}
            onClose={() => setPlayedSelected(null)}
            onOpenProfile={(userId) => {
              setPlayedSelected(null);
              openProfile(userId);
            }}
            onKick={(userId) => {
              setPlayedSelected(null);
              askKick({ userId });
            }}
            onRename={() => undefined}
          />
        </>
      ) : null}
      {inviteAccess.canManage ? (
        <InviteDoorSheet
          visible={inviteOpen}
          onClose={() => setInviteOpen(false)}
          door={{
            kind: "game",
            gameId,
            canLookup: inviteAccess.canSendLookup,
            canLink: true,
            share: {
              gameName: gameTitle(game, locale),
              format: game.format,
              sport: game.sport,
              registrationMode: game.registrationMode,
              venueName: game.venue?.name ?? null,
              courtName: game.recordedCourts[0]?.name ?? null,
              windowStart: game.windowStart,
              windowEnd: game.windowEnd,
              sides: [],
              levelMinTenths: game.levelMinTenths,
              levelMaxTenths: game.levelMaxTenths,
              waitlist: game.waitlist,
              waitingForApproval: waitingForApprovalNames(
                game.pendingJoinRequests,
              ),
              football: {
                sideSize: game.sideSize,
                playersAllowed: game.playersAllowed,
                players,
              },
            },
          }}
        />
      ) : null}
      <FootballJoinSheet
        visible={joinMode != null}
        mode={joinMode ?? "join"}
        subtitle={subtitle}
        players={players}
        viewer={{
          role: viewer?.role ?? preferences?.preferredFootballRole ?? null,
          position:
            viewer?.position ?? preferences?.preferredFootballPosition ?? null,
        }}
        price={price}
        teamsLine={
          teams ? copy.football.teamsSet : copy.football.teamsMadeByOrganizer
        }
        needsApproval={game.viewerNeedsApproval === true}
        pending={register.isPending || setRole.isPending}
        error={
          (joinMode === "edit" ? setRole.error : register.error)?.message ??
          null
        }
        onClose={() => setJoinMode(null)}
        onSubmit={submitJoin}
      />
      <PlayerSheet
        player={selected}
        canOpenProfile={canOpenProfile}
        onClose={() => setSelected(null)}
        onOpenProfile={(userId) => {
          setSelected(null);
          openProfile(userId);
        }}
        onRemove={(userId) => askKick({ userId })}
      />
      {model.organizer ? (
        <AddPlayerSheet
          visible={addPlayerOpen}
          onClose={() => setAddPlayerOpen(false)}
          gameId={gameId}
          placement="football"
          sides={[]}
          groupName={game.groupName}
          onAdded={refresh}
        />
      ) : null}
      {model.organizer ? (
        <GameEditSheet
          visible={editOpen}
          onClose={() => setEditOpen(false)}
          edit={edit}
          sections={editSections}
          context={{
            venueName: game.venue?.name ?? null,
            courtName:
              game.booking?.courtName ?? game.recordedCourts[0]?.name ?? null,
            groupName: game.groupName,
            joined: game.registeredUserCount,
            seasons: game.groupSeasons,
            canChangeSeason: game.canChangeSeason,
            series: editSeries.context,
          }}
        />
      ) : null}
      {squadSide?.teamId ? (
        <NameSquadSheet
          visible
          onClose={() => setSquadTeamId(null)}
          gameId={gameId}
          teamId={squadSide.teamId}
          sideSize={squadSide.sideSize}
          kickoff={game.windowStart}
          namedUserIds={squadSide.named.map((player) => player.userId)}
          onSaved={() =>
            Promise.all([refresh(), utils.challenges.invalidate()])
          }
        />
      ) : null}
      <ConfirmSheet
        request={confirm}
        pending={
          leave.isPending ||
          leaveWaitlist.isPending ||
          kick.isPending ||
          cancel.isPending ||
          reportWrongScore.isPending
        }
        onClose={() => setConfirm(null)}
      />
    </View>
  );
}
