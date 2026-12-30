import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { productDaysBetween } from "./product-timezone";

type NotificationDay = "today" | "yesterday" | "earlier";

function notificationDay(createdAt: Date | string, now: Date): NotificationDay {
  const daysAgo = productDaysBetween(new Date(createdAt), now);
  return daysAgo <= 0 ? "today" : daysAgo === 1 ? "yesterday" : "earlier";
}

/** The Notifications list under Today, Yesterday and Earlier; a day with no rows is left out. */
export function notificationDaySections<T extends { createdAt: Date | string }>(
  items: readonly T[],
  locale: Locale,
  now: Date,
): { key: NotificationDay; title: string; items: T[] }[] {
  const m = messagesFor(locale);
  const titles: Record<NotificationDay, string> = {
    today: m.common.today,
    yesterday: m.common.yesterday,
    earlier: m.notification.earlier,
  };
  return (["today", "yesterday", "earlier"] as const).flatMap((key) => {
    const dayItems = items.filter(
      (item) => notificationDay(item.createdAt, now) === key,
    );
    return dayItems.length > 0
      ? [{ key, title: titles[key], items: dayItems }]
      : [];
  });
}
