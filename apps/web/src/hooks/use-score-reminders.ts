"use client";

import { toast } from "sonner";

import { useMessages } from "~/components/locale-provider";
import { invalidateScoreReminders } from "~/trpc/invalidate-score-reminders";
import { OWN_ERROR_UI } from "~/trpc/query-client";
import { api } from "~/trpc/react";

const REMINDER_POLL_MS = 60_000;

/** The Matches the viewer played that still need a score. */
export function useScoreReminders() {
  return api.notifications.scoreReminders.useQuery(undefined, {
    staleTime: 0,
    refetchInterval: REMINDER_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/** Marks a Match as not played. Its reminder goes at once and comes back if that fails. */
export function useMarkNotPlayed() {
  const m = useMessages();
  const utils = api.useUtils();
  return api.games.markMatchNotPlayed.useMutation({
    meta: OWN_ERROR_UI,
    onMutate: async ({ matchId }) => {
      await utils.notifications.scoreReminders.cancel();
      const before = utils.notifications.scoreReminders.getData();
      utils.notifications.scoreReminders.setData(undefined, (reminders) =>
        reminders?.filter((reminder) => reminder.matchId !== matchId),
      );
      return { before };
    },
    onError: (_error, _input, context) => {
      utils.notifications.scoreReminders.setData(undefined, context?.before);
      toast.error(m.reminders.markFailed);
    },
    onSettled: (_data, _error, { gameId }) =>
      Promise.all([
        invalidateScoreReminders(utils),
        utils.games.byId.invalidate({ id: gameId }),
        utils.games.listMyGames.invalidate(),
      ]),
  });
}
