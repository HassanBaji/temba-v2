"use client";

import { useUser } from "@clerk/nextjs";
import { Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import {
  CreateFlowShell,
  CreateFlowSkeleton,
} from "~/app/dashboard/games/new/create-flow-shell";
import { FriendlyGameSteps } from "~/app/dashboard/games/new/friendly-game-steps";
import { FriendlyTournamentSteps } from "~/app/dashboard/games/new/friendly-tournament-steps";
import { SocialCreateHeader } from "~/app/dashboard/games/new/_parts/social-create-header";
import { socialWhenValue } from "~/app/dashboard/games/new/_parts/social-when";
import { TypeStep } from "~/app/dashboard/games/new/type-step";
import { ConfirmDialog } from "~/components/common/confirm-dialog";
import { EmptyState } from "~/components/common/empty-state";
import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { PageTitle } from "~/components/layout/page-title";
import { seriesAttachPick } from "~/components/series/series-field";
import { useSeriesAttachOptions } from "~/components/series/use-series-attach-options";
import { Button } from "~/components/ui/button";
import { FormErrorSummary } from "~/components/ui/form-error-summary";
import {
  CREATE_FLOW_FIELD_IDS,
  DEFAULT_TOURNAMENT_SHAPE,
  MATCH_MINUTES_NOT_SET,
  changeFootballPlayersAllowed,
  changeFootballSideSize,
  createFlowFirstStep,
  createFlowLaterSteps,
  createFlowStepForField,
  createVenueCopy,
  earliestCreateDay,
  friendlyGameKickoff,
  friendlyGamePreviewLines,
  friendlyTournamentDefaultName,
  openLevelRange,
  resetCreateBranch,
  changeCreateGroup,
  changeCreateVenue,
  choosePublicGame,
  choosePublicGameSport,
  createDraftSport,
  isGroupGameShownInPublic,
  isPublicGameDraft,
  publicGameOffered,
  showGroupGameInPublic,
  changeCreateDay,
  createLevelRangeShown,
  createSizeValue,
  createTeamCountOfSize,
  keepNamedCourts,
  parseCreateMatchMinutes,
  validateFriendlyGameWhen,
  validateFriendlyGameWhere,
  parseCreateFlowStep,
  parseCreateFlowType,
  resolveCreateFlowStep,
  type CreateFlowStep,
  type CreateGameTypeId,
  type CreateTournamentShape,
  type FriendlyGameDraft,
} from "@repo/domain/create-game-flow";
import {
  createAudienceHeading,
  createDraftAudience,
  publicGameVenueNote,
} from "@repo/domain/game-audience";
import { formatDayLabel } from "@repo/domain/game-window";
import { socialCourtCount, toggleNamedCourt } from "@repo/domain/social-courts";
import {
  applyTeamCountChange,
  reclampQualifiersPerPool,
  validateFootballGameSubmit,
  validateFriendlyGameSubmit,
  validateFriendlyTournamentSubmit,
  validateTournamentStepThree,
  validateTournamentStepTwo,
  type CreateSubmitIssue,
} from "@repo/domain/create-game-submit";
import { browserSessionStorage } from "~/lib/browser-session-storage";
import { createGameFlowHref } from "~/lib/create-game-flow-href";
import {
  clearCreateGameDrafts,
  initialCreateGameDraft,
  isCreateGameDraftDirty,
  readCreateGameDraft,
  serializeCreateGameDraft,
  writeCreateGameDraft,
  type CreateGameDraft,
} from "@repo/domain/create-game-draft";
import {
  fieldErrorMessage,
  focusFormFailure,
  globalFormErrorMessage,
  splitTrpcFormError,
  toastGlobalFormError,
} from "~/lib/form-mutation-error";
import {
  LEVEL_BAND_SELECT_NONE,
  type LevelBandSelectValue,
} from "@repo/domain/level-range";
import {
  DEFAULT_QUALIFIERS_PER_POOL,
  defaultPoolCount,
  TOURNAMENT_DEFAULT_TEAM_COUNT,
} from "@repo/domain/tournament-sizing";
import type { GameGenderTag } from "@repo/domain/game-gender-tag";
import type { MvpMode } from "@repo/domain/marks";
import { DEFAULT_SPORT, type Sport } from "@repo/domain/sport";
import { api } from "~/trpc/react";

type FormFailure = Parameters<typeof focusFormFailure>[0];

function focusElement(id: string) {
  document.getElementById(id)?.focus();
}

function NewGameForm() {
  const m = useMessages();
  const locale = useLocale();
  const c = m.webDashboard.createGame;
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedGroupId = searchParams.get("groupId") ?? undefined;
  const { isLoaded: userLoaded, user } = useUser();
  const operator = user?.publicMetadata.operator === true;
  const typeParam = parseCreateFlowType(searchParams.get("type"));
  const stepParam = parseCreateFlowStep(searchParams.get("step"));

  const summaryRef = React.useRef<HTMLDivElement>(null);
  const pendingFocus = React.useRef<{
    step: CreateFlowStep;
    elementId?: string;
    error?: FormFailure;
  } | null>(null);
  const [session] = React.useState(() => ({ now: new Date() }));
  const [selectedGroupId, setSelectedGroupId] = React.useState("");
  const [groupFieldError, setGroupFieldError] = React.useState<
    string | undefined
  >();
  const [day, setDay] = React.useState(() => earliestCreateDay(session.now));
  const [startTime, setStartTime] = React.useState("");
  const [finishTime, setFinishTime] = React.useState("");
  const [venueId, setVenueId] = React.useState("");
  const [courtId, setCourtId] = React.useState("none");
  const [pricePerPlayer, setPricePerPlayer] = React.useState("");
  const [levelMin, setLevelMin] = React.useState<LevelBandSelectValue>(
    LEVEL_BAND_SELECT_NONE,
  );
  const [levelMax, setLevelMax] = React.useState<LevelBandSelectValue>(
    LEVEL_BAND_SELECT_NONE,
  );
  const [courtIds, setCourtIds] = React.useState<string[]>([]);
  const [teamCount, setTeamCount] = React.useState(
    TOURNAMENT_DEFAULT_TEAM_COUNT,
  );
  const [tournamentShape, setTournamentShape] =
    React.useState<CreateTournamentShape>(DEFAULT_TOURNAMENT_SHAPE);
  const [poolCount, setPoolCount] = React.useState(() =>
    defaultPoolCount(TOURNAMENT_DEFAULT_TEAM_COUNT),
  );
  const [qualifiersPerPool, setQualifiersPerPool] = React.useState(
    DEFAULT_QUALIFIERS_PER_POOL,
  );
  const [matchMinutesInput, setMatchMinutesInput] = React.useState(
    MATCH_MINUTES_NOT_SET,
  );
  const [nameTouched, setNameTouched] = React.useState(false);
  const [name, setName] = React.useState(() =>
    friendlyTournamentDefaultName(earliestCreateDay(session.now), locale),
  );
  const [customName, setCustomName] = React.useState("");
  const [preferLevelRange, setPreferLevelRange] = React.useState(false);
  const [isPublic, setIsPublic] = React.useState(false);
  const [newPlayersAsk, setNewPlayersAsk] = React.useState(true);
  const [publicSport, setPublicSport] = React.useState<Sport>(DEFAULT_SPORT);
  const [allowSoloRegister, setAllowSoloRegister] = React.useState(true);
  const [organizerMakesTeams, setOrganizerMakesTeams] = React.useState(false);
  const [sideSize, setSideSize] = React.useState(
    () => initialCreateGameDraft(session.now, locale).sideSize,
  );
  const [playersAllowed, setPlayersAllowed] = React.useState(
    () => initialCreateGameDraft(session.now, locale).playersAllowed,
  );
  const [rated, setRated] = React.useState(true);
  const [trackPayments, setTrackPayments] = React.useState(false);
  const [keepersPlayFree, setKeepersPlayFree] = React.useState(true);
  const [mvpMode, setMvpMode] = React.useState<MvpMode>("vote");
  const [seriesId, setSeriesId] = React.useState<string | null>(null);
  const [genderTag, setGenderTag] = React.useState<GameGenderTag | null>(null);
  const [requiresApproval, setRequiresApproval] = React.useState(false);
  const [isHidden, setIsHidden] = React.useState(false);
  const [errors, setErrors] = React.useState<
    Record<string, string | undefined>
  >({});
  const [draftRestored, setDraftRestored] = React.useState(false);
  const [discardOpen, setDiscardOpen] = React.useState(false);
  const [focusRequest, setFocusRequest] = React.useState(0);
  const draftClosed = React.useRef(false);

  function applyDraft(next: CreateGameDraft) {
    setSelectedGroupId(next.groupId);
    setVenueId(next.venueId);
    setCourtId(next.courtId);
    setCourtIds(next.courtIds);
    setDay(next.day);
    setStartTime(next.startTime);
    setFinishTime(next.finishTime);
    setPricePerPlayer(next.pricePerPlayer);
    setLevelMin(next.levelMin);
    setLevelMax(next.levelMax);
    setPreferLevelRange(next.preferLevelRange);
    setTeamCount(next.teamCount);
    setTournamentShape(next.tournamentShape);
    setPoolCount(next.poolCount);
    setQualifiersPerPool(next.qualifiersPerPool);
    setMatchMinutesInput(next.matchMinutes);
    setName(next.name);
    setNameTouched(next.nameTouched);
    setCustomName(next.customName);
    setIsPublic(next.isPublic);
    setNewPlayersAsk(next.newPlayersAsk);
    setPublicSport(next.publicSport);
    setAllowSoloRegister(next.allowSoloRegister);
    setOrganizerMakesTeams(next.organizerMakesTeams);
    setSideSize(next.sideSize);
    setPlayersAllowed(next.playersAllowed);
    setRated(next.rated);
    setTrackPayments(next.trackPayments);
    setKeepersPlayFree(next.keepersPlayFree);
    setGenderTag(next.genderTag);
    setRequiresApproval(next.requiresApproval);
    setIsHidden(next.isHidden);
  }

  React.useEffect(() => {
    if (draftRestored) {
      return;
    }
    const restored = typeParam
      ? readCreateGameDraft(browserSessionStorage(), typeParam)
      : null;
    if (restored) {
      applyDraft(restored);
    }
    setDraftRestored(true);
  }, [draftRestored, typeParam]);

  const publicGame =
    typeParam === "friendly_game" &&
    operator &&
    isPublicGameDraft({ groupId: selectedGroupId, isPublic });
  const draft: FriendlyGameDraft & { matchMinutes: string } = {
    groupId: selectedGroupId,
    venueId,
    day,
    startTime,
    finishTime,
    isPublic: publicGame,
    matchMinutes: matchMinutesInput,
  };
  const createGroups = api.games.listCreateGroups.useQuery();
  const selectedGroup = createGroups.data?.find(
    (group) => group.id === selectedGroupId,
  );
  const sport = createDraftSport(
    { groupId: selectedGroupId, isPublic: publicGame, publicSport },
    selectedGroup?.sport,
  );
  const football = sport === "football";
  const firstStep = createFlowFirstStep(sport);
  const flowType = football ? "friendly_game" : typeParam;
  const resolvedStep = resolveCreateFlowStep({
    type: flowType,
    requestedStep: stepParam,
    draft,
    now: session.now,
  });
  const displayedStep = Math.max(resolvedStep, firstStep) as CreateFlowStep;
  const groupVerified = selectedGroup?.verified ?? false;
  const groupShown =
    groupVerified &&
    isGroupGameShownInPublic({ groupId: selectedGroupId, isPublic });
  const audience = createDraftAudience({
    groupId: selectedGroupId,
    isPublic: publicGame || groupShown,
  });
  const seriesWhen = validateFriendlyGameWhen(
    day,
    startTime,
    finishTime,
    locale,
    session.now,
  );
  const seriesAttach = useSeriesAttachOptions({
    groupId: selectedGroupId,
    windowStart: seriesWhen.ok ? seriesWhen.windowStart : null,
    enabled: groupVerified && !publicGame,
  });
  const pickedSeries = seriesAttachPick(seriesAttach.options, seriesId);
  const seriesInput = pickedSeries ? { seriesId: pickedSeries.id } : {};

  React.useEffect(() => {
    if (seriesAttach.loaded && seriesId && !pickedSeries) {
      setSeriesId(null);
    }
  }, [pickedSeries, seriesAttach.loaded, seriesId]);
  const venuesWanted = Boolean(selectedGroupId) || publicGame;
  const picker = api.games.listCreateVenues.useQuery(
    publicGame ? { publicGame: true, sport } : { groupId: selectedGroupId },
    { enabled: venuesWanted },
  );
  const selectedVenue = picker.data?.venues.find(
    (venue) => venue.id === venueId,
  );
  const venueCourtCount = selectedVenue?.courts.length ?? 0;
  const emptyCatalog =
    picker.data !== undefined &&
    !picker.data.locked &&
    picker.data.venues.length === 0;
  const linkedVenueId = picker.data?.locked
    ? picker.data.venues[0]?.id
    : undefined;

  React.useEffect(() => {
    if (!linkedVenueId) {
      return;
    }
    setVenueId(linkedVenueId);
  }, [linkedVenueId]);

  const createDraft: CreateGameDraft = {
    groupId: selectedGroupId,
    venueId,
    courtId,
    courtIds,
    day,
    startTime,
    finishTime,
    pricePerPlayer,
    levelMin,
    levelMax,
    preferLevelRange,
    teamCount,
    tournamentShape,
    poolCount,
    qualifiersPerPool,
    matchMinutes: matchMinutesInput,
    name,
    nameTouched,
    customName,
    isPublic,
    newPlayersAsk,
    publicSport,
    allowSoloRegister,
    organizerMakesTeams,
    sideSize,
    playersAllowed,
    rated,
    trackPayments,
    keepersPlayFree,
    genderTag,
    requiresApproval,
    isHidden,
  };
  const initialGroupId =
    requestedGroupId &&
    createGroups.data?.some((group) => group.id === requestedGroupId)
      ? requestedGroupId
      : "";
  const fromGroup = initialGroupId !== "";
  const startedOutsideGroup =
    draftRestored && fromGroup && selectedGroupId !== initialGroupId;

  // A Game started inside a Group is that Group's, whatever a restored draft held.
  if (startedOutsideGroup) {
    applyDraft(changeCreateGroup(createDraft, initialGroupId));
    setSeriesId(null);
  }

  React.useEffect(() => {
    if (createGroups.data && requestedGroupId && !fromGroup) {
      setGroupFieldError(c.cannotCreateInGroup);
    }
  }, [c.cannotCreateInGroup, createGroups.data, fromGroup, requestedGroupId]);
  const draftDirty = isCreateGameDraftDirty(createDraft, {
    ...initialCreateGameDraft(session.now, locale),
    groupId: initialGroupId,
    venueId:
      initialGroupId && selectedGroupId === initialGroupId
        ? (linkedVenueId ?? "")
        : "",
  });
  const storedDraft = draftDirty ? serializeCreateGameDraft(createDraft) : null;

  React.useEffect(() => {
    if (!draftRestored || !typeParam || draftClosed.current) {
      return;
    }
    writeCreateGameDraft(browserSessionStorage(), typeParam, storedDraft);
  }, [draftRestored, storedDraft, typeParam]);

  React.useEffect(() => {
    if (
      !draftRestored ||
      !userLoaded ||
      !createGroups.data ||
      (createGroups.data.length === 0 && !publicGame)
    ) {
      return;
    }
    if (stepParam != null && stepParam !== displayedStep) {
      router.replace(
        createGameFlowHref({
          groupId: requestedGroupId,
          type: flowType,
          step: displayedStep === 1 ? null : displayedStep,
        }),
      );
    }
  }, [
    createGroups.data,
    displayedStep,
    draftRestored,
    publicGame,
    requestedGroupId,
    router,
    stepParam,
    flowType,
    userLoaded,
  ]);

  const utils = api.useUtils();
  const createGame = api.games.create.useMutation({
    onSuccess: async (game) => {
      leaveCreateFlow();
      toast.success(c.gameCreatedToast);
      await utils.users.home.invalidate();
      await utils.games.listPublicPickup.invalidate();
      await utils.games.listMyGames.invalidate();
      if (selectedGroupId) {
        await utils.groups.byId.invalidate({ id: selectedGroupId });
      }
      if (pickedSeries) {
        await utils.series.invalidate();
      }
      router.push(`/dashboard/games/${game.id}`);
    },
    onError: (error) => {
      onCreateError(error);
    },
  });
  const createTournament = api.games.createTournament.useMutation({
    onSuccess: async (game) => {
      leaveCreateFlow();
      toast.success(c.tournamentCreatedToast);
      await utils.users.home.invalidate();
      await utils.games.listPublicPickup.invalidate();
      await utils.games.listMyGames.invalidate();
      if (selectedGroupId) {
        await utils.groups.byId.invalidate({ id: selectedGroupId });
      }
      if (pickedSeries) {
        await utils.series.invalidate();
      }
      router.push(`/dashboard/games/${game.id}`);
    },
    onError: (error) => {
      onCreateError(error);
    },
  });

  const pendingError = createGame.error ?? createTournament.error;
  React.useEffect(() => {
    const pending = pendingFocus.current;
    if (pending?.step !== displayedStep) {
      return;
    }
    // A field inside a closed row only exists once the error has opened it.
    if (pending.error && pending.error !== pendingError) {
      return;
    }
    pendingFocus.current = null;
    if (pending.error) {
      focusFormFailure(
        pending.error,
        CREATE_FLOW_FIELD_IDS,
        summaryRef.current,
      );
      return;
    }
    if (pending.elementId) {
      focusElement(pending.elementId);
    }
  }, [displayedStep, focusRequest, pendingError]);

  function leaveCreateFlow() {
    draftClosed.current = true;
    clearCreateGameDrafts(browserSessionStorage());
  }

  function onCancel(event: React.MouseEvent<HTMLAnchorElement>) {
    if (draftDirty) {
      event.preventDefault();
      setDiscardOpen(true);
      return;
    }
    leaveCreateFlow();
  }

  function clearField(field: string) {
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (createGame.error) {
      createGame.reset();
    }
    if (createTournament.error) {
      createTournament.reset();
    }
  }

  function onCreateError(error: FormFailure) {
    toastGlobalFormError(error);
    if (pickedSeries) {
      void seriesAttach.refetch();
    }
    const firstField = Object.keys(splitTrpcFormError(error).fieldErrors)[0];
    if (!firstField) {
      summaryRef.current?.focus();
      return;
    }
    const target = createFlowStepForField(firstField, flowType);
    pendingFocus.current = { step: target, error };
    if (target !== displayedStep) {
      router.push(
        createGameFlowHref({
          groupId: requestedGroupId,
          type: flowType ?? "friendly_game",
          step: target,
        }),
      );
    }
  }

  function hrefForStep(step: CreateFlowStep) {
    return createGameFlowHref({
      groupId: requestedGroupId,
      type: flowType ?? "friendly_game",
      step,
    });
  }

  function resetBranch(type: CreateGameTypeId) {
    applyDraft(resetCreateBranch(createDraft, type, locale));
    setErrors((current) =>
      type === "friendly_game"
        ? {
            ...current,
            teamCount: undefined,
            courtIds: undefined,
            poolCount: undefined,
            qualifiersPerPool: undefined,
            matchMinutes: undefined,
            name: undefined,
          }
        : { ...current, courtId: undefined },
    );
  }

  function onSelectType(type: CreateGameTypeId) {
    clearField("type");
    if (type !== typeParam) {
      resetBranch(type);
    }
    router.push(
      createGameFlowHref({
        groupId: requestedGroupId,
        type,
        step: 2,
      }),
    );
  }

  function onDayChange(next: string) {
    const changed = changeCreateDay(createDraft, next, locale);
    setDay(changed.day);
    setName(changed.name);
    clearField("windowStart");
    clearField("windowEnd");
  }

  function changeTournamentSize(shape: CreateTournamentShape, size: number) {
    const next = applyTeamCountChange(
      { poolCount, qualifiersPerPool },
      createTeamCountOfSize(shape, size),
    );
    const courtCount = socialCourtCount({
      tournamentShape: shape,
      teamCount: next.teamCount,
      venueCourtCount,
    });
    setTournamentShape(shape);
    setTeamCount(next.teamCount);
    setPoolCount(next.poolCount);
    setQualifiersPerPool(next.qualifiersPerPool);
    setCourtIds(
      (current) => keepNamedCourts({ courtIds: current }, courtCount).courtIds,
    );
    setErrors((current) => ({
      ...current,
      tournamentShape: undefined,
      teamCount: undefined,
      poolCount: undefined,
      qualifiersPerPool: undefined,
      courtIds: undefined,
    }));
  }

  function reportStepIssue(issue: CreateSubmitIssue | null) {
    if (!issue) {
      return false;
    }
    setErrors((current) => ({ ...current, [issue.field]: issue.message }));
    pendingFocus.current = { step: issue.step, elementId: issue.elementId };
    setFocusRequest((count) => count + 1);
    return true;
  }

  function continueTournamentStepTwo() {
    const issue = validateTournamentStepTwo(
      { groupId: selectedGroupId, venueId, day, startTime, finishTime },
      session.now,
      locale,
    );
    return !reportStepIssue(
      issue?.field === "groupId" && groupFieldError
        ? { ...issue, message: groupFieldError }
        : issue,
    );
  }

  function continueTournamentStepThree() {
    return !reportStepIssue(
      validateTournamentStepThree(
        {
          matchMinutes: matchMinutesInput,
          tournamentShape,
          teamCount,
          poolCount,
        },
        locale,
      ),
    );
  }

  function onContinue() {
    if (displayedStep === 2) {
      if (picker.isLoading) {
        return;
      }
      if (emptyCatalog) {
        focusElement("game-venue");
        return;
      }
      if (flowType === "friendly_tournament") {
        if (continueTournamentStepTwo()) {
          router.push(hrefForStep(3));
        }
        return;
      }
      const where = validateFriendlyGameWhere(
        selectedGroupId,
        venueId,
        locale,
        publicGame,
      );
      if (!where.ok) {
        const message =
          where.field === "groupId" && groupFieldError
            ? groupFieldError
            : where.message;
        setErrors((current) => ({ ...current, [where.field]: message }));
        focusElement(where.elementId);
        return;
      }
      router.push(hrefForStep(3));
      return;
    }
    if (displayedStep === 3) {
      if (flowType === "friendly_tournament") {
        if (!continueTournamentStepThree()) {
          return;
        }
        router.push(hrefForStep(4));
        return;
      }
      const when = validateFriendlyGameWhen(
        day,
        startTime,
        finishTime,
        locale,
        session.now,
      );
      if (!when.ok) {
        setErrors((current) => ({ ...current, [when.field]: when.message }));
        focusElement(when.elementId);
        return;
      }
      router.push(hrefForStep(4));
    }
  }

  function reportSubmitIssue(issue: CreateSubmitIssue) {
    reportStepIssue(issue);
    if (issue.step !== displayedStep) {
      router.push(hrefForStep(issue.step));
    }
  }

  function onCreateTournament() {
    if (createTournament.isPending) {
      return;
    }
    const result = validateFriendlyTournamentSubmit(
      {
        groupId: selectedGroupId,
        venueId,
        courtIds,
        day,
        startTime,
        finishTime,
        pricePerPlayer,
        levelMin,
        levelMax,
        teamCount,
        tournamentShape,
        poolCount,
        qualifiersPerPool,
        matchMinutes: matchMinutesInput,
        name,
        isPublic: groupShown,
        newPlayersAsk,
        allowSoloRegister,
        organizerMakesTeams,
        rated,
        trackPayments,
        genderTag,
        requiresApproval,
        isHidden,
      },
      session.now,
      groupVerified,
      locale,
    );
    if (!result.ok) {
      reportSubmitIssue(result);
      return;
    }
    createTournament.mutate({ ...result.input, ...seriesInput });
  }

  function onCreate() {
    if (flowType === "friendly_tournament") {
      onCreateTournament();
      return;
    }
    if (createGame.isPending) {
      return;
    }
    if (football) {
      const footballResult = validateFootballGameSubmit(
        {
          groupId: selectedGroupId,
          venueId,
          courtId,
          day,
          startTime,
          finishTime,
          pricePerPlayer,
          sideSize,
          playersAllowed,
          customName,
          rated,
          trackPayments,
          keepersPlayFree,
          genderTag,
          requiresApproval,
          isHidden,
          levelMin,
          levelMax,
          isPublic: publicGame || groupShown,
          newPlayersAsk,
        },
        session.now,
        locale,
        {
          levelRange: createLevelRangeShown({
            sport: "football",
            hasGroup: Boolean(selectedGroupId),
            groupVerified,
            rated,
            isPublic: publicGame,
          }),
          groupVerified,
        },
      );
      if (!footballResult.ok) {
        reportSubmitIssue(footballResult);
        return;
      }
      createGame.mutate({ ...footballResult.input, mvpMode, ...seriesInput });
      return;
    }
    const result = validateFriendlyGameSubmit(
      {
        groupId: selectedGroupId,
        venueId,
        courtId,
        day,
        startTime,
        finishTime,
        pricePerPlayer,
        levelMin,
        levelMax,
        customName,
        rated,
        trackPayments,
        genderTag,
        requiresApproval,
        isHidden,
        isPublic: publicGame || groupShown,
        newPlayersAsk,
      },
      session.now,
      locale,
      { groupVerified },
    );
    if (!result.ok) {
      reportSubmitIssue(result);
      return;
    }
    createGame.mutate({ ...result.input, mvpMode, ...seriesInput });
  }

  const cancelHref = selectedGroupId
    ? `/dashboard/groups/${selectedGroupId}`
    : requestedGroupId
      ? `/dashboard/groups/${requestedGroupId}`
      : "/dashboard/games";
  const tournamentBranch = flowType === "friendly_tournament";
  const formError = tournamentBranch
    ? createTournament.error
    : createGame.error;
  const sportNoun = m.requests.sportNoun[sport];
  const lockedLiveVenue =
    picker.data?.locked === true && !picker.data.venues[0]?.archivedAt;
  const venueCopy = !venuesWanted
    ? c.pickGroupFirst
    : picker.data && publicGame
      ? publicGameVenueNote(picker.data.venues, sportNoun, locale)
      : picker.data && lockedLiveVenue
        ? m.publicGames.venue.belongsToVenue
        : picker.data
          ? createVenueCopy(picker.data, locale, {
              manyCourts: tournamentBranch,
              sport,
            })
          : m.createGame.venue.pick(
              tournamentBranch
                ? m.createGame.venue.courtsOptional
                : football
                  ? m.createGame.venue.pitchOptional
                  : m.createGame.venue.courtOptional,
            );
  const kickoff = friendlyGameKickoff(day, startTime, finishTime, locale);
  const heading = createAudienceHeading(
    {
      audience,
      fromGroup:
        fromGroup && selectedGroup
          ? {
              name: selectedGroup.name ?? m.group.untitled,
              venueName: selectedGroup.venueName,
            }
          : null,
    },
    locale,
  );
  const previewLines = [
    [heading.title, startTime ? formatDayLabel(day, locale) : null]
      .filter(Boolean)
      .join(m.createGame.edit.listSeparator),
    ...friendlyGamePreviewLines({
      day: "",
      groupName: selectedGroup?.name ?? selectedGroup?.venueName ?? null,
      venueName: selectedVenue?.name ?? null,
      courtName:
        courtId !== "none"
          ? (selectedVenue?.courts.find((court) => court.id === courtId)
              ?.name ?? null)
          : null,
      locale,
    }),
  ];
  const venueEmptyMessage = publicGame
    ? m.publicGames.venue.noneForSport(sportNoun)
    : undefined;
  const showInPublic = groupVerified
    ? {
        newPlayersAsk,
        onShown: (shown: boolean) => {
          applyDraft(showGroupGameInPublic(createDraft, shown));
        },
        onNewPlayersAsk: setNewPlayersAsk,
      }
    : undefined;
  const groupError =
    errors.groupId ??
    groupFieldError ??
    fieldErrorMessage(formError, "groupId");
  const venueError = errors.venueId ?? fieldErrorMessage(formError, "venueId");
  const courtError =
    errors.courtId ??
    errors.courtIds ??
    fieldErrorMessage(formError, "courtId") ??
    fieldErrorMessage(formError, "courtIds");
  const laterSteps = createFlowLaterSteps(flowType, locale, sport);
  const nextTitle = laterSteps.find(
    (item) => item.step === displayedStep + 1,
  )?.title;
  const submitting = createGame.isPending || createTournament.isPending;
  const primaryLabel =
    displayedStep === 4
      ? submitting
        ? m.webDashboard.creating
        : tournamentBranch
          ? c.createTournament
          : c.createGameAction
      : m.common.continue;
  const socialWindow = seriesWhen.ok
    ? { windowStart: seriesWhen.windowStart, windowEnd: seriesWhen.windowEnd }
    : null;
  const showLevelRange =
    preferLevelRange ||
    levelMin !== LEVEL_BAND_SELECT_NONE ||
    levelMax !== LEVEL_BAND_SELECT_NONE;
  const reviewGroupName = selectedGroup
    ? (selectedGroup.name ?? m.group.untitled)
    : publicGame
      ? m.rating.publicGame.label
      : m.invite.kind.group;
  const seriesChoice =
    seriesAttach.options.length > 0
      ? {
          options: seriesAttach.options,
          value: pickedSeries?.id ?? null,
          onChange: setSeriesId,
          groupName: reviewGroupName,
        }
      : null;
  const seriesReview = pickedSeries
    ? m.series.attach.review(pickedSeries.name, pickedSeries.edition)
    : null;

  if (
    createGroups.isLoading ||
    !draftRestored ||
    !userLoaded ||
    startedOutsideGroup
  ) {
    return (
      <DashboardShell
        title={m.webDashboard.games.createAction}
        hidePageHeader
        hideMobileTopBar
        hideNav
      >
        <CreateFlowSkeleton />
      </DashboardShell>
    );
  }

  if (createGroups.error) {
    return (
      <DashboardShell title={m.webDashboard.games.createAction}>
        <ErrorState
          title={m.webDashboard.groups.errorTitle}
          error={createGroups.error}
          onRetry={() => {
            void createGroups.refetch();
          }}
        />
      </DashboardShell>
    );
  }

  if (createGroups.data?.length === 0 && !publicGame) {
    return (
      <DashboardShell title={m.webDashboard.games.createAction}>
        <EmptyState
          icon={Users}
          title={c.noGroups.title}
          description={c.noGroups.description}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/dashboard/groups/new">{c.noGroups.action}</Link>
              </Button>
              {operator ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    applyDraft(choosePublicGame(createDraft));
                    router.push(
                      createGameFlowHref({ type: "friendly_game", step: 2 }),
                    );
                  }}
                >
                  {m.rating.publicGame.createAction}
                </Button>
              ) : null}
            </div>
          }
        />
      </DashboardShell>
    );
  }

  const preview =
    tournamentBranch && displayedStep > 2 ? (
      <SocialCreateHeader
        tournamentShape={tournamentShape}
        teamCount={teamCount}
        venueCourtCount={venueCourtCount}
        day={day}
        socialWindow={socialWindow}
        venueName={selectedVenue?.name ?? null}
      />
    ) : kickoff && displayedStep > 2 && !tournamentBranch ? (
      <>
        <h1 className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-expanded text-[44px] tabular-nums leading-none">
            {kickoff.time}
          </span>
          <span className="text-dim text-[18px] leading-none">
            {kickoff.trailer}
          </span>
        </h1>
        {previewLines.length > 0 ? (
          <div className="text-dim text-meta mt-2">
            {previewLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        ) : null}
      </>
    ) : (
      <>
        <PageTitle variant="hero">
          {displayedStep === 1 ? (
            <>
              {c.hero.titleLead}
              <br />
              {c.hero.titleTrail}
            </>
          ) : tournamentBranch ? (
            m.createGame.typeCards.friendlyTournament.title
          ) : (
            heading.title
          )}
        </PageTitle>
        <div className="text-dim text-meta mt-2.5 leading-normal">
          {displayedStep === 1 ? (
            <p>{m.socialCreate.type.hint}</p>
          ) : tournamentBranch ? (
            <p>{m.socialCreate.where.subtitle}</p>
          ) : (
            <p>{heading.subtitle}</p>
          )}
        </div>
      </>
    );

  return (
    <DashboardShell
      title={m.webDashboard.games.createAction}
      hidePageHeader
      hideMobileTopBar
      hideNav
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (displayedStep === 4) {
            onCreate();
            return;
          }
          onContinue();
        }}
      >
        <CreateFlowShell
          step={displayedStep}
          firstStep={firstStep}
          cancelHref={cancelHref}
          onCancel={onCancel}
          onBack={() => {
            if (displayedStep > firstStep) {
              router.push(hrefForStep((displayedStep - 1) as CreateFlowStep));
            }
          }}
          preview={preview}
          footer={
            displayedStep === 1 ? null : (
              <div className="flex items-center gap-2.5">
                {displayedStep < 4 ? (
                  <div className="min-w-0 flex-1">
                    <p className="text-muted-foreground text-meta">
                      {m.common.next}
                    </p>
                    <p className="text-body font-semibold">{nextTitle}</p>
                  </div>
                ) : null}
                <Button
                  type="submit"
                  size="lg"
                  className={
                    displayedStep === 2 || displayedStep === 3
                      ? "shrink-0"
                      : "flex-1"
                  }
                  disabled={submitting || (displayedStep === 2 && emptyCatalog)}
                >
                  {primaryLabel}
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href={cancelHref} onClick={onCancel}>
                    {m.common.cancel}
                  </Link>
                </Button>
              </div>
            )
          }
        >
          <FormErrorSummary
            ref={summaryRef}
            message={
              globalFormErrorMessage(formError) ??
              (displayedStep === 2 && emptyCatalog
                ? (venueEmptyMessage ?? c.noLiveVenues)
                : null) ??
              (picker.error ? picker.error.message : null)
            }
          />
          {displayedStep === 1 ? (
            <TypeStep selectedType={typeParam} onSelect={onSelectType} />
          ) : tournamentBranch ? (
            <FriendlyTournamentSteps
              step={displayedStep}
              now={session.now}
              groups={createGroups.data ?? []}
              selectedGroupId={selectedGroupId}
              groupError={groupError}
              onGroupId={(groupId) => {
                applyDraft(changeCreateGroup(createDraft, groupId));
                setSeriesId(null);
                setGroupFieldError(undefined);
                clearField("groupId");
              }}
              audience={audience}
              fromGroup={fromGroup}
              showInPublic={showInPublic}
              venueCopy={venueCopy}
              venues={picker.data?.venues ?? []}
              venuesLocked={picker.data?.locked === true}
              venuesPending={venuesWanted && picker.isLoading}
              venueId={venueId}
              venueError={venueError}
              onVenueId={(nextVenueId) => {
                applyDraft(changeCreateVenue(createDraft, nextVenueId));
                clearField("venueId");
              }}
              emptyCatalog={emptyCatalog}
              courtIds={courtIds}
              courtError={courtError}
              onToggleCourt={(courtIdToToggle) => {
                setCourtIds((current) =>
                  toggleNamedCourt(
                    current,
                    courtIdToToggle,
                    socialCourtCount({
                      tournamentShape,
                      teamCount,
                      venueCourtCount,
                    }),
                  ),
                );
                clearField("courtIds");
              }}
              teamCount={teamCount}
              teamCountError={
                errors.teamCount ?? fieldErrorMessage(formError, "teamCount")
              }
              onSize={(size) => {
                changeTournamentSize(tournamentShape, size);
              }}
              tournamentShape={tournamentShape}
              onTournamentShape={(next) => {
                changeTournamentSize(next, createSizeValue(next, teamCount));
              }}
              poolCount={poolCount}
              poolCountError={
                errors.poolCount ?? fieldErrorMessage(formError, "poolCount")
              }
              onPoolCount={(next) => {
                setPoolCount(next);
                setQualifiersPerPool((current) =>
                  reclampQualifiersPerPool(teamCount, next, current),
                );
                clearField("qualifiersPerPool");
                clearField("poolCount");
              }}
              qualifiersPerPool={qualifiersPerPool}
              qualifiersPerPoolError={
                errors.qualifiersPerPool ??
                fieldErrorMessage(formError, "qualifiersPerPool")
              }
              onQualifiersPerPool={(next) => {
                setQualifiersPerPool(next);
                clearField("qualifiersPerPool");
              }}
              day={day}
              dayError={
                errors.windowStart === m.createGame.validation.pickDay
                  ? errors.windowStart
                  : undefined
              }
              onDay={onDayChange}
              startTime={startTime}
              startError={
                errors.windowStart &&
                errors.windowStart !== m.createGame.validation.pickDay
                  ? errors.windowStart
                  : fieldErrorMessage(formError, "windowStart")
              }
              onStartTime={(next) => {
                setStartTime(next);
                clearField("windowStart");
              }}
              finishTime={finishTime}
              finishError={
                errors.windowEnd ?? fieldErrorMessage(formError, "windowEnd")
              }
              onFinishTime={(next) => {
                setFinishTime(next);
                clearField("windowEnd");
              }}
              socialWindow={socialWindow}
              matchMinutes={matchMinutesInput}
              matchMinutesError={
                errors.matchMinutes ??
                fieldErrorMessage(formError, "matchMinutes")
              }
              onMatchMinutes={(next) => {
                setMatchMinutesInput(next);
                if (parseCreateMatchMinutes(next, locale).ok) {
                  clearField("matchMinutes");
                }
              }}
              name={name}
              nameError={errors.name ?? fieldErrorMessage(formError, "name")}
              onName={(next) => {
                setNameTouched(true);
                setName(next);
                clearField("name");
              }}
              showLevelRange={showLevelRange}
              onEntryMode={(mode) => {
                if (mode === "anyone") {
                  setPreferLevelRange(false);
                  const open = openLevelRange();
                  setLevelMin(open.min);
                  setLevelMax(open.max);
                  clearField("levelMinTenths");
                  clearField("levelMaxTenths");
                  return;
                }
                setPreferLevelRange(true);
              }}
              levelMin={levelMin}
              levelMax={levelMax}
              levelMinError={
                errors.levelMinTenths ??
                fieldErrorMessage(formError, "levelMinTenths")
              }
              levelMaxError={
                errors.levelMaxTenths ??
                fieldErrorMessage(formError, "levelMaxTenths")
              }
              onLevelRange={(range) => {
                setPreferLevelRange(true);
                setLevelMin(range.min);
                setLevelMax(range.max);
                clearField("levelMinTenths");
                clearField("levelMaxTenths");
              }}
              price={pricePerPlayer}
              priceError={
                errors.pricePerPlayerFils ??
                fieldErrorMessage(formError, "pricePerPlayerFils")
              }
              onPrice={(next) => {
                setPricePerPlayer(next);
                clearField("pricePerPlayerFils");
              }}
              trackPayments={trackPayments}
              onTrackPayments={setTrackPayments}
              genderTag={genderTag}
              onGenderTag={setGenderTag}
              requiresApproval={requiresApproval}
              onRequiresApproval={setRequiresApproval}
              isHidden={isHidden}
              onIsHidden={setIsHidden}
              allowSoloRegister={allowSoloRegister}
              onAllowSoloRegister={setAllowSoloRegister}
              organizerMakesTeams={organizerMakesTeams}
              onOrganizerMakesTeams={setOrganizerMakesTeams}
              groupName={reviewGroupName}
              groupVerified={groupVerified}
              rated={rated}
              onRated={setRated}
              series={seriesChoice}
              seriesReview={seriesReview}
            />
          ) : (
            <FriendlyGameSteps
              sport={sport}
              sideSize={sideSize}
              sideSizeError={
                errors.sideSize ??
                fieldErrorMessage(createGame.error, "sideSize")
              }
              onSideSize={(next) => {
                const changed = changeFootballSideSize(
                  { sideSize, playersAllowed },
                  next,
                );
                setSideSize(changed.sideSize);
                setPlayersAllowed(changed.playersAllowed);
                clearField("sideSize");
                clearField("playersAllowed");
              }}
              playersAllowed={playersAllowed}
              playersAllowedError={
                errors.playersAllowed ??
                fieldErrorMessage(createGame.error, "playersAllowed")
              }
              onPlayersAllowed={(next) => {
                setPlayersAllowed(
                  changeFootballPlayersAllowed(
                    { sideSize, playersAllowed },
                    next,
                  ).playersAllowed,
                );
                clearField("playersAllowed");
              }}
              step={displayedStep}
              now={session.now}
              groups={createGroups.data ?? []}
              selectedGroupId={selectedGroupId}
              groupError={groupError}
              onGroupId={(groupId) => {
                applyDraft(changeCreateGroup(createDraft, groupId));
                setSeriesId(null);
                setGroupFieldError(undefined);
                clearField("groupId");
              }}
              audience={audience}
              audienceChoice={
                publicGameOffered(flowType, { operator, fromGroup })
                  ? {
                      onGroup: () => {
                        if (!publicGame) {
                          return;
                        }
                        applyDraft(changeCreateGroup(createDraft, ""));
                        clearField("venueId");
                      },
                      onPublic: () => {
                        if (publicGame) {
                          return;
                        }
                        applyDraft(choosePublicGame(createDraft));
                        setSeriesId(null);
                        setGroupFieldError(undefined);
                        clearField("groupId");
                        clearField("venueId");
                        if (typeParam !== "friendly_game") {
                          router.push(
                            createGameFlowHref({
                              type: "friendly_game",
                              step: 2,
                            }),
                          );
                        }
                      },
                    }
                  : undefined
              }
              onPublicSport={(next) => {
                applyDraft(choosePublicGameSport(createDraft, next));
                clearField("venueId");
              }}
              fromGroup={fromGroup}
              showInPublic={showInPublic}
              partnerVenue={
                publicGame ? (selectedVenue?.isPartner ?? null) : null
              }
              venueEmptyMessage={venueEmptyMessage}
              venueCopy={venueCopy}
              venues={picker.data?.venues ?? []}
              venuesLocked={picker.data?.locked === true}
              venuesPending={venuesWanted && picker.isLoading}
              venueId={venueId}
              venueError={venueError}
              onVenueId={(nextVenueId) => {
                applyDraft(changeCreateVenue(createDraft, nextVenueId));
                clearField("venueId");
              }}
              emptyCatalog={emptyCatalog}
              courtId={courtId}
              courtError={courtError}
              onCourtId={(nextCourtId) => {
                setCourtId(nextCourtId);
                clearField("courtId");
              }}
              day={day}
              dayError={
                errors.windowStart === m.createGame.validation.pickDay
                  ? errors.windowStart
                  : undefined
              }
              onDay={onDayChange}
              startTime={startTime}
              startError={
                errors.windowStart &&
                errors.windowStart !== m.createGame.validation.pickDay
                  ? errors.windowStart
                  : fieldErrorMessage(createGame.error, "windowStart")
              }
              onStartTime={(next) => {
                setStartTime(next);
                clearField("windowStart");
              }}
              finishTime={finishTime}
              finishError={
                errors.windowEnd ??
                fieldErrorMessage(createGame.error, "windowEnd")
              }
              onFinishTime={(next) => {
                setFinishTime(next);
                clearField("windowEnd");
              }}
              levelMin={levelMin}
              levelMax={levelMax}
              levelMinError={
                errors.levelMinTenths ??
                fieldErrorMessage(createGame.error, "levelMinTenths")
              }
              levelMaxError={
                errors.levelMaxTenths ??
                fieldErrorMessage(createGame.error, "levelMaxTenths")
              }
              onLevelRange={(range) => {
                setLevelMin(range.min);
                setLevelMax(range.max);
                clearField("levelMinTenths");
                clearField("levelMaxTenths");
              }}
              price={pricePerPlayer}
              priceError={
                errors.pricePerPlayerFils ??
                fieldErrorMessage(createGame.error, "pricePerPlayerFils")
              }
              onPrice={(next) => {
                setPricePerPlayer(next);
                clearField("pricePerPlayerFils");
              }}
              trackPayments={trackPayments}
              onTrackPayments={setTrackPayments}
              keepersPlayFree={keepersPlayFree}
              onKeepersPlayFree={setKeepersPlayFree}
              customName={customName}
              customNameError={
                errors.customName ??
                fieldErrorMessage(createGame.error, "customName")
              }
              onCustomName={(next) => {
                setCustomName(next);
                clearField("customName");
              }}
              reviewGroup={reviewGroupName}
              groupVerified={groupVerified}
              rated={rated}
              onRated={setRated}
              mvpMode={mvpMode}
              onMvpMode={setMvpMode}
              series={seriesChoice}
              seriesReview={seriesReview}
              genderTag={genderTag}
              onGenderTag={setGenderTag}
              requiresApproval={requiresApproval}
              onRequiresApproval={setRequiresApproval}
              isHidden={isHidden}
              onIsHidden={setIsHidden}
              reviewWhen={
                socialWindow
                  ? socialWhenValue({ day, ...socialWindow }, m, locale)
                  : null
              }
              reviewVenue={
                selectedVenue
                  ? publicGame && selectedVenue.isPartner
                    ? m.publicGames.review.venueVerified(selectedVenue.name)
                    : courtId === "none"
                      ? selectedVenue.name
                      : `${selectedVenue.name}, ${
                          selectedVenue.courts.find(
                            (court) => court.id === courtId,
                          )?.name ?? m.webDashboard.venue.courtFallback
                        }`
                  : m.webDashboard.venue.title
              }
            />
          )}
        </CreateFlowShell>
      </form>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={c.discard.title}
        description={c.discard.description}
        confirmLabel={c.discard.confirm}
        onConfirm={() => {
          leaveCreateFlow();
          router.push(cancelHref);
        }}
      />
    </DashboardShell>
  );
}

export default function NewGamePage() {
  const m = useMessages();
  return (
    <React.Suspense
      fallback={
        <DashboardShell
          title={m.webDashboard.games.createAction}
          hidePageHeader
          hideMobileTopBar
          hideNav
        >
          <CreateFlowSkeleton />
        </DashboardShell>
      }
    >
      <NewGameForm />
    </React.Suspense>
  );
}
