import { radii, sizes, spacing } from "@repo/design-tokens";
import { invitesWaitingLabel } from "@repo/domain/notification-copy";
import { notificationDaySections } from "@repo/domain/notification-days";
import { useRouter } from "expo-router";
import {
  ChevronRight,
  Flag,
  Gauge,
  History,
  Inbox,
  PencilLine,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, SectionList, View } from "react-native";

import { useNow } from "../games/use-now";
import { Notice } from "../groups/notice";
import { SectionTitle } from "../home/section-title";
import { REMINDERS_PATH, REQUESTS_PATH } from "../home/home-target";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { apiOrigin } from "../lib/api-origin-runtime";
import { mediaUrl } from "../lib/media-url";
import { Avatar } from "../primitives/avatar";
import { hairline } from "../primitives/hairline-width";
import { Screen } from "../primitives/screen";
import { ScreenHeader } from "../primitives/screen-header";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { NotificationsReminders } from "../reminders/notifications-reminders";
import { useScoreReminders } from "../reminders/use-score-reminders";
import { useRequestAnswers } from "../requests/request-answers-provider";
import { NotificationsRequests } from "../requests/notifications-requests";
import { useColors } from "../theme/theme-provider";
import { api } from "../trpc/react";
import {
  notificationRows,
  type NotificationRowView,
} from "./notifications-model";
import {
  NotificationAge,
  NotificationIconTile,
  NotificationSportMark,
} from "./notification-tile";
import { useInviteInboxCount } from "./use-invite-inbox-count";

const PAGE_SIZE = 20;
const SECTION_GAP = 26;
const HEADING_GAP = 10;
const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

const LEADING_ICONS = {
  finished: Flag,
  history: History,
  level: Gauge,
  score: PencilLine,
  notPlayed: X,
} satisfies Record<
  Exclude<NotificationRowView["leading"]["kind"], "actor">,
  LucideIcon
>;

function Leading({ leading }: { leading: NotificationRowView["leading"] }) {
  const m = useMessages();
  if (leading.kind !== "actor") {
    return <NotificationIconTile icon={LEADING_ICONS[leading.kind]} />;
  }
  return (
    <Avatar
      name={leading.name ?? m.common.someone}
      uri={mediaUrl(leading.image, apiOrigin)}
      size="lg"
    />
  );
}

/** One row of a day's card: the card's edges are drawn by its first and last rows. */
function NotificationRow({
  row,
  first,
  last,
  onPress,
}: {
  row: NotificationRowView;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const m = useMessages();
  const colors = useColors();
  const label = [
    row.title.map((part) => part.text).join(""),
    row.subline,
    row.group,
    row.age,
    row.sport ? m.sportContext.notificationSport(m.common[row.sport]) : null,
    row.unread ? m.mobileHome.notifications.unread : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 14,
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderColor: colors.rule,
        borderStartWidth: hairline,
        borderEndWidth: hairline,
        borderTopWidth: hairline,
        borderBottomWidth: last ? hairline : 0,
        borderTopStartRadius: first ? radii.card : 0,
        borderTopEndRadius: first ? radii.card : 0,
        borderBottomStartRadius: last ? radii.card : 0,
        borderBottomEndRadius: last ? radii.card : 0,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ alignSelf: "flex-start" }}>
        <Leading leading={row.leading} />
        {row.sport ? <NotificationSportMark sport={row.sport} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2, justifyContent: "center" }}>
        <Text numberOfLines={3}>
          {row.title.map((part, index) => (
            <Text
              key={index}
              weight={
                part.strong ? (row.unread ? "semibold" : "medium") : "regular"
              }
            >
              {part.text}
            </Text>
          ))}
        </Text>
        {row.subline ? (
          <Text size="eyebrow" tone="muted" numberOfLines={3}>
            {row.subline}
          </Text>
        ) : null}
        {row.group ? (
          <Text size="eyebrow" tone="muted" numberOfLines={1}>
            {row.group}
          </Text>
        ) : null}
      </View>
      <NotificationAge age={row.age} dot={row.unread} />
    </Pressable>
  );
}

function InvitesRow({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) {
  const locale = useLocale();
  const colors = useColors();
  const label = invitesWaitingLabel(count, locale);
  return (
    <Surface padded={false} radius="card">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          paddingHorizontal: 16,
          paddingVertical: 14,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <NotificationIconTile icon={Inbox} />
        <Text weight="medium" style={{ flex: 1 }} numberOfLines={2}>
          {label}
        </Text>
        <ChevronRight
          size={sizes.iconAction}
          color={colors.muted}
          style={mirrorInRtl}
        />
      </Pressable>
    </Surface>
  );
}

function MarkAllRead({
  pending,
  onPress,
}: {
  pending: boolean;
  onPress: () => void;
}) {
  const m = useMessages();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: pending, busy: pending }}
      disabled={pending}
      hitSlop={12}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pending || pressed ? 0.5 : 1 })}
    >
      <Text size="meta" tone="muted" numberOfLines={1}>
        {m.mobileHome.notifications.markAllRead}
      </Text>
    </Pressable>
  );
}

