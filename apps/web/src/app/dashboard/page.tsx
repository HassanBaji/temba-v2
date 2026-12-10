"use client";

import { useUser } from "@clerk/nextjs";

import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import { GroupTierCard } from "~/components/home/group-tier-card";
import { HomeBlock } from "~/components/home/home-block";
import { HomeHeader } from "~/components/home/home-header";
import { HomeRequests } from "~/components/home/home-requests";
import { ProfileChecklistCard } from "~/components/home/profile-checklist-card";
import {
  homeLatest,
  homeRating,
  levelFromApi,
  slotOf,
  standingInSport,
  type Slot,
} from "~/components/home/home-model";
import { HomeStanding } from "~/components/home/home-standing";
import { LatestRow } from "~/components/home/latest-row";
import { LevelCard } from "~/components/home/level-card";
import { RecentFormCard } from "~/components/home/recent-form-card";
import { TrendCard } from "~/components/home/trend-card";
import { StatsCard } from "~/components/home/stats-card";
import { UpNextCard } from "~/components/home/up-next-card";
import {
  UpNextEmpty,
  UpNextHeading,
  UpNextList,
} from "~/components/home/up-next";
import { upNextItems, upNextWeekLabel } from "~/components/home/up-next-model";
import { useLatestSeen } from "~/components/home/use-latest-seen";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { formatDayMonth } from "@repo/domain/format-game-start";
import {
  deriveRecentForm,
  RECENT_FORM_MATCH_COUNT,
} from "@repo/domain/home-recent-form";
import { homeNoGamesCreateAction } from "@repo/domain/home-no-games";
import { openWeekRows } from "@repo/domain/home-open-week";
import { homeStats } from "@repo/domain/home-stats";
import { profileChecklist } from "@repo/domain/profile-checklist";
import { inSport } from "@repo/domain/sport-context";
import { useNow } from "~/hooks/use-now";
import { gameHomeHref, playerMarksPath } from "~/lib/dashboard-paths";
import { profileChecklistInputFrom } from "~/lib/profile-checklist-input";
import { api } from "~/trpc/react";

const LOADING = { status: "loading" } as const;

