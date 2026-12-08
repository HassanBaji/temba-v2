import { useUser } from "@clerk/expo";
import {
  createFlowFirstStep,
  isPublicGameDraft,
  parseCreateFlowType,
} from "@repo/domain/create-game-flow";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useReducer, useState } from "react";

import { gamePath } from "../games/games-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { seriesAttachPick } from "../series/series-attach";
import { useSeriesAttachOptions } from "../series/use-series-attach-options";
import { api } from "../trpc/react";
import {
  advance,
  createReducer,
  createWindowStart,
  initialCreateState,
  serverFailure,
  submitRequest,
  type CreateAction,
  type FieldErrors,
} from "./create-model";
import { CreateView } from "./create-view";
import { StepShell } from "./step-shell";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

export function CreateGameScreen({
  groupId,
  type,
}: {
  groupId?: string;
  type?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const utils = api.useUtils();
  const locale = useLocale();
  const m = useMessages();
  const { user } = useUser();
  const operator = user?.publicMetadata.operator === true;
  const [now, setNow] = useState(() => new Date());
  const [state, rawDispatch] = useReducer(createReducer, undefined, () =>
    initialCreateState(
      now,
      locale,
      undefined,
      parseCreateFlowType(type ?? null),
    ),
  );
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [groupFieldError, setGroupFieldError] = useState<string | undefined>();
  const [refreshing, setRefreshing] = useState(false);

  const groups = api.games.listCreateGroups.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const groupVerified =
    groups.data?.find((group) => group.id === state.draft.groupId)?.verified ??
    false;
  const publicGame = isPublicGameDraft(state.draft);
  const venuesWanted = Boolean(state.draft.groupId) || publicGame;
  const picker = api.games.listCreateVenues.useQuery(
    publicGame
      ? { publicGame: true, sport: state.sport }
      : { groupId: state.draft.groupId },
    { ...REFETCH_ON_FOREGROUND, enabled: venuesWanted },
  );
  const seriesAttach = useSeriesAttachOptions({
    groupId: state.draft.groupId,
    windowStart: createWindowStart(state, now),
    enabled: state.type !== null && groupVerified && !publicGame,
  });
  const pickedSeries = seriesAttachPick(seriesAttach.options, state.seriesId);
  const refetchSeries = seriesAttach.refetch;
  const linkedVenueId = picker.data?.locked
    ? picker.data.venues[0]?.id
    : undefined;

  const dispatch = useCallback((action: CreateAction) => {
    setClientErrors({});
    setServerErrors({});
    setFormMessage(null);
    if (action.kind === "setGroup") {
      setGroupFieldError(undefined);
    }
    rawDispatch(action);
  }, []);

  useEffect(() => {
    if (!groups.data || !groupId) {
      return;
    }
    const group = groups.data.find((item) => item.id === groupId);
    if (group) {
      rawDispatch({ kind: "setGroup", groupId, sport: group.sport });
      return;
    }
    setGroupFieldError(m.mobileCreateGame.groupRefused);
  }, [groups.data, groupId, m]);

  useEffect(() => {
    if (seriesAttach.loaded && state.seriesId && !pickedSeries) {
      rawDispatch({ kind: "setSeries", seriesId: null });
    }
  }, [seriesAttach.loaded, state.seriesId, pickedSeries]);

  useEffect(() => {
    if (linkedVenueId) {
      rawDispatch({ kind: "setVenue", venueId: linkedVenueId });
    }
  }, [linkedVenueId, state.draft.groupId]);

  const onCreated = useCallback(
    async (gameId: string, created: string) => {
      toast.show(created);
      await Promise.all([
        utils.users.home.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        utils.games.listMyGames.invalidate(),
        state.draft.groupId
          ? utils.groups.byId.invalidate({ id: state.draft.groupId })
          : Promise.resolve(),
        state.seriesId ? utils.series.invalidate() : Promise.resolve(),
      ]);
      router.replace(gamePath(gameId));
    },
    [router, toast, utils, state.draft.groupId, state.seriesId],
  );

  const onFailed = useCallback(
    (error: { message: string; data?: { zodError?: unknown } | null }) => {
      const failure = serverFailure(error, state.step, state.type);
      setServerErrors(failure.fieldErrors);
      setFormMessage(failure.globalMessage);
      toast.show(failure.globalMessage ?? error.message);
      rawDispatch({ kind: "setStep", step: failure.step });
      if (state.seriesId) {
        void refetchSeries();
      }
    },
    [state.step, state.type, state.seriesId, refetchSeries, toast],
  );

  const createGame = api.games.create.useMutation({
    onSuccess: (game) =>
      onCreated(game.id, m.mobileCreateGame.toast.gameCreated),
    onError: onFailed,
  });
  const createTournament = api.games.createTournament.useMutation({
    onSuccess: (game) =>
      onCreated(game.id, m.mobileCreateGame.toast.tournamentCreated),
    onError: onFailed,
  });
  const pending = createGame.isPending || createTournament.isPending;

  const onContinue = useCallback(() => {
    if (pending) {
      return;
    }
    if (state.step < 4) {
      const result = advance(state, {
        now,
        venuesPending: venuesWanted && picker.isLoading,
        emptyCatalog:
          picker.data !== undefined &&
          !picker.data.locked &&
          picker.data.venues.length === 0,
        groupFieldError,
      });
      if (result.moved) {
        setClientErrors({});
        rawDispatch({ kind: "setStep", step: result.state.step });
      } else {
        setClientErrors(result.errors);
      }
      return;
    }
    const result = submitRequest(
      pickedSeries ? state : { ...state, seriesId: null },
      now,
      groupVerified,
    );
    if (!result.ok) {
      setClientErrors(result.errors);
      if (result.step !== state.step) {
        rawDispatch({ kind: "setStep", step: result.step });
      }
      return;
    }
    setServerErrors({});
    setFormMessage(null);
    if (result.request.kind === "friendly_tournament") {
      createTournament.mutate(result.request.input);
    } else {
      createGame.mutate(result.request.input);
    }
  }, [
    pending,
    state,
    now,
    venuesWanted,
    picker.isLoading,
    picker.data,
    groupFieldError,
    groupVerified,
    pickedSeries,
    createTournament,
    createGame,
  ]);

  const onBack = useCallback(() => {
    if (state.step > createFlowFirstStep(state.sport)) {
      setClientErrors({});
      rawDispatch({
        kind: "setStep",
        step: (state.step - 1) as 1 | 2 | 3,
      });
      return;
    }
    router.back();
  }, [router, state.step, state.sport]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setNow(new Date());
    try {
      await Promise.all([
        groups.refetch(),
        venuesWanted ? picker.refetch() : Promise.resolve(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [groups, picker, venuesWanted]);

  const groupError = clientErrors.groupId ?? groupFieldError;
  const errors: FieldErrors = {
    ...serverErrors,
    ...clientErrors,
    ...(groupError ? { groupId: groupError } : {}),
  };

  return (
    <CreateView
      state={state}
      now={now}
      errors={errors}
      formMessage={formMessage}
      groups={slotOf(groups)}
      picker={venuesWanted ? slotOf(picker) : null}
      series={{ options: seriesAttach.options, picked: pickedSeries }}
      pending={pending}
      operator={operator}
      fromGroupId={groupId}
      dispatch={dispatch}
      onBack={onBack}
      onContinue={onContinue}
      onCancel={() => router.back()}
      onRetry={() => void groups.refetch()}
      refreshing={refreshing}
      onRefresh={onRefresh}
    />
  );
}
