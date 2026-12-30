import { awaitsOrganizerTeams } from "@repo/domain/alone-teams";
import { isAmericano } from "@repo/domain/tournament-americano";
import { gamePaymentsTracked } from "@repo/domain/game-payments";
import { organizerCanAddPlayer } from "@repo/domain/add-player-by-phone";
import { canEditTeams, editTeamsSpotLabel } from "@repo/domain/edit-teams";
import { isFootballRosterGame } from "@repo/domain/football-game-details";
import { friendlyGameFooterActions } from "@repo/domain/friendly-game-actions";
import { courtFigures } from "@repo/domain/friendly-game-court";
import {
  friendlyGameShareLink,
  gameCanShareInviteLink,
  type FriendlyGameJoinSeat,
} from "@repo/domain/friendly-game-cta";
import { padelScoreAwaitsConfirmation } from "@repo/domain/game-result-share";
import {
  friendlyGameDetailsPlan,
  seatedPlayerCanRename,
  type FriendlyGameDetails,
} from "@repo/domain/friendly-game-details";
import {
  isPartnerVacantSideRace,
  offersPartnerJoin,
  partnerVacantSideRaceRecovery,
} from "@repo/domain/friendly-game-partner";
import {
  gameJoinResultToast,
  gameToast,
  leaveGameAction,
  leaveGameOrganizerConsequence,
  leaveWaitlistAction,
  leaveWaitlistConsequence,
  teamRegisterToast,
} from "@repo/domain/game-copy";
import { scoreIncompleteMessage } from "@repo/domain/friendly-game-score";
import {
  gameOrganizerRequests,
  gameRequestsVisible,
} from "@repo/domain/game-requests";
import { waitingForApprovalNames } from "@repo/domain/game-invite-share-message";
import type { ScoreChangeReason } from "@repo/domain/score-review";
import { isNotFoundError } from "@repo/domain/is-not-found-error";
import { isDrawnTournamentDetails } from "@repo/domain/tournament-details";
import {
  tournamentLeaveOrKickConfirmCopy,
  tournamentPartnerVacantSideRaceMessage,
} from "@repo/domain/tournament-join";
import { occupiedFriendlyPositions } from "@repo/domain/game-invite-open-graph";
import { gameInviteAccess } from "@repo/domain/invites";
import type { PlayedRow } from "@repo/domain/played-game";
import { kickableTournamentOccupants } from "@repo/domain/tournament-organizer";
import { isTournamentFinished } from "@repo/domain/tournament-finished";
import { isPartnerRequiredGame } from "@repo/domain/tournament-rounds";
import { useRouter, useSegments, type Href } from "expo-router";
import { ArrowLeftRight, LogIn, UserPlus } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Platform, View } from "react-native";

import { directionsUrl } from "../booking/booking-model";
import { EditTeamsSheet } from "../edit-teams/edit-teams-sheet";
import { useNow } from "../games/use-now";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { InviteDoorSheet } from "../invites/invite-door-sheet";
import { InviteEntry } from "../invites/invite-entry";
import { slotOf } from "../lib/slot-of";
import { GamePaymentsSection } from "../game-payments/game-payments-section";
import {
  PlayedFriendlyGame,
  sharePath,
} from "../played-game/played-friendly-game";
import {
  PlayedMenuSheet,
  type PlayedMenuItem,
} from "../played-game/played-menu-sheet";
import { PlayedPlayerSheet } from "../played-game/played-player-sheet";
import { gamePlayersLink } from "../player-profile/game-player-links";
import { playerPath } from "../player-profile/player-path";
import { Button } from "../primitives/button";
import { Screen } from "../primitives/screen";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { SeriesGameCard } from "../series/series-game-card";
import type { WithGameSeries } from "../series/series-hero-line";
import { sportOrDefault } from "@repo/domain/sport";
import { useEnterSport } from "../sport-context/sport-context-provider";
import { AloneJoinSheet } from "../tournament/alone-join-sheet";
import type { AloneSocialHandlers } from "../tournament/alone-social";
import { TournamentBar } from "../tournament/tournament-bar";
import { PublicDoorBar } from "./public-door";
import { OrganizerSheets as TournamentOrganizerSheets } from "../tournament/organizer-sheets";
import { TournamentAlbum } from "../tournament/tournament-album";
import { TournamentContent } from "../tournament/tournament-content";
import {
  tournamentPlayer,
  type SocialDetails,
  type TournamentPlayer,
} from "../tournament/tournament-model";
import { TournamentPlayerSheet } from "../tournament/tournament-player-sheet";
import { useTournamentOrganizer } from "../tournament/use-tournament-organizer";
import { useTournamentEdit } from "../tournament/use-tournament-edit";
import { GameEditSheet } from "./game-edit-sheet";
import { invalidateRatingReads } from "../trpc/invalidate-rating-reads";
import { invalidateScoreReminders } from "../trpc/invalidate-score-reminders";
import { api } from "../trpc/react";
import { AddPlayerSheet } from "./add-player-sheet";
import { RenamePlayerSheet } from "./rename-player-sheet";
import { ConfirmSheet, type ConfirmRequest } from "./confirm-sheet";
import {
  GameDetailsBar,
  GameDetailsContent,
  gameHeroModel,
  type DetailsHandlers,
} from "./details-content";
import { FootballGameDetails } from "./football-details-screen";
import { GameHero } from "./game-hero";
import { ChallengeDetailsCard } from "./challenge-details-card";
import { gameMenuItems } from "./game-menu";
import { RequestsSection } from "./organizer-card";
import { OrganizerSheets } from "./organizer-sheets";
import { useOrganizerActions } from "./use-organizer-actions";
import { useScoreReview } from "./use-score-review";
import { useShareGame } from "./use-share-game";
import { useSharePlayedGame } from "./use-share-played-game";
import {
  gameTitle,
  isFriendlyGameDetails,
  unsupportedFormatCopy,
} from "./details-model";
import { JoinSheet } from "./join-sheet";
import { useErrorMessage } from "../lib/use-error-message";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