export default function HomePage() {
  const { user } = useUser();
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const { sport, canSwitch, ready } = useSportContext();
  const { seen, ready: seenReady, markSeen } = useLatestSeen();

  const home = api.users.home.useQuery();
  const onboarding = api.users.onboardingState.useQuery();
  const details = api.users.profileDetails.useQuery();
  const createGroups = api.games.listCreateGroups.useQuery();

  // Until this browser's sport is read, nothing of a sport is drawn: football
  // must not paint ahead of padel.
  const inActiveSport = <T,>(slot: Slot<T>): Slot<T> =>
    ready ? slot : LOADING;

  const upNext = inActiveSport(
    slotOf(home, (data) => inSport(upNextItems(data.carouselGames), sport)),
  );

  const rating = api.ratings.me.useQuery({ sport }, { enabled: ready });
  const groupTiers = api.ratings.myGroupTiers.useQuery(undefined, {
    enabled: ready && sport === "football",
  });
  const history = api.games.listMyMatchHistory.useQuery(
    { limit: RECENT_FORM_MATCH_COUNT, sport },
    { enabled: ready },
  );
  const profile = api.users.myProfile.useQuery({ sport }, { enabled: ready });
  const cabinet = api.marks.cabinet.useQuery(
    { userId: details.data?.id ?? "" },
    { enabled: !!details.data },
  );
  const seriesWins = api.series.forPlayer.useQuery(
    { userId: details.data?.id ?? "" },
    { enabled: !!details.data },
  );
  const nothingNext = upNext.status === "ready" && upNext.value.length === 0;
  const myGames = api.games.listMyGames.useQuery(undefined, {
    enabled: nothingNext,
  });

  const checklist =
    user && onboarding.data && !onboarding.data.provisioning
      ? profileChecklist(
          profileChecklistInputFrom(
            user,
            onboarding.data.onboardingCompletedAt,
          ),
          locale,
        )
      : null;
  const ratingSection = inActiveSport(
    homeRating(
      sport,
      slotOf(rating, levelFromApi),
      slotOf(groupTiers, (rows) => rows),
      locale,
    ),
  );
  const recentForm = inActiveSport(
    slotOf(history, (rows) => deriveRecentForm(rows, locale)),
  );
  const stats = inActiveSport(
    slotOf(profile, (data) => homeStats(data, locale)),
  );
  const createAction = homeNoGamesCreateAction({
    createGroupCount: createGroups.data?.length,
    locale,
  });
  const openGames = myGames.data
    ? openWeekRows(inSport(myGames.data, sport), now, locale)
    : [];
  const latest =
    ready && seenReady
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

  return (
    <DashboardShell width="content" hidePageHeader={true} hideMobileTopBar>
      <div className="mt-6 flex w-full min-w-0 flex-col gap-[26px] lg:mt-2">
        <h1 className="sr-only">{m.common.home}</h1>
        <HomeHeader
          sport={sport}
          canSwitch={canSwitch}
          ready={ready}
          dateLine={formatDayMonth(now, locale, {
            weekday: "long",
            month: "long",
          })}
        />

        <HomeRequests />

        {checklist ? <ProfileChecklistCard list={checklist} /> : null}

        <section className="flex flex-col gap-3">
          <UpNextHeading
            label={
              upNext.status === "ready"
                ? upNextWeekLabel(upNext.value, now, locale)
                : ""
            }
          />
          <HomeBlock
            slot={upNext}
            title={m.webDashboard.home.upNext}
            skeletonHeight={420}
            onRetry={() => void home.refetch()}
          >
            {([next, ...rest]) =>
              next ? (
                <div className="flex flex-col gap-2.5">
                  <UpNextCard item={next} />
                  <UpNextList items={rest} sport={sport} />
                </div>
              ) : (
                <UpNextEmpty
                  openGames={openGames}
                  createAction={createAction}
                />
              )
            }
          </HomeBlock>
        </section>

        {latest && details.data ? (
          <LatestRow
            latest={latest}
            href={
              latest.type === "series"
                ? gameHomeHref(latest.gameId)
                : playerMarksPath(details.data.id, latest.sport)
            }
            onOpen={() => markSeen(latest.key)}
          />
        ) : null}

        <div
          role="region"
          aria-label={m.webDashboard.home.yourSport}
          className="flex flex-col gap-[26px]"
        >
          <HomeBlock
            slot={ratingSection}
            title={m.home.levelSection.title[sport]}
            skeletonHeight={220}
            onRetry={() => {
              void rating.refetch();
              if (sport === "football") {
                void groupTiers.refetch();
              }
            }}
          >
            {(value) =>
              value.kind === "groupTier" ? (
                <GroupTierCard view={value.view} />
              ) : (
                <>
                  <LevelCard level={value.level} sport={sport} />
                  {value.level.kind === "rated" ? (
                    <TrendCard input={value.level.input} />
                  ) : null}
                </>
              )
            }
          </HomeBlock>
          <HomeBlock
            slot={recentForm}
            title={m.home.lastTen.title}
            skeletonHeight={160}
            onRetry={() => void history.refetch()}
          >
            {(form) =>
              form.playedCount > 0 ? <RecentFormCard form={form} /> : null
            }
          </HomeBlock>
          <HomeBlock
            slot={stats}
            title={m.home.stats.title}
            skeletonHeight={140}
            onRetry={() => void profile.refetch()}
          >
            {(value) => (value ? <StatsCard stats={value} /> : null)}
          </HomeBlock>
          {ready && home.data ? (
            <HomeStanding rows={standingInSport(home.data.standing, sport)} />
          ) : null}
        </div>
      </div>
    </DashboardShell>
  );
}
