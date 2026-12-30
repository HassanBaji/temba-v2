import {
  inviteJoinDoor,
  type InviteSeatPick,
} from "@repo/domain/game-invite-join-sheet";
import {
  gameInviteGroupGate,
  gameInviteLinkStage,
  gameInviteUsesGameJoinSheet,
  inviteLinkAcceptToast,
  type InviteKind,
  type InviteLinkPath,
  type InviteLinkPreview,
} from "@repo/domain/invites";
import { groupDisplayName } from "@repo/domain/group-join";
import { groupJoinToast } from "@repo/domain/group-join";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useCallback, useRef, useState } from "react";

import type { Slot } from "../home/home-model";
import { Notice } from "../groups/notice";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Screen } from "../primitives/screen";
import { ScreenHeader } from "../primitives/screen-header";
import { useToast } from "../primitives/toast";
import { useEnterSport } from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import {
  gamePreview,
  groupPreview,
  inviteLandingPath,
  inviteLinkFromParams,
  teamPreview,
  type InviteLinkParams,
} from "./invites-model";
import type { InviteJoinChoice } from "./invite-join-sheet";
import { InviteLinkView } from "./invite-link-view";
import { InviteSocialJoinSheet } from "./invite-social-join-sheet";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

type SheetState = { open: boolean; picked: InviteSeatPick | null };

function kindOf(link: InviteLinkPath): InviteKind {
  if (link.kind === "game-short") {
    return "game";
  }
  if (link.kind === "group-short") {
    return "group";
  }
  return link.kind;
}

function InviteLinkHeader() {
  const m = useMessages();
  return (
    <ScreenHeader
      nav="back"
      fallback="/profile"
      title={m.mobileInvite.link.title}
    />
  );
}

export function InviteLinkScreen() {
  const params = useLocalSearchParams<InviteLinkParams>();
  const m = useMessages();
  const link = inviteLinkFromParams(params);
  if (!link) {
    return (
      <Screen>
        <InviteLinkHeader />
        <Notice
          title={m.mobileInvite.link.incompleteTitle}
          description={m.mobileInvite.link.incompleteDescription}
        />
      </Screen>
    );
  }
  return <InviteLink link={link} />;
}

