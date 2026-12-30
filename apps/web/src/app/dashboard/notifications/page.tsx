"use client";

import {
  Bell,
  Flag,
  Gauge,
  History,
  Inbox,
  PencilLine,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import * as React from "react";

import { EmptyState } from "~/components/common/empty-state";
import { ErrorState } from "~/components/common/error-state";
import { ListPageSkeleton } from "~/components/common/page-skeleton";
import { ListRow, RowList } from "~/components/common/row-list";
import { UserAvatar } from "~/components/common/user-avatar";
import { DashboardShell } from "~/components/dashboard-shell";
import { SectionTitle } from "~/components/home/section-title";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  NotificationAge,
  NotificationIconTile,
  NotificationSportMark,
} from "~/components/notifications/notification-tile";
import { NotificationsReminders } from "~/components/notifications/notifications-reminders";
import { NotificationsRequests } from "~/components/notifications/notifications-requests";
import { RequestList } from "~/components/requests/request-card";
import { Button } from "~/components/ui/button";
import { useInviteInboxCount } from "~/hooks/use-invite-inbox-count";
import { useNow } from "~/hooks/use-now";
import { notificationHref } from "~/lib/notification-href";
import {
  invitesWaitingLabel,
  notificationAge,
  notificationCopy,
  notificationGroupLabel,
  type NotificationTitlePart,
} from "@repo/domain/notification-copy";
import { notificationDaySections } from "@repo/domain/notification-days";
import { notificationSport } from "@repo/domain/sport-context";
import { api, type RouterOutputs } from "~/trpc/react";

const PAGE_SIZE = 20;

type NotificationItem = RouterOutputs["notifications"]["list"]["items"][number];
type NotificationRowData = {
  item: NotificationItem;
  copy: NonNullable<ReturnType<typeof notificationCopy>>;
  href: string;
};

function titlePartWeight(strong: boolean, unread: boolean) {
  if (!strong) {
    return "font-normal";
  }
  return unread ? undefined : "font-medium";
}

function NotificationTitle({
  parts,
  unread,
}: {
  parts: NotificationTitlePart[];
  unread: boolean;
}) {
  return (
    <>
      {parts.map((part, index) => (
        <span key={index} className={titlePartWeight(part.strong, unread)}>
          {part.text}
        </span>
      ))}
    </>
  );
}

const TYPE_ICONS: Record<string, LucideIcon> = {
  game_finished: Flag,
  history_linked: History,
  level_set: Gauge,
  level_dispute_decided: Gauge,
  score_added: PencilLine,
  match_not_played: X,
};

function NotificationLeading({ item }: { item: NotificationItem }) {
  const m = useMessages();
  const sport = notificationSport(item);
  const Icon = TYPE_ICONS[item.type];
  return (
    <span className="relative flex">
      {Icon ? (
        <NotificationIconTile icon={Icon} />
      ) : (
        <UserAvatar
          name={item.actor?.name ?? m.common.someone}
          image={item.actor?.image}
          size="lg"
        />
      )}
      {sport ? <NotificationSportMark sport={sport} /> : null}
    </span>
  );
}

function NotificationRow({
  item,
  copy,
  href,
  now,
  onRead,
}: NotificationRowData & { now: Date; onRead: () => void }) {
  const m = useMessages();
  const locale = useLocale();
  const unread = item.readAt === null;
  const group = notificationGroupLabel(item, locale);
  return (
    <Link
      href={href}
      onClick={unread ? onRead : undefined}
      className="hover:bg-wash focus-visible:ring-ring/50 flex min-h-16 gap-3.5 px-4 py-3.5 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset"
    >
      <span className="shrink-0 self-start">
        <NotificationLeading item={item} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <span className="line-clamp-2 font-semibold">
          <NotificationTitle parts={copy.title} unread={unread} />
        </span>
        {copy.subline ? (
          <span className="text-eyebrow text-muted-foreground line-clamp-3">
            {copy.subline}
          </span>
        ) : null}
        {group ? (
          <span className="text-eyebrow text-muted-foreground truncate">
            {group}
          </span>
        ) : null}
      </span>
      <NotificationAge
        age={notificationAge(item.createdAt, locale, now)}
        dotLabel={unread ? m.webDashboard.notifications.unread : null}
      />
    </Link>
  );
}

