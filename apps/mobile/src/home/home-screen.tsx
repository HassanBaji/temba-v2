import { useScoreReminders } from "../reminders/use-score-reminders";
import { useUser } from "@clerk/expo";
import { formatDayMonth } from "@repo/domain/format-game-start";
import { RECENT_FORM_MATCH_COUNT } from "@repo/domain/home-recent-form";
import { homeNoGamesCreateAction } from "@repo/domain/home-no-games";
import { openWeekRows } from "@repo/domain/home-open-week";
import { homeStats } from "@repo/domain/home-stats";
import { inSport } from "@repo/domain/sport-context";
import { useRouter, type Href } from "expo-router";
import { useCallback, useState } from "react";

import { useNow } from "../games/use-now";
import { useLocale } from "../i18n/locale-provider";
import { Screen } from "../primitives/screen";
import { useRequestAnswers } from "../requests/request-answers-provider";
import { checklistFrom } from "../profile-tasks/profile-tasks-model";
import { useSportContext } from "../sport-context/sport-context-provider";
import { SportSheet } from "../sport-context/sport-sheet";
import { api } from "../trpc/react";
import {
  homeChecklist,
  homeLatest,
  homeRating,
  latestTarget,
  levelFromApi,
  recentFormFromHistory,
  standingInSport,
  type HomeModel,
  type Slot,
} from "./home-model";
import { homePath, type HomeNavTarget } from "./home-target";
import { HomeView } from "./home-view";
import { upNextItems } from "./up-next-model";
import { useChecklistSkipped } from "./use-checklist-skipped";
import { useLatestSeen } from "./use-latest-seen";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };
const UP_NEXT_BOOKING_LIMIT = 20;

function slotOf<T, U>(
  query: {
    data: T | undefined;
    error: { message: string } | null;
    isLoading: boolean;
  },
  map: (data: T) => U,
): Slot<U> {
  if (query.error) {
    return { status: "error", message: query.error.message };
  }
  if (query.data === undefined || query.isLoading) {
    return { status: "loading" };
  }
  return { status: "ready", value: map(query.data) };
}

export function HomeScreen() {
  const locale = useLocale();
  const now = useNow();
  const { user } = useUser();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [sportSheetOpen, setSportSheetOpen] = useState(false);
  const { sport, canSwitch } = useSportContext();
  const { skipped, setChecklistSkipped } = useChecklistSkipped();
  const { seen, ready: seenReady, markSeen } = useLatestSeen();
  const { refetch: refetchRequests } = useRequestAnswers();

  const home = api.users.home.useQuery(undefined, REFETCH_ON_FOREGROUND);
  const onboarding = api.users.onboardingState.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const details = api.users.profileDetails.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const bookings = api.bookings.listMine.useQuery(
    { scope: "upcoming", limit: UP_NEXT_BOOKING_LIMIT },
    REFETCH_ON_FOREGROUND,
  );
  const createGroups = api.games.listCreateGroups.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const unread = api.notifications.unreadCount.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );

  const reminders = useScoreReminders();

  const upNextSource = {
    data:
      home.data && bookings.data
        ? { games: home.data.carouselGames, bookings: bookings.data.items }
        : undefined,
    error: home.error ?? bookings.error,
    isLoading: home.isLoading || bookings.isLoading,
  };
  const upNext = slotOf(upNextSource, (data) =>
    inSport(upNextItems(data.games, data.bookings), sport),
  );

  const rating = api.ratings.me.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const groupTiers = api.ratings.myGroupTiers.useQuery(undefined, {
    ...REFETCH_ON_FOREGROUND,
    enabled: sport === "football",
  });
  const history = api.games.listMyMatchHistory.useQuery(
    { limit: RECENT_FORM_MATCH_COUNT, sport },
    REFETCH_ON_FOREGROUND,
  );
  const profile = api.users.myProfile.useQuery(
    { sport },
    REFETCH_ON_FOREGROUND,
  );
  const cabinet = api.marks.cabinet.useQuery(
    { userId: details.data?.id ?? "" },
    { ...REFETCH_ON_FOREGROUND, enabled: !!details.data },
  );
  const seriesWins = api.series.forPlayer.useQuery(
    { userId: details.data?.id ?? "" },
    { ...REFETCH_ON_FOREGROUND, enabled: !!details.data },
  );

  const nothingNext = upNext.status === "ready" && upNext.value.length === 0;
  const myGames = api.games.listMyGames.useQuery(undefined, {
    enabled: nothingNext,
  });

  const latest = seenReady
    ? homeLatest(
        {
          cabinet: cabinet.data,
          seriesWins: seriesWins.data,
          sport,
          seen,
          now,
        },
        locale,
      )
    : null;

  const model: HomeModel = {
    pendingInviteCount: home.data?.pendingInviteCount ?? 0,
    unreadNotificationCount: unread.data?.count ?? 0,
    reminderCount: reminders.data?.length ?? 0,
    checklist: homeChecklist(
      checklistFrom(user, onboarding.data, locale),
      skipped,
    ),
    upNext,
    noGamesAction: homeNoGamesCreateAction({
      createGroupCount: createGroups.data?.length,
      locale,
    }),
    openGames: myGames.data
      ? openWeekRows(inSport(myGames.data, sport), now, locale)
      : [],
    latest,
    dateLine: formatDayMonth(now, locale, { weekday: "long", month: "long" }),
    sport,
    canSwitch,
    rating: homeRating(
      sport,
      slotOf(rating, levelFromApi),
      slotOf(groupTiers, (rows) => rows),
      locale,
    ),
    recentForm: slotOf(history, (rows) => recentFormFromHistory(rows, locale)),
    stats: slotOf(profile, (data) => homeStats(data, locale)),
    standing: slotOf(home, (data) => standingInSport(data.standing, sport)),
  };

  const refetchAll = useCallback(
    () =>
      Promise.all([
        home.refetch(),
        bookings.refetch(),
        rating.refetch(),
        sport === "football" ? groupTiers.refetch() : undefined,
        history.refetch(),
        profile.refetch(),
        cabinet.refetch(),
        seriesWins.refetch(),
        createGroups.refetch(),
        onboarding.refetch(),
        details.refetch(),
        unread.refetch(),
        reminders.refetch(),
        refetchRequests(),
        user?.reload(),
      ]),
    [
      home,
      bookings,
      rating,
      groupTiers,
      sport,
      history,
      profile,
      cabinet,
      seriesWins,
      createGroups,
      onboarding,
      details,
      unread,
      reminders,
      refetchRequests,
      user,
    ],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  }, [refetchAll]);

  const onNavigate = useCallback(
    (target: HomeNavTarget) => router.push(homePath(target) as Href),
    [router],
  );

  const onOpenLatest = useCallback(() => {
    if (!latest || !details.data) {
      return;
    }
    markSeen(latest.key);
    onNavigate(latestTarget(latest, details.data.id));
  }, [latest, details.data, markSeen, onNavigate]);

  return (
    <>
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
        <HomeView
          model={model}
          onNavigate={onNavigate}
          onSwitchSport={() => setSportSheetOpen(true)}
          onOpenLatest={onOpenLatest}
          onRetry={() => void refetchAll()}
          onSkipChecklist={() => setChecklistSkipped(true)}
          onShowChecklist={() => setChecklistSkipped(false)}
        />
      </Screen>
      {canSwitch ? (
        <SportSheet
          visible={sportSheetOpen}
          onClose={() => setSportSheetOpen(false)}
        />
      ) : null}
    </>
  );
}
