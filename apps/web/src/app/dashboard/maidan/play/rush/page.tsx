"use client";

import { toast } from "sonner";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ModePage } from "~/components/maidan/mode-page";
import {
  RushEmpty,
  RushGameList,
  RushListSkeleton,
  type RushGame,
} from "~/components/maidan/rush-game-list";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { SportPageEyebrow } from "~/components/sport-context/sport-page-eyebrow";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { registerResultToast } from "~/lib/register-result-toast";
import { hubWaitlistJoinCall } from "@repo/domain/game-card";
import { gameJoinResultToast } from "@repo/domain/game-copy";
import { invalidateRatingReads } from "~/trpc/invalidate-rating-reads";
import { api } from "~/trpc/react";

/** Maidan › Play › Rush: the games of the Sport context's sport a player joins on their own. */
export default function RushPage() {
  const m = useMessages();
  const locale = useLocale();
  const { sport, ready } = useSportContext();
  const utils = api.useUtils();
  const rush = api.maidan.listRush.useQuery({ sport }, { enabled: ready });

  async function refreshLists() {
    await Promise.all([
      utils.maidan.invalidate(),
      utils.games.listMyGames.invalidate(),
      utils.games.listMyMatchHistory.invalidate(),
      utils.games.listPublicPickup.invalidate(),
      utils.users.home.invalidate(),
      utils.games.byId.invalidate(),
    ]);
  }

  const registerSeat = api.games.registerSeat.useMutation({
    onSuccess: async (result) => {
      toast.success(gameJoinResultToast(result, locale));
      await refreshLists();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await refreshLists();
    },
  });

  const register = api.games.register.useMutation({
    onSuccess: async (result) => {
      toast.success(registerResultToast(result, locale));
      await refreshLists();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await refreshLists();
    },
  });

  const confirmScore = api.games.confirmMatchResult.useMutation({
    onSuccess: async () => {
      toast.success(m.webDashboard.games.scoreConfirmedToast);
      await Promise.all([refreshLists(), invalidateRatingReads(utils)]);
    },
    onError: toastGlobalFormError,
  });

  const pendingGameId =
    (registerSeat.isPending ? registerSeat.variables?.gameId : null) ??
    (register.isPending ? register.variables?.gameId : null) ??
    (confirmScore.isPending ? confirmScore.variables?.gameId : null) ??
    null;

  function onJoinWaitlist(game: RushGame) {
    if (
      hubWaitlistJoinCall(game.format, game.sport, game.tournamentShape) ===
      "register"
    ) {
      register.mutate({ gameId: game.id });
      return;
    }
    registerSeat.mutate({ gameId: game.id });
  }

  return (
    <DashboardShell hidePageHeader hideMobileTopBar>
      <ModePage
        title={m.maidan.rush.title}
        lead={ready ? m.maidan.rush.lead[sport] : null}
        eyebrow={<SportPageEyebrow />}
      >
        {rush.data ? (
          rush.data.length === 0 ? (
            <RushEmpty sport={sport} />
          ) : (
            <RushGameList
              games={rush.data}
              sport={sport}
              pendingGameId={pendingGameId}
              onJoinSeat={(gameId, sideIndex, position) =>
                registerSeat.mutate({ gameId, sideIndex, position })
              }
              onJoinWaitlist={onJoinWaitlist}
              onRegister={(gameId) => register.mutate({ gameId })}
              onConfirmScore={(gameId, matchId) =>
                confirmScore.mutate({ gameId, matchId })
              }
            />
          )
        ) : rush.error ? (
          <ErrorState
            title={m.maidan.rush.errorTitle}
            error={rush.error}
            onRetry={() => {
              void rush.refetch();
            }}
          />
        ) : (
          <RushListSkeleton />
        )}
      </ModePage>
    </DashboardShell>
  );
}
