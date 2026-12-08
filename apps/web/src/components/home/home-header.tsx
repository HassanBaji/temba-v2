"use client";

import { ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { useMessages } from "~/components/locale-provider";
import { NotificationBell } from "~/components/notifications/notification-bell";
import { SportCoin } from "~/components/sport-context/sport-coin";
import { SportSheet } from "~/components/sport-context/sport-sheet";
import { Skeleton } from "~/components/ui/skeleton";
import type { Sport } from "@repo/domain/sport";

const SPORT_BLOCK = "flex min-h-11 min-w-0 flex-1 items-center gap-3";

function SportTitle({
  sport,
  dateLine,
  canSwitch,
}: {
  sport: Sport;
  dateLine: string;
  canSwitch: boolean;
}) {
  const m = useMessages();
  const name = m.common[sport];
  return (
    <>
      {/* The name is read beside it, so the coin stays out of the way. */}
      <span aria-hidden="true" className="shrink-0">
        <SportCoin sport={sport} label={name} />
      </span>
      <span className="min-w-0 text-start">
        <span className="text-eyebrow text-muted-foreground block truncate">
          {dateLine}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          <span className="font-expanded text-h2 truncate">{name}</span>
          {canSwitch ? (
            <span className="border-rule text-muted-foreground flex size-[26px] shrink-0 items-center justify-center rounded-sm border">
              <ChevronsUpDown aria-hidden="true" className="size-3.5" />
            </span>
          ) : null}
        </span>
      </span>
    </>
  );
}

/**
 * Home's header says which sport the App is in (ADR-0124). With two sports
 * the whole sport block opens the "Your sports" sheet; with one it is a plain
 * title and nothing to press.
 */
export function HomeHeaderView({
  sport,
  dateLine,
  canSwitch,
  onSwitchSport,
  bell,
}: {
  sport: Sport;
  dateLine: string;
  canSwitch: boolean;
  onSwitchSport: () => void;
  bell: React.ReactNode;
}) {
  const m = useMessages();
  const title = (
    <SportTitle sport={sport} dateLine={dateLine} canSwitch={canSwitch} />
  );
  return (
    <div className="flex items-center gap-3">
      {canSwitch ? (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={m.sportContext.header.switchSport(m.common[sport])}
          onClick={onSwitchSport}
          className={`${SPORT_BLOCK} focus-visible:ring-ring/50 rounded-lg outline-none transition-opacity hover:opacity-70 focus-visible:ring-[3px]`}
        >
          {title}
        </button>
      ) : (
        <div className={SPORT_BLOCK}>{title}</div>
      )}
      {bell}
    </div>
  );
}

export function HomeHeader({
  sport,
  dateLine,
  canSwitch,
  ready,
}: {
  sport: Sport;
  dateLine: string;
  canSwitch: boolean;
  /** False until this browser's sport is read: the sport is not drawn yet. */
  ready: boolean;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const bell = <NotificationBell className="rounded-lg lg:hidden" />;

  if (!ready) {
    return (
      <div className="flex items-center gap-3">
        <div aria-busy="true" className={SPORT_BLOCK}>
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="min-w-0">
            <p className="text-eyebrow text-muted-foreground truncate">
              {dateLine}
            </p>
            <Skeleton className="mt-1 h-6 w-28" />
          </div>
        </div>
        {bell}
      </div>
    );
  }

  return (
    <>
      <HomeHeaderView
        sport={sport}
        dateLine={dateLine}
        canSwitch={canSwitch}
        onSwitchSport={() => setSheetOpen(true)}
        bell={bell}
      />
      {canSwitch ? (
        <SportSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
      ) : null}
    </>
  );
}
