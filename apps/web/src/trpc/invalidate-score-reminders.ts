import { type api } from "~/trpc/react";

type Utils = ReturnType<typeof api.useUtils>;

/** Every read that says a Match still needs a score, or that it was dealt with (ADR-0129). */
export function invalidateScoreReminders(utils: Utils) {
  return Promise.all([
    utils.notifications.scoreReminders.invalidate(),
    utils.notifications.list.invalidate(),
    utils.notifications.unreadCount.invalidate(),
    utils.users.home.invalidate(),
  ]);
}