/** The Notifications inbox, as web `/dashboard/notifications`. */
export function NotificationsScreen() {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const colors = useColors();
  const utils = api.useUtils();
  const inviteCount = useInviteInboxCount();
  const now = useNow();
  const { refetch: refetchReminders } = useScoreReminders();
  const { refetch: refetchRequests } = useRequestAnswers();
  const [refreshing, setRefreshing] = useState(false);

  const notifications = api.notifications.list.useInfiniteQuery(
    { limit: PAGE_SIZE },
    {
      ...REFETCH_ON_FOREGROUND,
      getNextPageParam: (page) => page.nextCursor ?? undefined,
    },
  );

  const refreshCounts = useCallback(
    () =>
      Promise.all([
        utils.notifications.list.invalidate(),
        utils.notifications.unreadCount.invalidate(),
      ]),
    [utils],
  );
  const markRead = api.notifications.markRead.useMutation({
    onSettled: refreshCounts,
  });
  const markAllRead = api.notifications.markAllRead.useMutation({
    onSettled: refreshCounts,
  });

  const items = useMemo(
    () => notifications.data?.pages.flatMap((page) => page.items) ?? [],
    [notifications.data],
  );
  const rows = useMemo(
    () => notificationRows(items, locale, now),
    [items, locale, now],
  );
  const sections = notificationDaySections(rows, locale, now).map(
    ({ items: data, ...day }) => ({ ...day, data }),
  );
  const newestLoadedAt = items[0]?.createdAt;
  const hasUnread = rows.some((row) => row.unread);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        notifications.refetch(),
        refreshCounts(),
        refetchRequests(),
        refetchReminders(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [notifications, refreshCounts, refetchRequests, refetchReminders]);

  function open(row: NotificationRowView) {
    if (row.unread) {
      markRead.mutate({ ids: [row.id] });
    }
    router.push(row.path);
  }

  const header = (
    <View style={{ gap: SECTION_GAP }}>
      <ScreenHeader
        nav="back"
        fallback="/"
        title={m.common.notifications}
        titleEnd={
          hasUnread && newestLoadedAt ? (
            <MarkAllRead
              pending={markAllRead.isPending}
              onPress={() => markAllRead.mutate({ upTo: newestLoadedAt })}
            />
          ) : null
        }
      />
      <NotificationsReminders onAll={() => router.push(REMINDERS_PATH)} />
      <NotificationsRequests onMore={() => router.push(REQUESTS_PATH)} />
      {inviteCount > 0 ? (
        <InvitesRow
          count={inviteCount}
          onPress={() => router.push("/profile/invites")}
        />
      ) : null}
      {notifications.isLoading ? (
        <View style={{ gap: 12 }}>
          {[0, 1, 2, 3].map((key) => (
            <Skeleton key={key} height={56} radius={12} />
          ))}
        </View>
      ) : null}
      {notifications.error && !notifications.data ? (
        <Notice
          alert
          title={m.mobileHome.notifications.loadFailed}
          description={notifications.error.message}
          onRetry={() => void notifications.refetch()}
        />
      ) : null}
      {!notifications.isLoading && !notifications.error && rows.length === 0 ? (
        <Notice {...m.mobileHome.notifications.empty} />
      ) : null}
    </View>
  );

  return (
    <Screen scroll={false}>
      <SectionList
        sections={sections}
        keyExtractor={(row) => row.id}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <View style={{ paddingTop: SECTION_GAP, paddingBottom: HEADING_GAP }}>
            <SectionTitle title={section.title} />
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <NotificationRow
            row={item}
            first={index === 0}
            last={index === section.data.length - 1}
            onPress={() => open(item)}
          />
        )}
        ListHeaderComponent={header}
        ListFooterComponent={
          notifications.isFetchingNextPage ? (
            <Skeleton height={56} radius={12} />
          ) : null
        }
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (notifications.hasNextPage && !notifications.isFetchingNextPage) {
            void notifications.fetchNextPage();
          }
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.muted}
          />
        }
        style={{ flex: 1, marginHorizontal: -spacing.surface }}
        contentContainerStyle={{ paddingHorizontal: spacing.surface }}
      />
    </Screen>
  );
}
