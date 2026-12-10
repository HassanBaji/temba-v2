import type { HubGameRow } from "@repo/domain/hub-game-row";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  aloneJoinPath,
  footballJoinPath,
  footballScorePath,
  gamePath,
  joinsAlone,
  registerRequest,
  seatJoinRequest,
  waitlistJoinRequest,
} from "../games/games-model";
import { useGameJoin } from "../games/use-game-join";
import { useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { Screen } from "../primitives/screen";
import { useLeaveScreen } from "../primitives/screen-header";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { invalidateRatingReads } from "../trpc/invalidate-rating-reads";
import { api } from "../trpc/react";
import { MAIDAN_PLAY_PATH } from "./maidan-model";
import { RushView } from "./rush-view";
import { useRefetchOnFocus } from "./use-refetch-on-focus";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/** Maidan › Play › Rush: the games of the sport the App is in that a player joins on their own. */
export function RushScreen() {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const utils = api.useUtils();
  const leave = useLeaveScreen(MAIDAN_PLAY_PATH);
  const { sport, canSwitch } = useSportContext();
  const [pickerGame, setPickerGame] = useState<HubGameRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const rush = api.maidan.listRush.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const { refetch } = rush;
  useRefetchOnFocus(() => refetch({ cancelRefetch: false }));

  const { join, pendingGameId } = useGameJoin();
  // `useGameJoin` refreshes the Games tab's lists and knows nothing of
  // Maidan's, so a join that has settled reads them again from here.
  const joining = pendingGameId != null;
  const wasJoining = useRef(false);
  useEffect(() => {
    if (wasJoining.current && !joining) {
      void utils.maidan.invalidate();
    }
    wasJoining.current = joining;
  }, [joining, utils]);

  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: () => toast.show(m.mobileTournament.games.scoreConfirmed),
    onError: (error) => toast.show(error.message),
    onSettled: () =>
      Promise.all([
        utils.maidan.invalidate(),
        utils.games.listMyGames.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        invalidateRatingReads(utils),
      ]),
  });
  const confirmingGameId = confirmScore.isPending
    ? (confirmScore.variables?.gameId ?? null)
    : null;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <RushView
        sport={sport}
        canSwitch={canSwitch}
        games={slotOf({
          data: rush.data,
          error: rush.data ? null : rush.error,
          isLoading: rush.isLoading,
        })}
        pendingGameId={pendingGameId ?? confirmingGameId}
        pickerGame={pickerGame}
        onBack={leave}
        onOpenPicker={(game) =>
          game && joinsAlone(game)
            ? router.push(aloneJoinPath(game.id))
            : setPickerGame(game)
        }
        onOpen={(gameId) => router.push(gamePath(gameId))}
        onJoinSeat={(gameId, sideIndex, position) =>
          join(seatJoinRequest(gameId, sideIndex, position))
        }
        onJoinWaitlist={(game) => join(waitlistJoinRequest(game))}
        onRegister={(gameId) => join(registerRequest(gameId))}
        football={{
          onJoin: (gameId) => router.push(footballJoinPath(gameId)),
          onEnterScore: (gameId) => router.push(footballScorePath(gameId)),
          onConfirm: (gameId, matchId) =>
            confirmScore.mutate({ gameId, matchId }),
        }}
        onRetry={() => void refetch()}
      />
    </Screen>
  );
}
