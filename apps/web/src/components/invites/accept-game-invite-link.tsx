"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import { ErrorState } from "~/components/common/error-state";
import {
  GameInviteBar,
  GameInviteCard,
  GameInviteGroupCard,
  GameInviteLevelCard,
  GameInviteNotice,
  GameInviteRequestCard,
  GameInviteRows,
  InviteSeatCourt,
  InviteSitHereTile,
} from "~/components/invites/game-invite-landing";
import { GameLinkSocialJoinSheet } from "~/components/invites/game-link-social-join-sheet";
import {
  InviteJoinSheet,
  type InviteJoinChoice,
} from "~/components/invites/invite-join-sheet";
import {
  InviteOutcome,
  InvitePreviewError,
} from "~/components/invites/invite-outcome";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatGameStart } from "@repo/domain/format-game-start";
import { gameDisplayName } from "@repo/domain/game-custom-name";
import {
  gameInviteHeroModel,
  gameInviteLevelCard,
  gameInviteLevelFit,
  gameInviteSharerName,
  gameInviteWebRows,
} from "@repo/domain/game-invite-hero";
import {
  gameInviteSeatCourt,
  inviteJoinDoor,
  inviteJoinSheetAlone,
  type InviteSeatPick,
} from "@repo/domain/game-invite-join-sheet";
import {
  joinActionLabel,
  joinApprovalNotice,
} from "@repo/domain/game-join-settings";
import { groupDisplayName } from "@repo/domain/group-join";
import {
  gameInviteGroupGate,
  gameInviteGroupJoinedCopy,
  gameInviteGroupRequestCard,
  gameInviteLinkStage,
  gameInviteSeatState,
  gameInviteUsesGameJoinSheet,
  inviteLinkAcceptToast,
  inviteLinkJoinLabel,
  levelRangeGateAction,
} from "@repo/domain/invites";
import { authCrossLinkUrl } from "~/lib/auth-redirect";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { tournamentPartnerInviteLandingTarget } from "@repo/domain/tournament-join";
import { gameHomeTargetHref } from "~/lib/game-home-tab";
import { api } from "~/trpc/react";

type SheetState = { open: boolean; picked: InviteSeatPick | null };