function InviteLink({ link }: { link: InviteLinkPath }) {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const kind = kindOf(link);
  const [refreshing, setRefreshing] = useState(false);
  const [waitingForPartner, setWaitingForPartner] = useState(false);
  const [sheet, setSheet] = useState<SheetState>({ open: false, picked: null });
  const [justJoinedGroup, setJustJoinedGroup] = useState(false);
  // A Level request that waits for the Group join to land first.
  const levelAfterJoin = useRef<InviteJoinChoice | null>(null);

  const gameCode = api.games.inviteLinkByShortCode.useQuery(
    { code: "code" in link ? link.code : "" },
    { enabled: link.kind === "game-short" },
  );
  const groupCode = api.groups.inviteLinkByShortCode.useQuery(
    { code: "code" in link ? link.code : "" },
    { enabled: link.kind === "group-short" },
  );

  const shortCode =
    link.kind === "game-short"
      ? gameCode
      : link.kind === "group-short"
        ? groupCode
        : null;
  const token = shortCode
    ? (shortCode.data?.token ?? undefined)
    : "token" in link
      ? link.token
      : undefined;
  const expiredShortCode = shortCode?.data?.token === null;
  const enabled = Boolean(token);
  const input = { token: token ?? "" };

  const group = api.groups.previewInviteLink.useQuery(input, {
    enabled: enabled && kind === "group",
    ...REFETCH_ON_FOREGROUND,
  });
  const team = api.teams.previewInviteLink.useQuery(input, {
    enabled: enabled && kind === "team",
    ...REFETCH_ON_FOREGROUND,
  });
  const game = api.games.previewInviteLink.useQuery(input, {
    enabled: enabled && kind === "game",
    ...REFETCH_ON_FOREGROUND,
  });

  const active = { group, team, game }[kind];

  function previewOf(): InviteLinkPreview | undefined {
    if (kind === "group" && group.data) {
      return groupPreview(group.data);
    }
    if (kind === "team" && team.data) {
      return teamPreview(team.data);
    }
    if (kind === "game" && game.data) {
      return gamePreview(game.data);
    }
    return undefined;
  }
  const lookupFailed = shortCode?.error ?? null;
  const error = lookupFailed ?? active.error ?? null;

  const normalised: InviteLinkPreview | undefined = expiredShortCode
    ? { status: "invalid" }
    : previewOf();

  const preview: Slot<InviteLinkPreview> = error
    ? { status: "error", message: error.message }
    : normalised
      ? { status: "ready", value: normalised }
      : { status: "loading" };
  const readyGame =
    normalised?.status === "ready" && normalised.kind === "game"
      ? normalised.game
      : null;
  useEnterSport(readyGame?.hero?.sport ?? readyGame?.group?.sport);
  const groupGate = gameInviteGroupGate(readyGame?.group);
  const groupName = readyGame?.group
    ? groupDisplayName(readyGame.group.name, locale)
    : null;

  const refetch = useCallback(async () => {
    await Promise.all([
      shortCode?.refetch(),
      enabled ? active.refetch() : undefined,
    ]);
  }, [shortCode, enabled, active]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  function land(id: string) {
    router.replace(inviteLandingPath(kind, id));
  }

  const acceptGroup = api.groups.acceptInviteLink.useMutation({
    onSuccess: async (result) => {
      toast.show(
        result.requested
          ? groupJoinToast("requestJoin", locale)
          : inviteLinkAcceptToast("group", locale),
      );
      await utils.groups.mine.invalidate();
      land(result.groupId);
    },
    onError: (e) => toast.show(e.message),
  });
  const acceptTeam = api.teams.acceptInviteLink.useMutation({
    onSuccess: async (result) => {
      toast.show(inviteLinkAcceptToast("team", locale));
      await utils.teams.mine.invalidate();
      land(result.teamId);
    },
    onError: (e) => toast.show(e.message),
  });
  // A Game join request leaves the viewer on the link, where it can be taken back.
  async function showJoinRequest() {
    setSheet((current) => ({ ...current, open: false }));
    await Promise.all([
      game.refetch(),
      utils.games.byId.invalidate(),
      utils.games.listMyGames.invalidate(),
      utils.games.listPublicPickup.invalidate(),
      utils.groups.byId.invalidate(),
      utils.users.home.invalidate(),
    ]);
  }
  const acceptGame = api.games.acceptInviteLink.useMutation({
    onSuccess: async (result) => {
      toast.show(
        inviteLinkAcceptToast(
          "game",
          locale,
          result.outcome,
          result.joinedGroup,
        ),
      );
      if (result.outcome === "waiting_for_partner") {
        setWaitingForPartner(true);
        return;
      }
      if (result.outcome === "requested") {
        await showJoinRequest();
        return;
      }
      await Promise.all([
        utils.games.byId.invalidate({ id: result.gameId }),
        utils.games.listMyGames.invalidate(),
        utils.users.home.invalidate(),
      ]);
      land(result.gameId);
    },
    onError: (e, variables) => {
      if (!variables.football) {
        toast.show(e.message);
      }
      void game.refetch();
    },
  });
  const closeSheet = () => setSheet((current) => ({ ...current, open: false }));

  function levelRequestArgs(choice: InviteJoinChoice, gameId: string) {
    return {
      gameId,
      inviteToken: token ?? "",
      sideIndex: choice.seat?.sideIndex,
      position: choice.seat?.position,
      football: choice.football ?? undefined,
    };
  }

  const requestLevel = api.games.requestLevelRange.useMutation({
    onSuccess: async () => {
      closeSheet();
      toast.show(m.level.request.sent);
      await game.refetch();
    },
    onError: (e) => toast.show(e.message),
  });
  const joinGroup = api.games.joinGroupFromInviteLink.useMutation({
    onSuccess: async (result) => {
      if (result.outcome === "joined") {
        toast.show(
          m.mobileInvite.link.group.joinedToast(groupName ?? m.group.untitled),
        );
        setJustJoinedGroup(true);
        await utils.groups.mine.invalidate();
        const pendingLevel = levelAfterJoin.current;
        levelAfterJoin.current = null;
        if (pendingLevel && readyGame) {
          requestLevel.mutate(levelRequestArgs(pendingLevel, readyGame.gameId));
        } else {
          closeSheet();
        }
      } else {
        if (result.outcome === "requested") {
          toast.show(m.mobileInvite.link.group.requestedToast);
        }
        closeSheet();
      }
      await game.refetch();
    },
    onError: (e, variables) => {
      levelAfterJoin.current = null;
      if (!variables.football && !variables.sideIndex) {
        toast.show(e.message);
      }
      void game.refetch();
    },
  });
  const withdraw = api.groups.withdrawJoinRequest.useMutation({
    onSuccess: async () => {
      toast.show(m.mobileInvite.link.group.withdrawnToast);
      await game.refetch();
    },
    onError: (e) => toast.show(e.message),
  });

  /** Group and Team links, and a Game with nothing to pick: the one-tap join. */
  function accept() {
    if (!token) {
      return;
    }
    if (kind === "group") {
      acceptGroup.mutate({ token });
    } else if (kind === "team") {
      acceptTeam.mutate({ token });
    } else {
      acceptGame.mutate({ token });
    }
  }

  /** The join sheet's one button: take the seat, hold it, or ask to play. */
  function submitJoin(choice: InviteJoinChoice) {
    if (!token || !readyGame) {
      return;
    }
    const seat = choice.seat
      ? { sideIndex: choice.seat.sideIndex, position: choice.seat.position }
      : {};
    const football = choice.football ?? undefined;
    const levelBlocked = gameInviteLinkStage(readyGame, true) === "level_range";
    const door = inviteJoinDoor({
      gate: groupGate,
      joinGroup: choice.joinGroup,
      levelBlocked,
    });
    if (door === "hold") {
      joinGroup.mutate({ token, holdSeat: true, ...seat, football });
      return;
    }
    if (door === "level_request") {
      if (groupGate === "open" && choice.joinGroup) {
        levelAfterJoin.current = choice;
        joinGroup.mutate({ token });
        return;
      }
      requestLevel.mutate(levelRequestArgs(choice, readyGame.gameId));
      return;
    }
    acceptGame.mutate({
      token,
      ...seat,
      football,
      preferredSide: choice.preferredSide,
      joinGroup: groupGate === "none" ? undefined : choice.joinGroup,
    });
  }

  function openSheet(picked: InviteSeatPick | null) {
    acceptGame.reset();
    joinGroup.reset();
    requestLevel.reset();
    setSheet({ open: true, picked });
  }

  const groupOnlyPending =
    joinGroup.isPending &&
    !joinGroup.variables?.holdSeat &&
    levelAfterJoin.current == null;
  const acceptPending =
    acceptGroup.isPending ||
    acceptTeam.isPending ||
    acceptGame.isPending ||
    joinGroup.isPending ||
    requestLevel.isPending;

  return (
    <InviteLinkView
      kind={kind}
      preview={preview}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      acceptPending={acceptPending}
      acceptError={
        acceptGame.error?.message ??
        joinGroup.error?.message ??
        requestLevel.error?.message ??
        null
      }
      waitingForPartner={waitingForPartner}
      onAccept={accept}
      onPickPartner={(gameId) => router.replace(`/games/${gameId}` as Href)}
      onGoHome={() => router.replace("/")}
      onRetry={() => void refetch()}
      sheetOpen={sheet.open}
      sheetPicked={sheet.picked}
      onOpenSheet={openSheet}
      onCloseSheet={closeSheet}
      onSubmitJoin={submitJoin}
      gameJoinApproval={
        game.data?.status === "ready"
          ? {
              requiresApproval: game.data.requiresApproval,
              viewerNeedsApproval: game.data.viewerNeedsApproval,
              joinRequest: game.data.joinRequest,
            }
          : null
      }
      socialJoinSheet={
        token && readyGame && gameInviteUsesGameJoinSheet(readyGame, true) ? (
          <InviteSocialJoinSheet
            gameId={readyGame.gameId}
            inviteToken={token}
            visible={sheet.open}
            initialSeat={
              sheet.picked && sheet.picked.position !== "either"
                ? {
                    sideIndex: sheet.picked.sideIndex,
                    position: sheet.picked.position,
                  }
                : null
            }
            seatPending={acceptGame.isPending}
            seatError={acceptGame.error?.message ?? null}
            onClose={closeSheet}
            onJoinSeat={(seat) => acceptGame.mutate({ token, ...seat })}
            onJoined={({ requested }) =>
              requested ? void showJoinRequest() : land(readyGame.gameId)
            }
          />
        ) : null
      }
      groupOnlyPending={groupOnlyPending}
      onJoinGroupOnly={() => token && joinGroup.mutate({ token })}
      justJoinedGroup={justJoinedGroup}
      withdrawPending={withdraw.isPending}
      onWithdraw={(requestId) => withdraw.mutate({ requestId })}
      onOpenGroup={(groupId) => router.push(`/groups/${groupId}` as Href)}
    />
  );
}
