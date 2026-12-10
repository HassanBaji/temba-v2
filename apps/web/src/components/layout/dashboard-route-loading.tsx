"use client";

import { usePathname } from "next/navigation";

import {
  DetailPageSkeleton,
  ListPageSkeleton,
} from "~/components/common/page-skeleton";
import { DashboardShell } from "~/components/dashboard-shell";
import { useMessages } from "~/components/locale-provider";
import { GameDetailsSkeleton } from "~/components/games/game-details-skeleton";
import { SportPageEyebrow } from "~/components/sport-context/sport-page-eyebrow";
import {
  pageHidesBottomNav,
  pageHidesMobileTopBar,
  titleFromPath,
} from "~/lib/dashboard-paths";
import { MAIDAN_HREF, MAIDAN_VERSUS_HREF } from "~/lib/maidan-paths";

/** The pages whose header carries the Sport context's sport above the title. */
const SPORT_HUB_PATHS = [
  "/dashboard/games",
  "/dashboard/groups",
  MAIDAN_HREF,
  MAIDAN_VERSUS_HREF,
];

function isGameDetailPath(pathname: string) {
  return /\/dashboard\/games\/(?!new$)[^/]+$/.test(pathname);
}

function isDetailPath(pathname: string) {
  return /\/dashboard\/(groups|teams|venues|games)\/(?!new$)[^/]+/.test(
    pathname,
  );
}

export function DashboardRouteLoading() {
  const pathname = usePathname() ?? "/dashboard";
  const m = useMessages();
  const title = titleFromPath(pathname, m);
  const isSettings = pathname.startsWith("/dashboard/you/settings");
  const hidesTopBar = pageHidesMobileTopBar(pathname);

  return (
    <DashboardShell
      title={title}
      eyebrow={
        SPORT_HUB_PATHS.includes(pathname) ? <SportPageEyebrow /> : undefined
      }
      isSubPage={isSettings}
      hideMobileTopBar={hidesTopBar}
      hidePageHeader={hidesTopBar}
      hideNav={pageHidesBottomNav(pathname)}
    >
      {isGameDetailPath(pathname) ? (
        <GameDetailsSkeleton />
      ) : isDetailPath(pathname) ? (
        <DetailPageSkeleton />
      ) : (
        <ListPageSkeleton />
      )}
    </DashboardShell>
  );
}