function LoadMoreSentinel({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}) {
  const m = useMessages();
  const ref = React.useRef<HTMLDivElement>(null);
  const onLoadMoreRef = React.useRef(onLoadMore);
  onLoadMoreRef.current = onLoadMore;

  React.useEffect(() => {
    const node = ref.current;
    if (!node || !hasNextPage || isFetchingNextPage) {
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        onLoadMoreRef.current();
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage]);

  if (!hasNextPage) {
    return null;
  }

  return (
    <div ref={ref} className="mt-4 flex justify-center">
      <Button
        variant="outline"
        pending={isFetchingNextPage}
        pendingLabel={m.common.loading}
        onClick={onLoadMore}
      >
        {m.common.showMore}
      </Button>
    </div>
  );
}

export default function NotificationsPage() {
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const inviteCount = useInviteInboxCount();
  const notifications = api.notifications.list.useInfiniteQuery(
    { limit: PAGE_SIZE },
    { getNextPageParam: (page) => page.nextCursor ?? undefined },
  );
  const now = useNow();

  async function refreshNotifications() {
    await Promise.all([
      utils.notifications.list.invalidate(),
      utils.notifications.unreadCount.invalidate(),
    ]);
  }

  const markRead = api.notifications.markRead.useMutation({
    onSettled: refreshNotifications,
  });
  const markAllRead = api.notifications.markAllRead.useMutation({
    onSettled: refreshNotifications,
  });

  const rows = React.useMemo(
    () =>
      (notifications.data?.pages ?? []).flatMap((page) =>
        page.items.flatMap((item) => {
          const copy = notificationCopy(item, locale);
          const href = notificationHref(item);
          return copy && href
            ? [{ item, copy, href, createdAt: item.createdAt }]
            : [];
        }),
      ),
    [notifications.data, locale],
  );
  const newestLoadedAt = notifications.data?.pages[0]?.items[0]?.createdAt;
  const hasUnread = rows.some(({ item }) => item.readAt === null);

  const days = notificationDaySections(rows, locale, now);

  return (
    <DashboardShell
      title={m.common.notifications}
      action={
        hasUnread && newestLoadedAt ? (
          <Button
            variant="ghost"
            size="sm"
            className="text-meta text-muted-foreground -me-3 font-normal"
            pending={markAllRead.isPending}
            pendingLabel={m.webDashboard.notifications.marking}
            onClick={() => markAllRead.mutate({ upTo: newestLoadedAt })}
          >
            {m.webDashboard.notifications.markAllRead}
          </Button>
        ) : null
      }
    >
      <div className="flex flex-col gap-[26px]">
        <NotificationsReminders />
        <NotificationsRequests />
        {inviteCount > 0 ? (
          <RowList variant="card">
            <ListRow
              asChild
              leading={<NotificationIconTile icon={Inbox} />}
              title={invitesWaitingLabel(inviteCount, locale)}
            >
              <Link href="/dashboard/invites" />
            </ListRow>
          </RowList>
        ) : null}

        {notifications.isLoading ? <ListPageSkeleton rows={4} /> : null}

        {notifications.error ? (
          <ErrorState
            title={m.webDashboard.notifications.errorTitle}
            error={notifications.error}
            onRetry={() => void notifications.refetch()}
          />
        ) : null}

        {!notifications.isLoading &&
        !notifications.error &&
        rows.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={m.webDashboard.notifications.empty.title}
            description={m.webDashboard.notifications.empty.description}
          />
        ) : null}

        {days.map((day) => (
          <section key={day.key} className="flex flex-col gap-3">
            <SectionTitle title={day.title} />
            <RequestList>
              {day.items.map((row) => (
                <NotificationRow
                  key={row.item.id}
                  item={row.item}
                  copy={row.copy}
                  href={row.href}
                  now={now}
                  onRead={() => markRead.mutate({ ids: [row.item.id] })}
                />
              ))}
            </RequestList>
          </section>
        ))}

        <LoadMoreSentinel
          hasNextPage={notifications.hasNextPage}
          isFetchingNextPage={notifications.isFetchingNextPage}
          onLoadMore={() => void notifications.fetchNextPage()}
        />
      </div>
    </DashboardShell>
  );
}
