import { View } from "react-native";

import { useNow } from "../games/use-now";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { HomeRequests } from "../requests/home-requests";
import { GroupTierCard } from "./group-tier-card";
import { HomeHeader } from "./home-header";
import type { HomeModel } from "./home-model";
import type { HomeNavTarget } from "./home-target";
import { LatestRow } from "./latest-row";
import { LevelCard } from "./level-card";
import { ProfileChecklistCard } from "./profile-checklist-card";
import { RecentFormCard } from "./recent-form-card";
import { Block } from "./slot-block";
import { StandingCard } from "./standing-card";
import { StatsCard } from "./stats-card";
import { TrendCard } from "./trend-card";
import { UpNextCard } from "./up-next-card";
import { UpNextEmpty, UpNextHeading, UpNextList } from "./up-next";
import { upNextWeekLabel } from "./up-next-model";

const HEADING_GAP = 12;
const ROWS_GAP = 10;

export function HomeView({
  model,
  onNavigate,
  onSwitchSport,
  onOpenLatest,
  onRetry,
  onSkipChecklist,
  onShowChecklist,
}: {
  model: HomeModel;
  onNavigate: (target: HomeNavTarget) => void;
  onSwitchSport: () => void;
  onOpenLatest: () => void;
  onRetry: () => void;
  onSkipChecklist: () => void;
  onShowChecklist: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const now = useNow();
  const { upNext, sport } = model;
  const openRatings = () => onNavigate({ kind: "ratings", sport });

  return (
    <>
      <HomeHeader
        sport={sport}
        dateLine={model.dateLine}
        canSwitch={model.canSwitch}
        pendingInviteCount={model.pendingInviteCount}
        unreadNotificationCount={model.unreadNotificationCount}
        reminderCount={model.reminderCount}
        onSwitchSport={onSwitchSport}
        onNotifications={() => onNavigate({ kind: "notifications" })}
      />
      <HomeRequests onAll={() => onNavigate({ kind: "requests" })} />
      {model.checklist ? (
        <ProfileChecklistCard
          list={model.checklist.list}
          skipped={model.checklist.skipped}
          onNavigate={onNavigate}
          onSkip={onSkipChecklist}
          onShow={onShowChecklist}
        />
      ) : null}
      <View style={{ gap: HEADING_GAP }}>
        <UpNextHeading
          label={
            upNext.status === "ready"
              ? upNextWeekLabel(upNext.value, now, locale)
              : ""
          }
        />
        <Block
          slot={upNext}
          title={m.mobileHome.upNext.title}
          skeletonHeight={420}
          onRetry={onRetry}
        >
          {([next, ...rest]) =>
            next ? (
              <View style={{ gap: ROWS_GAP }}>
                <UpNextCard item={next} onNavigate={onNavigate} />
                <UpNextList
                  items={rest}
                  sport={sport}
                  onNavigate={onNavigate}
                />
              </View>
            ) : (
              <UpNextEmpty
                openGames={model.openGames}
                createAction={model.noGamesAction}
                onNavigate={onNavigate}
              />
            )
          }
        </Block>
      </View>
      {model.latest ? (
        <LatestRow latest={model.latest} onPress={onOpenLatest} />
      ) : null}
      <Block
        slot={model.rating}
        title={m.home.levelSection.title[sport]}
        skeletonHeight={220}
        onRetry={onRetry}
      >
        {(rating) =>
          rating.kind === "groupTier" ? (
            <GroupTierCard view={rating.view} onOpen={openRatings} />
          ) : (
            <>
              <LevelCard
                level={rating.level}
                sport={sport}
                onOpen={openRatings}
              />
              {rating.level.kind === "rated" ? (
                <TrendCard input={rating.level.input} />
              ) : null}
            </>
          )
        }
      </Block>
      <Block
        slot={model.recentForm}
        title={m.home.lastTen.title}
        skeletonHeight={160}
        onRetry={onRetry}
      >
        {(form) =>
          form.playedCount > 0 ? <RecentFormCard form={form} /> : null
        }
      </Block>
      <Block
        slot={model.stats}
        title={m.home.stats.title}
        skeletonHeight={140}
        onRetry={onRetry}
      >
        {(stats) => (stats ? <StatsCard stats={stats} /> : null)}
      </Block>
      {model.standing.status === "ready" ? (
        <StandingCard rows={model.standing.value} onNavigate={onNavigate} />
      ) : null}
    </>
  );
}
