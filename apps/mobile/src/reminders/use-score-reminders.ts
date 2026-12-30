import { useMessages } from "../i18n/locale-provider";
import { useToast } from "../primitives/toast";
import { invalidateScoreReminders } from "../trpc/invalidate-score-reminders";
import { api } from "../trpc/react";

/** The Matches the viewer played that still need a score. */
export function useScoreReminders() {
  return api.notifications.scoreReminders.useQuery(undefined, {
    staleTime: 0,
    refetchOnWindowFocus: "always",
  });
}

/** Marks a Match as not played. Its reminder goes at once and comes back if that fails. */
export function useMarkNotPlayed() {
  const m = useMessages();
  const toast = useToast();
  const utils = api.useUtils();
  return api.games.markMatchNotPlayed.useMutation({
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
      toast.show(m.reminders.markFailed);
    },
    onSettled: (_data, _error, { gameId }) =>
      Promise.all([
        invalidateScoreReminders(utils),
        utils.games.byId.invalidate({ id: gameId }),
        utils.games.listMyGames.invalidate(),
      ]),
  });
}
