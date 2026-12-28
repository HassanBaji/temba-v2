import { createTRPCRouter } from "#src/trpc";

import { list } from "./list";
import { markAllRead } from "./markAllRead";
import { markRead } from "./markRead";
import { scoreReminders } from "./scoreReminders";
import { unreadCount } from "./unreadCount";
import { waitingRequests } from "./waitingRequests";

export const notificationsRouter = createTRPCRouter({
  list,
  unreadCount,
  markRead,
  markAllRead,
  waitingRequests,
  scoreReminders,
});