export function AcceptGameInviteLink({
  token,
  isSignedIn,
  returnPath,
}: {
  token: string;
  isSignedIn: boolean;
  returnPath: string;
}) {
  const router = useRouter();
  const m = useMessages();
  const locale = useLocale();
  const [sheet, setSheet] = React.useState<SheetState>({
    open: false,
    picked: null,
  });
  const [justJoinedGroup, setJustJoinedGroup] = React.useState(false);
  // A Level request that waits for the Group join to land first.
  const levelAfterJoin = React.useRef<InviteJoinChoice | null>(null);
  const utils = api.useUtils();
  const preview = api.games.previewInviteLink.useQuery({ token });

  const ready = preview.data?.status === "ready" ? preview.data : undefined;
  const stage = ready ? gameInviteLinkStage(ready, isSignedIn) : "accept";
  const group = ready?.group ?? null;
  const groupGate = gameInviteGroupGate(group);
  const groupName = group ? groupDisplayName(group.name, locale) : null;

  const closeSheet = () => setSheet((current) => ({ ...current, open: false }));

  function levelRequestArgs(choice: InviteJoinChoice, gameId: string) {
    return {
      gameId,
      inviteToken: token,
      sideIndex: choice.seat?.sideIndex,
      position: choice.seat?.position,
      football: choice.football ?? undefined,
    };
  }

  const requestLevelRange = api.games.requestLevelRange.useMutation({
    onSuccess: async () => {
      toast.success(m.webAuth.invites.requestSent);
      closeSheet();
      await preview.refetch();
    },
    onError: (error) => {
      toastGlobalFormError(error);
    },
  });
  const accept = api.games.acceptInviteLink.useMutation({
    onSuccess: (result) => {
      toast.success(
        inviteLinkAcceptToast(
          "game",
          locale,
          result.outcome,
          result.joinedGroup,
        ),
      );
      if (result.outcome === "waiting_for_partner") {
        return;
      }
      if (result.outcome === "requested") {
        closeSheet();
        void preview.refetch();
        return;
      }
      router.replace(`/dashboard/games/${result.gameId}`);
    },
    onError: () => {
      void preview.refetch();
    },
  });
  const withdrawJoinRequest = api.games.withdrawJoinRequest.useMutation({
    onSuccess: async () => {
      toast.success(m.game.joinApproval.withdrawn);
      await Promise.all([
        preview.refetch(),
        utils.games.byId.invalidate(),
        utils.games.listMyGames.invalidate(),
        utils.users.home.invalidate(),
      ]);
    },
    onError: (error) => {
      toastGlobalFormError(error);
    },
  });
  const joinGroup = api.games.joinGroupFromInviteLink.useMutation({
    onSuccess: async (result) => {
      if (result.outcome === "joined") {
        toast.success(
          m.mobileInvite.link.group.joinedToast(groupName ?? m.group.untitled),
        );
        setJustJoinedGroup(true);
        const pendingLevel = levelAfterJoin.current;
        levelAfterJoin.current = null;
        if (pendingLevel && ready) {
          requestLevelRange.mutate(
            levelRequestArgs(pendingLevel, ready.gameId),
          );
        } else {
          closeSheet();
        }
      } else {
        if (result.outcome === "requested") {
          toast.success(m.mobileInvite.link.group.requestedToast);
        }
        closeSheet();
      }
      await preview.refetch();
    },
    onError: () => {
      levelAfterJoin.current = null;
      void preview.refetch();
    },
  });
  const withdraw = api.groups.withdrawJoinRequest.useMutation({
    onSuccess: async () => {
      toast.success(m.mobileInvite.link.group.withdrawnToast);
      await preview.refetch();
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const levelBlocked = stage === "level_range";
  const levelPending =
    levelBlocked && ready?.levelRangeRequest?.status === "pending";
  const partnerRequiredJoin = stage === "partner";
  const football = ready?.football ?? null;
  const sides = ready?.sides ?? [];
  const seatGame = sides.length > 0;
  const socialJoin = ready
    ? gameInviteUsesGameJoinSheet(ready, isSignedIn)
    : false;
  // An Americano has nothing to pick, so a member joins in one tap.
  const asksForSide =
    !partnerRequiredJoin &&
    ready?.asksForSide === true &&
    inviteJoinSheetAlone({ kind: football ? "football" : "padel", sides });
  const openSeats = football
    ? Math.max(0, (football.playersAllowed ?? 0) - football.players.length)
    : (ready?.vacantSeats.length ?? 0);
  const seatState = gameInviteSeatState({
    registrationStatus: ready?.registrationStatus ?? "open",
    vacantSeatCount: ready?.vacantSeats.length ?? 0,
  });
  const joinFrozen = seatState.joinFrozen;
  const waitlistOnly = seatGame && seatState.waitlistOnly;
  const joinPending =
    accept.isPending || joinGroup.isPending || requestLevelRange.isPending;
  const gameName = ready
    ? gameDisplayName(ready.game, locale)
    : m.invite.kind.game;

  function submit(choice: InviteJoinChoice) {
    if (!ready || joinPending) {
      return;
    }
    const seat = choice.seat
      ? { sideIndex: choice.seat.sideIndex, position: choice.seat.position }
      : {};
    const footballPick = choice.football ?? undefined;
    const door = inviteJoinDoor({
      gate: groupGate,
      joinGroup: choice.joinGroup,
      levelBlocked,
    });
    if (door === "hold") {
      joinGroup.mutate({
        token,
        holdSeat: true,
        ...seat,
        football: footballPick,
      });
      return;
    }
    if (door === "level_request") {
      if (groupGate === "open" && choice.joinGroup) {
        levelAfterJoin.current = choice;
        joinGroup.mutate({ token });
        return;
      }
      requestLevelRange.mutate(levelRequestArgs(choice, ready.gameId));
      return;
    }
    accept.mutate({
      token,
      ...seat,
      football: footballPick,
      preferredSide: choice.preferredSide,
      joinGroup: groupGate === "none" ? undefined : choice.joinGroup,
    });
  }

  function openSheet(picked: InviteSeatPick | null) {
    accept.reset();
    joinGroup.reset();
    requestLevelRange.reset();
    setSheet({ open: true, picked });
  }

  if (preview.isLoading || (preview.isError && preview.isFetching)) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  if (preview.isError) {
    return <InvitePreviewError onRetry={() => void preview.refetch()} />;
  }

  if (
    preview.data?.status === "invalid" ||
    preview.data?.status === "unavailable"
  ) {
    return (
      <InviteOutcome
        outcome={preview.data.status}
        hostLabel="Game"
        isSignedIn={isSignedIn}
      />
    );
  }

  if (accept.data?.outcome === "waiting_for_partner") {
    return (
      <InviteOutcome
        outcome="waiting_for_partner"
        hostLabel="Game"
        isSignedIn={isSignedIn}
      />
    );
  }

  if (accept.isError && !sheet.open) {
    return (
      <ErrorState
        title={m.webAuth.invites.couldNotJoin}
        error={accept.error}
        onRetry={() => accept.mutate(accept.variables ?? { token })}
        headingLevel={1}
      />
    );
  }

  if (!ready) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    );
  }

  const hero = ready.hero;
  const heroModel = gameInviteHeroModel(hero, new Date(), locale);
  const sharer = gameInviteSharerName(hero);
  const heroCopy = m.mobileInvite.link.hero;
  const groupCopy = m.mobileInvite.link.group;
  const fit = gameInviteLevelFit({
    isSignedIn,
    viewerLevelTenths: ready.viewerLevelTenths,
    viewerPassesLevelRange: ready.viewerPassesLevelRange,
    levelMinTenths: ready.levelMinTenths,
    levelMaxTenths: ready.levelMaxTenths,
  });
  const asksAboutGroup =
    isSignedIn && (groupGate === "open" || groupGate === "approval");
  const levelCard = gameInviteLevelCard({
    levelMinTenths: ready.levelMinTenths,
    levelMaxTenths: ready.levelMaxTenths,
    viewerLevelTenths: ready.viewerLevelTenths,
    fit,
    asksAboutGroup,
    locale,
    sport: hero.sport,
  });
  const barOpenSeats =
    football || ready.vacantSeats.length > 0
      ? openSeats
      : (heroModel.openSeats ?? 0);
  const seatsTitle =
    barOpenSeats > 0 ? groupCopy.seatsOpen(barOpenSeats) : null;
  const signInHref = authCrossLinkUrl("/login", returnPath);
  const groupLine =
    group && justJoinedGroup && groupName
      ? heroCopy.joinedNote(groupName)
      : group && groupGate === "none" && groupName
        ? heroCopy.memberNote(groupName)
        : heroCopy.notMemberYet(sharer);
  const groupOnlyPending =
    joinGroup.isPending &&
    !joinGroup.variables?.holdSeat &&
    levelAfterJoin.current == null;
  const viewerOnGame = hero.players.some((player) => player.isViewer);
  const groupAction = !isSignedIn ? (
    <Button variant="outline-inverse" size="sm" asChild>
      <Link href={signInHref}>{groupCopy.joinGroup}</Link>
    </Button>
  ) : asksAboutGroup ? (
    <Button
      variant="outline-inverse"
      size="sm"
      disabled={joinPending}
      pending={groupOnlyPending}
      onClick={() => joinGroup.mutate({ token })}
    >
      {groupCopy.joinGroup}
    </Button>
  ) : group && groupGate === "none" && !justJoinedGroup ? (
    <Button variant="link" size="sm" className="text-on-focus px-0" asChild>
      <Link href={`/dashboard/groups/${group.id}`}>{groupCopy.goToGroup}</Link>
    </Button>
  ) : null;
  const signInBar = (
    <GameInviteBar
      title={seatsTitle}
      subline={heroCopy.signInSubline}
      action={
        <Button variant="inverse" size="lg" asChild>
          <Link href={signInHref}>{heroCopy.signInToJoin}</Link>
        </Button>
      }
    />
  );

  const requestedGate = isSignedIn && groupGate === "requested";
  const joinNotice = isSignedIn
    ? joinApprovalNotice(
        {
          requiresApproval: ready.requiresApproval,
          viewerNeedsApproval: ready.viewerNeedsApproval,
          joinRequest: ready.joinRequest,
          isRegistered: viewerOnGame,
          canRegister: !joinFrozen,
        },
        locale,
      )
    : null;
  const joinRequestPending = joinNotice?.state === "pending";
  const joinNote =
    joinNotice && !joinRequestPending && !joinFrozen ? (
      <p role="note" className="text-meta text-dim">
        {joinNotice.body}
      </p>
    ) : null;
  const canSit =
    !viewerOnGame &&
    !partnerRequiredJoin &&
    !joinFrozen &&
    !requestedGate &&
    !levelPending &&
    !joinRequestPending;
  const onSit = !canSit
    ? null
    : isSignedIn
      ? (picked: InviteSeatPick | null) => openSheet(picked)
      : () => router.push(signInHref);
  const court = seatGame ? gameInviteSeatCourt(sides, locale) : null;
  const seats = court ? (
    <InviteSeatCourt
      court={court}
      onSit={
        onSit && !waitlistOnly
          ? (seat) =>
              onSit({ sideIndex: seat.sideIndex, position: seat.position })
          : null
      }
    />
  ) : undefined;
  const footballTile =
    football && openSeats > 0 ? (
      <InviteSitHereTile
        sub={heroCopy.sitHereFootball(groupCopy.seatsOpen(openSeats))}
        onSit={onSit ? () => onSit(null) : null}
      />
    ) : null;
  const joinedCopy =
    group && justJoinedGroup
      ? gameInviteGroupJoinedCopy(group, openSeats, locale)
      : null;
  const joinedNotice =
    group && joinedCopy ? (
      <GameInviteNotice
        title={joinedCopy.title}
        description={joinedCopy.description}
        action={
          <Button variant="outline-inverse" size="sm" asChild>
            <Link href={`/dashboard/groups/${group.id}`}>
              {joinedCopy.openGroupLabel}
            </Link>
          </Button>
        }
      />
    ) : null;
  const joinSheet =
    socialJoin && !viewerOnGame ? (
      <GameLinkSocialJoinSheet
        gameId={ready.gameId}
        token={token}
        open={sheet.open}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        initialSeat={
          sheet.picked && sheet.picked.position !== "either"
            ? {
                sideIndex: sheet.picked.sideIndex,
                position: sheet.picked.position,
              }
            : null
        }
        pending={accept.isPending}
        onPickSeat={(sideIndex, position) =>
          accept.mutateAsync({ token, sideIndex, position })
        }
      />
    ) : isSignedIn &&
      (seatGame || football || asksForSide || groupGate !== "none") ? (
      <InviteJoinSheet
        open={sheet.open}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        input={{
          kind: football ? "football" : "padel",
          sides,
          picked: sheet.picked,
          usualSide: null,
          teamsMadeAt: null,
          group,
          gate: groupGate,
          gamePublic: ready.isPublic ?? false,
          levelBlocked,
          asksForSide: ready.asksForSide === true,
          locale,
        }}
        football={
          football
            ? { players: football.players, preferred: football.preferred }
            : null
        }
        pending={joinPending}
        error={
          accept.error?.message ??
          joinGroup.error?.message ??
          requestLevelRange.error?.message ??
          null
        }
        viewerNeedsApproval={ready.viewerNeedsApproval}
        onSubmit={submit}
      />
    ) : null;

  function page(args: { content?: React.ReactNode; bar: React.ReactNode }) {
    return (
      <div className="flex flex-1 flex-col gap-3">
        <GameInviteCard
          model={heroModel}
          seats={seats}
          countHint={court && canSit ? heroCopy.tapASeat : null}
          afterSeats={footballTile}
        />
        {args.content}
        {levelCard ? <GameInviteLevelCard card={levelCard} /> : null}
        {hero.groupCard ? (
          <GameInviteGroupCard
            group={hero.groupCard}
            line={groupLine}
            action={groupAction}
          />
        ) : null}
        <GameInviteRows rows={gameInviteWebRows(hero, locale)} />
        {args.bar}
        {joinSheet}
      </div>
    );
  }

  if (!isSignedIn) {
    return page({ bar: signInBar });
  }

  if (viewerOnGame) {
    return page({
      bar: (
        <GameInviteBar
          title={heroCopy.playingTitle}
          subline={null}
          action={
            <Button variant="inverse" size="lg" asChild>
              <Link href={`/dashboard/games/${ready.gameId}`}>
                {heroCopy.openGameTitle}
              </Link>
            </Button>
          }
        />
      ),
    });
  }

  if (joinNotice && joinRequestPending) {
    return page({
      content: (
        <GameInviteRequestCard
          title={joinNotice.title ?? m.game.joinApproval.pendingTitle}
          description={joinNotice.body}
          sharedBy={null}
          withdraw={
            <button
              type="button"
              className="text-meta text-dim hover:text-on-focus min-h-11 w-full py-3 disabled:opacity-60"
              disabled={withdrawJoinRequest.isPending}
              onClick={() =>
                withdrawJoinRequest.mutate({ gameId: ready.gameId })
              }
            >
              {m.game.joinApproval.withdraw}
            </button>
          }
        />
      ),
      bar: <GameInviteBar title={joinNotice.title} subline={null} />,
    });
  }

  if (requestedGate && group) {
    const request = group.pendingRequest;
    const heldLabel = request?.seatHeldUntil
      ? formatGameStart(request.seatHeldUntil, locale)
      : null;
    const copy = gameInviteGroupRequestCard(group, heldLabel, locale);
    return page({
      content: (
        <GameInviteRequestCard
          title={copy.title}
          description={copy.description}
          sharedBy={
            copy.sharedByValue
              ? { label: copy.sharedByLabel, value: copy.sharedByValue }
              : null
          }
          withdraw={
            request ? (
              <button
                type="button"
                className="text-meta text-dim hover:text-on-focus min-h-11 w-full py-3 disabled:opacity-60"
                disabled={withdraw.isPending}
                onClick={() => withdraw.mutate({ requestId: request.id })}
              >
                {copy.withdrawLabel}
              </button>
            ) : null
          }
        />
      ),
      bar: <GameInviteBar title={copy.barTitle} subline={copy.barSubline} />,
    });
  }

  if (partnerRequiredJoin) {
    return page({
      content: (
        <>
          <p className="text-body text-dim">
            {m.tournament.join.partnerInviteLanding}
          </p>
          {joinNote}
        </>
      ),
      bar: (
        <GameInviteBar
          title={seatsTitle}
          subline={null}
          action={
            <Button variant="inverse" size="lg" asChild>
              <Link
                href={gameHomeTargetHref(
                  tournamentPartnerInviteLandingTarget(ready.gameId),
                )}
              >
                {m.tournament.join.pickAPartner}
              </Link>
            </Button>
          }
        />
      ),
    });
  }

  if (levelPending) {
    const action = levelRangeGateAction({
      requestStatus: "pending",
      canRequest: false,
      requesting: false,
      locale,
    });
    return page({
      content: joinedNotice,
      bar: (
        <GameInviteBar
          title={null}
          subline={action.kind === "pending-note" ? action.text : null}
        />
      ),
    });
  }

  const joinContent = (
    <>
      {joinedNotice}
      {joinNote}
    </>
  );
  const approval = { viewerNeedsApproval: ready.viewerNeedsApproval };

  if (waitlistOnly && !levelBlocked && groupGate === "none") {
    return page({
      content: joinContent,
      bar: (
        <GameInviteBar
          title={null}
          subline={null}
          action={
            <Button
              variant="inverse"
              size="lg"
              className="w-full"
              onClick={() => accept.mutate({ token })}
              disabled={joinPending}
            >
              {joinPending
                ? m.webAuth.invites.joiningShort
                : joinActionLabel(
                    approval,
                    m.invite.inbox.joinWaitlistLabel,
                    locale,
                  )}
            </Button>
          }
        />
      ),
    });
  }

  const opensSheet =
    seatGame || football != null || asksForSide || groupGate !== "none";
  const sheetSubline = football
    ? heroCopy.barSheetFootball
    : socialJoin
      ? heroCopy.barSheetSocial
      : seatGame
        ? heroCopy.barSheetPadel
        : groupGate !== "none"
          ? groupCopy.asksFirst
          : null;
  if (opensSheet && !joinFrozen) {
    return page({
      content: joinContent,
      bar: (
        <GameInviteBar
          title={seatsTitle}
          subline={group && justJoinedGroup ? groupCopy.oneTap : sheetSubline}
          action={
            <Button
              variant="inverse"
              size="lg"
              disabled={joinPending}
              onClick={() => openSheet(null)}
            >
              {joinActionLabel(approval, groupCopy.joinGame, locale)}
            </Button>
          }
        />
      ),
    });
  }

  if (joinFrozen) {
    return page({
      bar: (
        <GameInviteBar title={null} subline={m.invite.inbox.seatCopy.frozen} />
      ),
    });
  }

  return page({
    content: joinContent,
    bar: (
      <GameInviteBar
        title={seatsTitle}
        subline={null}
        action={
          <Button
            variant="inverse"
            size="lg"
            disabled={joinPending}
            pending={accept.isPending}
            onClick={() => accept.mutate({ token })}
          >
            {accept.isPending
              ? m.webAuth.invites.joining(gameName)
              : inviteLinkJoinLabel(
                  gameName,
                  locale,
                  ready.viewerNeedsApproval,
                )}
          </Button>
        }
      />
    ),
  });
}