function Notice({
  title,
  description,
  onRetry,
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
}) {
  const m = useMessages();
  return (
    <Surface accessibilityRole="alert" style={{ gap: 8 }}>
      <Text size="lead" weight="semibold">
        {title}
      </Text>
      {description ? (
        <Text size="meta" tone="muted">
          {description}
        </Text>
      ) : null}
      {onRetry ? (
        <View style={{ flexDirection: "row", marginTop: 4 }}>
          <Button
            label={m.common.tryAgain}
            variant="outline"
            onPress={onRetry}
          />
        </View>
      ) : null}
    </Surface>
  );
}

function LoadingSkeleton() {
  const m = useMessages();
  return (
    <View
      style={{ gap: 16 }}
      accessibilityLabel={m.mobileGameDetails.loadingGame}
    >
      <Skeleton height={220} radius={16} />
      <Skeleton height={200} radius={16} />
      <Skeleton height={200} radius={16} />
    </View>
  );
}

export function GameDetailsScreen({
  gameId,
  intent,
}: {
  gameId: string;
  intent?: string;
}) {
  const m = useMessages();
  const copy = m.mobileGameDetails;
  const locale = useLocale();
  const router = useRouter();
  const segments = useSegments();
  const toast = useToast();
  const errorText = useErrorMessage();
  const utils = api.useUtils();
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [aloneJoinOpen, setAloneJoinOpen] = useState(false);
  const [partnerQuery, setPartnerQuery] = useState("");
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  const [initialSeat, setInitialSeat] = useState<{
    sideIndex: number;
    position: "left" | "right";
  } | null>(null);
  const [teamId, setTeamId] = useState("");
  const [renaming, setRenaming] = useState<{
    userId: string;
    name: string;
    guest?: boolean;
  } | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayedRow | null>(null);
  const [tournamentSelected, setTournamentSelected] =
    useState<TournamentPlayer | null>(null);
  const [addSeat, setAddSeat] = useState<FriendlyGameJoinSeat | null>(null);
  const [openSpot, setOpenSpot] = useState<{
    seat: FriendlyGameJoinSeat;
    own: "move" | "join";
  } | null>(null);
  const [editTeamsOpen, setEditTeamsOpen] = useState(false);
  const [addSide, setAddSide] = useState<number | null>(null);
  const shareGame = useShareGame(gameId);
  const sharePlayedGame = useSharePlayedGame(gameId);

  const game = api.games.byId.useQuery({ id: gameId }, REFETCH_ON_FOREGROUND);
  const data = game.data;
  useEnterSport(data ? sportOrDefault(data.sport) : undefined);
  const football = data != null && isFootballRosterGame(data);
  const friendly = data != null && !football && isFriendlyGameDetails(data);
  const tournament = data != null && isDrawnTournamentDetails(data);
  const offersPartner = Boolean(
    data &&
      // Everyone signs up alone on an Alone-only Social, before and after posting.
      !data.organizerMakesTeams &&
      offersPartnerJoin({
        canRegister: data.canRegister,
        format: data.format,
        registrationMode: data.registrationMode,
        sides: data.sides,
      }),
  );
  const joinQueriesOn = joinOpen && offersPartner;
  const onboarding = api.users.onboardingState.useQuery(undefined, {
    enabled: joinOpen || aloneJoinOpen,
  });
  const suggestions = api.games.listPartnerSuggestions.useQuery(
    { gameId },
    { enabled: joinQueriesOn },
  );
  const search = api.games.searchPartnerUsers.useQuery(
    { gameId, query: partnerQuery },
    { enabled: joinQueriesOn && partnerQuery.trim().length > 0 },
  );

  const refresh = useCallback(
    () =>
      Promise.all([
        utils.games.byId.invalidate({ id: gameId }),
        utils.series.edition.invalidate({ gameId }),
        utils.games.listMyGames.invalidate(),
        utils.games.listMyMatchHistory.invalidate(),
        invalidateScoreReminders(utils),
      ]),
    [utils, gameId],
  );

  const groupId = data?.groupId;
  const refreshWithRatings = useCallback(
    () => Promise.all([refresh(), invalidateRatingReads(utils, { groupId })]),
    [refresh, utils, groupId],
  );

  const failure = (error: { message: string }) => toast.show(error.message);

  const registerSeat = api.games.registerSeat.useMutation({
    onSuccess: (result) => {
      toast.show(gameJoinResultToast(result, locale));
      setJoinOpen(false);
    },
    onError: (error) =>
      joinOpen ? setJoinError(error.message) : failure(error),
    onSettled: refresh,
  });
  const registerWithPartner = api.games.registerWithPartner.useMutation({
    onSuccess: (result) => {
      toast.show(gameJoinResultToast(result, locale));
      setJoinOpen(false);
      setPartnerQuery("");
    },
    onError: async (error) => {
      if (
        !isPartnerVacantSideRace({
          message: error.message,
          data: { code: error.data?.code },
        })
      ) {
        setJoinError(error.message);
        return;
      }
      const raceMessage = tournamentPartnerVacantSideRaceMessage(
        data != null && isPartnerRequiredGame(data),
        locale,
      );
      setJoinError(raceMessage);
      const fresh = await utils.games.byId.fetch({ id: gameId });
      if (partnerVacantSideRaceRecovery(fresh.sides) === "game_home") {
        toast.show(raceMessage);
        setJoinOpen(false);
      }
    },
    onSettled: refresh,
  });
  const registerAlone = api.games.register.useMutation({
    onSuccess: (result) => {
      toast.show(gameJoinResultToast(result, locale));
      setAloneJoinOpen(false);
    },
    onError: (error) =>
      aloneJoinOpen ? setJoinError(error.message) : failure(error),
    onSettled: refresh,
  });
  const moveSeat = api.games.moveSeat.useMutation({
    onSuccess: () => toast.show(gameToast(locale).seatChanged),
    onError: failure,
    onSettled: refresh,
  });
  const leaveGame = api.games.leave.useMutation({
    onSuccess: () => toast.show(gameToast(locale).left),
    onError: failure,
    onSettled: () => {
      setConfirm(null);
      return refresh();
    },
  });
  const leaveWaitlist = api.games.leaveWaitlist.useMutation({
    onSuccess: () => toast.show(gameToast(locale).leftWaitlist),
    onError: failure,
    onSettled: () => {
      setConfirm(null);
      return refresh();
    },
  });
  const saveScore = api.games.saveScore.useMutation();
  const confirmResult = api.games.confirmMatchResult.useMutation({
    onSuccess: () => toast.show(copy.toast.resultConfirmed),
    onError: failure,
    onSettled: refreshWithRatings,
  });
  const stampMatch = api.games.stampMatch.useMutation({
    onSuccess: () => toast.show(m.rating.verifier.stamp.stamped),
    onError: failure,
    onSettled: () =>
      Promise.all([
        refreshWithRatings(),
        utils.games.listMatchesToStamp.invalidate(),
      ]),
  });
  const requestLevel = api.games.requestLevelRange.useMutation({
    onSuccess: () => toast.show(m.level.request.sent),
    onError: failure,
    onSettled: refresh,
  });

  const registerTeam = api.games.registerTeam.useMutation({
    onSuccess: (result) =>
      toast.show(teamRegisterToast(result.waitlisted, locale)),
    onError: failure,
    onSettled: refresh,
  });
  const enterTournamentScore = api.games.enterTournamentScore.useMutation({
    onSuccess: () => toast.show(copy.toast.setSaved),
    onError: failure,
    onSettled: refreshWithRatings,
  });

  const firstMatchId = data?.matches[0]?.id;

  const organizer = useOrganizerActions({
    gameId,
    game: friendly ? data : null,
    partnerRequired: data != null && isPartnerRequiredGame(data),
    refresh,
    setConfirm,
  });

  const tournamentEdit = useTournamentEdit({
    gameId,
    game: tournament ? data : null,
    refresh,
  });

  const tournamentOrganizer = useTournamentOrganizer({
    gameId,
    game: tournament ? data : null,
    refresh,
    setConfirm,
    onEdit: tournamentEdit.onOpen,
  });

  const saveSets = useCallback(
    async (
      sets: {
        setId: string;
        slot1GamesWon: number;
        slot2GamesWon: number;
      }[],
      reason: ScoreChangeReason | null = null,
    ) => {
      if (!firstMatchId) {
        return false;
      }
      if (sets.length === 0) {
        toast.show(scoreIncompleteMessage(locale));
        return false;
      }
      try {
        await saveScore.mutateAsync({
          gameId,
          matchId: firstMatchId,
          sets,
          reason: reason ?? undefined,
        });
        toast.show(copy.toast.setSaved);
        return true;
      } catch (error) {
        toast.show(
          error instanceof Error ? errorText(error) : copy.toast.couldNotSave,
        );
        return false;
      } finally {
        await refreshWithRatings();
      }
    },
    [
      copy.toast.couldNotSave,
      copy.toast.setSaved,
      firstMatchId,
      gameId,
      locale,
      refreshWithRatings,
      saveScore,
      toast,
    ],
  );
  const scoreReview = useScoreReview({
    game: friendly && data ? data : null,
    pending: saveScore.isPending || confirmResult.isPending,
    onConfirm: () =>
      firstMatchId && confirmResult.mutate({ gameId, matchId: firstMatchId }),
    onSend: saveSets,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        game.refetch(),
        utils.series.edition.invalidate({ gameId }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [game, gameId, utils]);

  function openJoin(seat?: { sideIndex: number; position: "left" | "right" }) {
    setInitialSeat(seat ?? null);
    registerSeat.reset();
    registerWithPartner.reset();
    setJoinError(null);
    setPartnerQuery("");
    setJoinOpen(true);
  }

  function openAloneJoin() {
    registerAlone.reset();
    setJoinError(null);
    setAloneJoinOpen(true);
  }

  // The Games hub card sends `intent=join` for an Alone-only Social: its sign-up sheet lives here.
  const aloneJoinIntentHandled = useRef(false);
  const opensAloneJoin =
    intent === "join" &&
    tournament &&
    awaitsOrganizerTeams(data) &&
    data.canRegister &&
    !data.isRegistered &&
    !data.isWaitlisted;
  useEffect(() => {
    if (opensAloneJoin && !aloneJoinIntentHandled.current) {
      aloneJoinIntentHandled.current = true;
      openAloneJoin();
    }
  }, [opensAloneJoin]);

  function askLeaveGame() {
    if (!data) {
      return;
    }
    setConfirm({
      title: copy.confirm.leaveTitle(gameTitle(data, locale)),
      description:
        friendly && data.isOrganizer
          ? leaveGameOrganizerConsequence(locale)
          : tournamentLeaveOrKickConfirmCopy({
              partnerRequired: isPartnerRequiredGame(data),
              drawPosted: Boolean(data.drawPostedAt),
              locale,
            }),
      confirmLabel: leaveGameAction(locale),
      onConfirm: () => leaveGame.mutate({ gameId }),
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

  const inviteAccess = data
    ? gameInviteAccess({
        friendlyChrome: friendly,
        isOrganizer: data.isOrganizer,
        registrationStatus: data.registrationStatus,
        cancelledAt: data.cancelledAt,
        registrationMode: data.registrationMode,
        partnerRequired: isPartnerRequiredGame(data),
        over: isTournamentFinished(data),
      })
    : null;
  const shareContext = data
    ? {
        gameName: gameTitle(data, locale),
        format: data.format,
        tournamentShape: data.tournamentShape,
        registrationMode: data.registrationMode,
        venueName: data.venue?.name ?? null,
        courtName: data.matches[0]?.courtName ?? null,
        windowStart: data.windowStart,
        windowEnd: data.windowEnd,
        sides: data.sides,
        americano: data.roster
          ? { playersAllowed: data.roster.cap, players: data.roster.users }
          : undefined,
        levelMinTenths: data.levelMinTenths,
        levelMaxTenths: data.levelMaxTenths,
        waitlist: data.waitlist,
        waitingForApproval: waitingForApprovalNames(data.pendingJoinRequests),
      }
    : null;
  const shareLink = data
    ? friendlyGameShareLink({
        canMintInvite: gameCanShareInviteLink(data),
        cancelled: data.cancelledAt != null,
        phase: data.phase ?? null,
        scoreAwaitsConfirmation: padelScoreAwaitsConfirmation(
          data.phase ?? null,
          data.matches[0],
        ),
      })
    : null;
  const inviteEntry = inviteAccess?.canManage ? (
    <InviteEntry onPress={() => setInviteOpen(true)} />
  ) : null;

  const sheets =
    data && shareContext ? (
      <>
        {inviteAccess?.canManage ? (
          <InviteDoorSheet
            visible={inviteOpen}
            onClose={() => setInviteOpen(false)}
            door={{
              kind: "game",
              gameId,
              canLookup: inviteAccess.canSendLookup,
              canLink: true,
              share: shareContext,
            }}
          />
        ) : null}
        <JoinSheet
          visible={joinOpen}
          initialSeat={initialSeat}
          onClose={() => setJoinOpen(false)}
          game={{
            title: gameTitle(data, locale),
            sides: data.sides,
            pricePerPlayerFils: data.pricePerPlayerFils,
            windowStart: data.windowStart,
            venueName: data.venue?.name ?? null,
            isOrganizer: data.isOrganizer,
            levelMinTenths: data.levelMinTenths,
            levelMaxTenths: data.levelMaxTenths,
            offersPartner,
            partnerRequired: isPartnerRequiredGame(data),
            needsApproval: data.viewerNeedsApproval,
          }}
          preferredPosition={onboarding.data?.preferredPosition ?? null}
          seatPending={registerSeat.isPending}
          partnerPending={registerWithPartner.isPending}
          error={joinError}
          suggestions={slotOf(suggestions)}
          searchResults={slotOf(search)}
          query={partnerQuery}
          onQueryChange={setPartnerQuery}
          onJoinSeat={(seat) => {
            setJoinError(null);
            registerSeat.mutate({
              gameId,
              sideIndex: seat.sideIndex,
              position: seat.position,
            });
          }}
          onRegisterWithPartner={({ partner, sideIndex, position }) => {
            setJoinError(null);
            registerWithPartner.mutate({
              gameId,
              partnerUserId: partner.id,
              sideIndex,
              position,
            });
          }}
        />
        <ConfirmSheet
          request={confirm}
          pending={
            leaveGame.isPending ||
            leaveWaitlist.isPending ||
            organizer.confirmPending ||
            tournamentOrganizer.confirmPending
          }
          onClose={() => setConfirm(null)}
        />
      </>
    ) : null;

  if (isNotFoundError(game.error)) {
    return (
      <Screen>
        <Notice
          title={copy.notFound.title}
          description={copy.notFound.description}
        />
      </Screen>
    );
  }

  if (game.error && !data) {
    return (
      <Screen>
        <Notice
          title={copy.loadFailed}
          description={game.error.message}
          onRetry={() => void game.refetch()}
        />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <LoadingSkeleton />
      </Screen>
    );
  }

  const guestIds = new Set(
    data.registeredPlayers
      .filter((player) => player.guest)
      .map((player) => player.id),
  );
  const onOpenPlayer = gamePlayersLink(data)
    ? (userId: string) => {
        if (guestIds.has(userId)) {
          return;
        }
        router.push(playerPath(segments, userId));
      }
    : undefined;

  if (football) {
    return (
      <FootballGameDetails
        gameId={gameId}
        game={data}
        openJoin={intent === "join"}
        openAddPhotos={intent === "addPhotos"}
        refreshing={refreshing}
        onRefresh={onRefresh}
      />
    );
  }

  if (tournament) {
    const details: SocialDetails & WithGameSeries = data;
    const addPlayerToSide = (sideIndex: number) => {
      setAddSide(sideIndex);
      tournamentOrganizer.addPlayer.onOpen();
    };
    const firstTeamId = details.eligibleTeams[0]?.id ?? "";
    const awaitingTeams = awaitsOrganizerTeams(details);
    const organizesOpen = details.isOrganizer && details.cancelledAt == null;
    const americano = isAmericano(details.format, details.tournamentShape);
    const otherRegistered = details.registeredPlayers
      .filter((player) => player.id !== details.viewerUserId)
      .map((player) => player.id);
    // An Americano's players can be kicked only until the Rounds are made.
    const rosterKickable =
      organizesOpen &&
      (awaitingTeams || (americano && details.drawPostedAt == null))
        ? otherRegistered
        : [];
    const kickableUserIds = new Set([
      ...kickableTournamentOccupants(details).map(
        (occupant) => occupant.userId,
      ),
      ...rosterKickable,
    ]);
    const actionUserIds = new Set([
      ...kickableUserIds,
      ...(americano && organizesOpen ? otherRegistered : []),
    ]);
    const playerOpensActions = (userId: string) => actionUserIds.has(userId);
    const openTournamentPlayer =
      onOpenPlayer || actionUserIds.size > 0
        ? (userId: string) => {
            const player = playerOpensActions(userId)
              ? tournamentPlayer(details, userId)
              : null;
            if (player) {
              setTournamentSelected(player);
            } else {
              onOpenPlayer?.(userId);
            }
          }
        : undefined;
    const viewerCanJoin =
      !details.isRegistered && !details.isWaitlisted && details.canRegister;
    const alone: AloneSocialHandlers | undefined = details.organizerMakesTeams
      ? {
          canMakeTeams: data.canMakeTeamsAlone,
          minPlayers: data.aloneTeamsMinPlayers,
          onMakeTeams: () => router.push(`/games/${gameId}/make-teams` as Href),
          onShareTeams: () =>
            router.push(`/games/${gameId}/share-teams` as Href),
          onOpenDraw: tournamentOrganizer.handlers.onOpenDraw,
          onEditTeams: canEditTeams(details)
            ? tournamentOrganizer.handlers.onEditTeams
            : null,
          onOpenPlayer: awaitingTeams ? openTournamentPlayer : undefined,
          onOpenSeat: !awaitingTeams
            ? undefined
            : viewerCanJoin
              ? openAloneJoin
              : organizesOpen && organizerCanAddPlayer(details)
                ? tournamentOrganizer.addPlayer.onOpen
                : undefined,
        }
      : undefined;
    return (
      <View style={{ flex: 1 }}>
        <Screen
          refreshing={refreshing}
          onRefresh={() => {
            void utils.gameAlbum.forGame.invalidate({ gameId });
            return onRefresh();
          }}
        >
          {inviteEntry}
          {gameRequestsVisible(details) && !details.cancelledAt ? (
            <RequestsSection
              gameId={gameId}
              groupName={details.groupName}
              viewerDecides={details.isOrganizer}
              requests={gameOrganizerRequests(details, locale, now)}
              decisions={organizer.handlers}
              game={details}
            />
          ) : null}
          <GamePaymentsSection
            gameId={gameId}
            tracked={gamePaymentsTracked(data)}
          />
          <TournamentContent
            game={details}
            alone={alone}
            album={
              <TournamentAlbum
                game={details}
                openAdd={intent === "addPhotos"}
              />
            }
            organizer={{
              card: tournamentOrganizer.handlers,
              onCancelMatch: tournamentOrganizer.openWalkover,
            }}
            handlers={{
              levelRequestPending: requestLevel.isPending,
              registerTeamPending: registerTeam.isPending,
              leavePending: leaveGame.isPending,
              teamId: teamId || firstTeamId,
              onTeamIdChange: setTeamId,
              onTakeSeat: (seat) => openJoin(seat),
              onOpenSeat: organizerCanAddPlayer(details)
                ? (seat, canJoin) => {
                    if (canJoin) {
                      setOpenSpot({ seat, own: "join" });
                      return;
                    }
                    addPlayerToSide(seat.sideIndex);
                  }
                : undefined,
              onRegisterTeam: (id) =>
                registerTeam.mutate({ gameId, teamId: id }),
              onRequestLevel: () => requestLevel.mutate({ gameId }),
              onLeave: askLeaveGame,
              scorePending: enterTournamentScore.isPending,
              onSave: (matchId, score) =>
                enterTournamentScore.mutate({ gameId, matchId, ...score }),
              confirmPending: confirmResult.isPending,
              onConfirm: (matchId) => confirmResult.mutate({ gameId, matchId }),
              stampPending: stampMatch.isPending,
              onStamp: (matchId) => stampMatch.mutate({ matchId }),
              onOpenPlayer: openTournamentPlayer,
              playerOpensActions,
            }}
          />
        </Screen>
        {details.publicDoor ? (
          <PublicDoorBar door={details.publicDoor} game={details} />
        ) : (
          <TournamentBar
            game={details}
            handlers={{
              joinPending: awaitingTeams
                ? registerAlone.isPending && !aloneJoinOpen
                : registerSeat.isPending && !joinOpen,
              leaveWaitlistPending: leaveWaitlist.isPending,
              onJoin: awaitingTeams ? openAloneJoin : () => openJoin(),
              onJoinWaitlist: () =>
                awaitingTeams
                  ? registerAlone.mutate({ gameId })
                  : registerSeat.mutate({ gameId }),
              onLeaveWaitlist: askLeaveWaitlist,
            }}
          />
        )}
        {sheets}
        {awaitingTeams ? (
          <AloneJoinSheet
            visible={aloneJoinOpen}
            preferredPosition={onboarding.data?.preferredPosition ?? null}
            pricePerPlayerFils={details.pricePerPlayerFils}
            needsApproval={details.viewerNeedsApproval === true}
            pending={registerAlone.isPending}
            error={joinError}
            onClose={() => setAloneJoinOpen(false)}
            onSubmit={(side) => {
              setJoinError(null);
              registerAlone.mutate({
                gameId,
                ...(side ? { preferredSide: side } : {}),
              });
            }}
          />
        ) : null}
        <TournamentOrganizerSheets
          {...tournamentOrganizer.sheets}
          game={details}
        />
        {tournamentEdit.context ? (
          <GameEditSheet
            visible={tournamentEdit.open}
            onClose={tournamentEdit.onClose}
            edit={tournamentEdit.edit}
            sections={tournamentEdit.sections}
            context={tournamentEdit.context}
          />
        ) : null}
        <TournamentPlayerSheet
          player={tournamentSelected}
          canOpenProfile={Boolean(onOpenPlayer)}
          kickPending={tournamentOrganizer.handlers.kickPending}
          onClose={() => setTournamentSelected(null)}
          onOpenProfile={(userId) => {
            setTournamentSelected(null);
            onOpenPlayer?.(userId);
          }}
          onKick={
            tournamentSelected && kickableUserIds.has(tournamentSelected.userId)
              ? (userId) => {
                  setTournamentSelected(null);
                  tournamentOrganizer.handlers.onKickPlayer(userId);
                }
              : undefined
          }
        />
        {details.isOrganizer ? (
          <>
            <AddPlayerSheet
              visible={tournamentOrganizer.addPlayer.open}
              onClose={() => {
                setAddSide(null);
                tournamentOrganizer.addPlayer.onClose();
              }}
              gameId={gameId}
              placement={awaitingTeams ? "roster" : "side"}
              sides={details.sides}
              initialSide={addSide}
              groupName={details.groupName}
              onAdded={refresh}
            />
            <EditTeamsSheet
              visible={
                tournamentOrganizer.editTeams.open && canEditTeams(details)
              }
              onClose={tournamentOrganizer.editTeams.onClose}
              gameId={gameId}
              format="friendly_tournament"
              sides={details.sides}
              matches={details.matches}
              rules={{
                fullSidesOnly: isPartnerRequiredGame(details),
                fixedSides: details.drawPostedAt != null,
              }}
              viewerUserId={details.viewerUserId}
              onSaved={refresh}
            />
            <PlayedMenuSheet
              visible={openSpot != null}
              title={
                openSpot
                  ? m.editTeams.openSpot.title(
                      editTeamsSpotLabel(
                        "friendly_tournament",
                        openSpot.seat,
                        locale,
                      ),
                    )
                  : ""
              }
              items={
                openSpot
                  ? [
                      {
                        key: "add_player",
                        label: m.editTeams.openSpot.addPlayer,
                        hint: m.editTeams.openSpot.addPlayerHint,
                        icon: UserPlus,
                        onPress: () => addPlayerToSide(openSpot.seat.sideIndex),
                      },
                      {
                        key: "join",
                        label: m.editTeams.openSpot.join,
                        icon: LogIn,
                        onPress: () => openJoin(openSpot.seat),
                      },
                    ]
                  : []
              }
              onClose={() => setOpenSpot(null)}
            />
          </>
        ) : null}
      </View>
    );
  }

  if (!friendly) {
    return (
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
        <Notice
          title={unsupportedFormatCopy(locale).title}
          description={unsupportedFormatCopy(locale).description}
        />
      </Screen>
    );
  }

  const details: FriendlyGameDetails = data;
  const canAddAtSeat = organizer.plan?.canAddPlayer ?? false;
  const editsTeams = canEditTeams(data);
  function addPlayerAt(seat: FriendlyGameJoinSeat) {
    setAddSeat(seat);
    organizer.handlers.onAddPlayer();
  }
  function openSpotItems(): PlayedMenuItem[] {
    if (!openSpot) {
      return [];
    }
    const { seat, own } = openSpot;
    const spotCopy = m.editTeams.openSpot;
    return [
      {
        key: "add_player",
        label: spotCopy.addPlayer,
        hint: spotCopy.addPlayerHint,
        icon: UserPlus,
        onPress: () => addPlayerAt(seat),
      },
      own === "join"
        ? {
            key: "join",
            label: spotCopy.join,
            icon: LogIn,
            onPress: () => openJoin(seat),
          }
        : {
            key: "move",
            label: spotCopy.move,
            icon: ArrowLeftRight,
            onPress: () =>
              moveSeat.mutate({
                gameId,
                sideIndex: seat.sideIndex,
                position: seat.position,
              }),
          },
    ];
  }
  const canTapPlayers = Boolean(onOpenPlayer) || organizer.plan != null;
  const handlers: DetailsHandlers = {
    movePending: moveSeat.isPending,
    scorePending: saveScore.isPending,
    confirmPending: confirmResult.isPending,
    stampPending: stampMatch.isPending,
    levelRequestPending: requestLevel.isPending,
    onMove: (sideIndex, position) =>
      moveSeat.mutate({ gameId, sideIndex, position }),
    onJoinSeat: (seat) => openJoin(seat),
    onAddPlayerAt: canAddAtSeat ? addPlayerAt : undefined,
    onChooseOpenSpot: canAddAtSeat
      ? (seat, own) => setOpenSpot({ seat, own })
      : undefined,
    onInvite: inviteAccess?.canManage ? () => setInviteOpen(true) : undefined,
    onPressPlayer: canTapPlayers ? setSelectedPlayer : undefined,
    onSaveSets: (payloads) => void saveSets(payloads),
    onConfirm: () =>
      firstMatchId && confirmResult.mutate({ gameId, matchId: firstMatchId }),
    onStamp: () => firstMatchId && stampMatch.mutate({ matchId: firstMatchId }),
    onRequestLevel: () => requestLevel.mutate({ gameId }),
  };

  const hero = gameHeroModel(details, now, locale);
  const plan = friendlyGameDetailsPlan(details);
  const playedMatch = details.phase === "final" ? plan.firstMatch : undefined;
  const menuItems = gameMenuItems({
    plan: organizer.plan,
    handlers: organizer.plan ? organizer.handlers : null,
    footerActions:
      details.phase && details.phase !== "cancelled"
        ? friendlyGameFooterActions({
            phase: details.phase,
            isOrganizer: details.isOrganizer,
            canLeaveGame: plan.canLeaveGame,
            canReportWrongScore: details.canReportWrongScore,
            playerCount: occupiedFriendlyPositions(details.sides),
            locale,
          })
        : [],
    onFooterAction: (kind) => {
      if (kind === "leave_game") {
        askLeaveGame();
        return;
      }
      organizer.onFooterAction(kind);
    },
    onEditTeams: editsTeams ? () => setEditTeamsOpen(true) : undefined,
    messages: m,
    locale,
  });
  const venue = data.venue;
  const placeLine = [plan.firstMatch?.courtName, venue?.city]
    .filter(Boolean)
    .join(" · ");
  const heroPlace = {
    name: venue?.name ?? null,
    line: placeLine || null,
    onDirections: venue
      ? () =>
          void Linking.openURL(
            directionsUrl(
              { ...venue, city: venue.city ?? "" },
              Platform.OS,
              locale,
            ),
          )
      : null,
  };
  const heroFigures = courtFigures({
    seatedCount: occupiedFriendlyPositions(details.sides),
    seatCount: details.sides.length * 2,
    durationInMinutes: plan.firstMatch?.durationInMinutes ?? null,
    pricePerPlayerFils: details.pricePerPlayerFils,
    locale,
  });

  return (
    <View style={{ flex: 1 }}>
      {playedMatch ? (
        <PlayedFriendlyGame
          gameId={gameId}
          game={details}
          match={playedMatch}
          series={data.series}
          refreshing={refreshing}
          onRefresh={onRefresh}
          organizer={organizer}
          onOpenPlayer={onOpenPlayer}
          onRenameUnclaimed={details.isOrganizer ? setRenaming : undefined}
          openAddPhotos={intent === "addPhotos"}
        />
      ) : (
        <>
          <Screen
            refreshing={refreshing}
            onRefresh={onRefresh}
            statusBarTone={hero?.tone ?? "paper"}
            header={
              hero ? (
                <GameHero
                  model={hero}
                  place={heroPlace}
                  figures={heroFigures}
                  series={data.series}
                  sport={data.sport}
                  tag={data.challenge ? m.challenge.gameDetails.tag : undefined}
                  genderTag={data.genderTag}
                  joinSettings={data}
                  onShare={
                    shareLink === "result"
                      ? () => router.push(sharePath(gameId))
                      : shareLink === "played"
                        ? () => void sharePlayedGame(data)
                        : shareLink && shareContext
                          ? () => void shareGame(shareContext, shareLink)
                          : undefined
                  }
                  onMore={
                    menuItems.length > 0 ? () => setMenuOpen(true) : undefined
                  }
                />
              ) : undefined
            }
          >
            {data.series ? (
              <SeriesGameCard gameId={gameId} game="played" />
            ) : null}
            {data.challenge ? (
              <ChallengeDetailsCard
                challenge={data.challenge}
                sport={data.sport}
                rated={data.rated}
              />
            ) : null}
            <GameDetailsContent
              game={details}
              playerRequests={
                !organizer.plan &&
                !details.cancelledAt &&
                gameRequestsVisible(data)
                  ? {
                      requests: gameOrganizerRequests(data, locale, now),
                      decisions: organizer.handlers,
                    }
                  : null
              }
              series={data.series}
              handlers={handlers}
              review={scoreReview}
              organizer={
                organizer.plan
                  ? { plan: organizer.plan, handlers: organizer.handlers }
                  : null
              }
            />
          </Screen>
          <GameDetailsBar
            game={details}
            review={scoreReview}
            handlers={{
              joinPending: registerSeat.isPending && !joinOpen,
              leaveWaitlistPending: leaveWaitlist.isPending,
              onJoin: () => openJoin(),
              onJoinWaitlist: () => registerSeat.mutate({ gameId }),
              onLeaveWaitlist: askLeaveWaitlist,
              onBrowse: () => router.push("/games"),
            }}
          />
        </>
      )}
      {sheets}
      {organizer.plan ? (
        <>
          <OrganizerSheets {...organizer.sheets} />
          <EditTeamsSheet
            visible={editTeamsOpen && editsTeams}
            onClose={() => setEditTeamsOpen(false)}
            gameId={gameId}
            format="friendly_game"
            sides={details.sides}
            matches={details.matches}
            rules={{ fullSidesOnly: false, fixedSides: false }}
            viewerUserId={details.viewerUserId}
            onSaved={refresh}
          />
          <PlayedMenuSheet
            visible={openSpot != null}
            title={
              openSpot
                ? m.editTeams.openSpot.title(
                    editTeamsSpotLabel("friendly_game", openSpot.seat, locale),
                  )
                : ""
            }
            items={openSpotItems()}
            onClose={() => setOpenSpot(null)}
          />
          <AddPlayerSheet
            visible={organizer.addPlayer.open}
            onClose={() => {
              setAddSeat(null);
              organizer.addPlayer.onClose();
            }}
            gameId={gameId}
            placement="seat"
            sides={details.sides}
            initialSeat={addSeat}
            groupName={details.groupName}
            onAdded={refresh}
          />
        </>
      ) : null}
      {playedMatch ? null : (
        <>
          <PlayedMenuSheet
            visible={menuOpen}
            title={gameTitle(details, locale)}
            items={menuItems}
            onClose={() => setMenuOpen(false)}
          />
          <PlayedPlayerSheet
            player={selectedPlayer}
            canOpenProfile={Boolean(onOpenPlayer)}
            canKick={
              selectedPlayer != null &&
              (organizer.plan?.kickableUserIds ?? []).includes(
                selectedPlayer.userId,
              )
            }
            canRename={
              details.isOrganizer &&
              selectedPlayer != null &&
              seatedPlayerCanRename(details.sides, selectedPlayer.userId)
            }
            onClose={() => setSelectedPlayer(null)}
            onOpenProfile={(userId) => {
              setSelectedPlayer(null);
              onOpenPlayer?.(userId);
            }}
            onKick={(userId) => {
              setSelectedPlayer(null);
              organizer.handlers.onKickPlayer(userId);
            }}
            onRename={(player) => {
              setSelectedPlayer(null);
              setRenaming(player);
            }}
          />
        </>
      )}
      {details.isOrganizer ? (
        <RenamePlayerSheet
          player={renaming}
          onClose={() => setRenaming(null)}
        />
      ) : null}
    </View>
  );
}
