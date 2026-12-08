"use client";

import type { Sport } from "@repo/domain/sport";
import { isSport } from "@repo/domain/sport";
import {
  activeSport,
  sportContextSports,
  sportOnOpen,
  switchedToSportMessage,
} from "@repo/domain/sport-context";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { useLocale } from "~/components/locale-provider";
import { api } from "~/trpc/react";

const SPORT_STORAGE_KEY = "temba.sportContext";

type SportContextValue = {
  /** The sport the App is in on this browser. */
  sport: Sport;
  /** The User's sports, football first. */
  sports: Sport[];
  /** False for a one-sport player: the sport name is a plain title. */
  canSwitch: boolean;
  /** The sport of each of the User's Groups, for the sheet's counts. */
  groupSports: (string | null)[];
  /** False until this browser's stored sport has been read. */
  ready: boolean;
  /** The player's own pick, from the "Your sports" sheet. */
  select: (sport: Sport) => void;
  /** Something of this sport was opened: move there and say so once. */
  enter: (sport: string | null | undefined) => void;
};

const SportContext = createContext<SportContextValue | null>(null);

export function useSportContext(): SportContextValue {
  const value = useContext(SportContext);
  if (!value) {
    throw new Error("useSportContext needs a SportContextProvider above it.");
  }
  return value;
}

/**
 * Puts the App in the sport of the thing this page shows (a Game, a Group, a
 * Team, a Challenge) once that sport is known.
 */
export function useEnterSport(sport: string | null | undefined) {
  const { enter, ready } = useSportContext();
  useEffect(() => {
    if (ready) {
      enter(sport);
    }
  }, [enter, ready, sport]);
}

function storeSport(sport: Sport) {
  try {
    window.localStorage.setItem(SPORT_STORAGE_KEY, sport);
  } catch {
    // The choice holds for this visit only.
  }
}

/** The Sport context is per browser (ADR-0124), so it lives in local storage, not the account. */
export function SportContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const [stored, setStored] = useState<Sport | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const value = window.localStorage.getItem(SPORT_STORAGE_KEY);
      setStored(isSport(value) ? value : null);
    } catch {
      setStored(null);
    }
    setReady(true);
  }, []);

  const onboarding = api.users.onboardingState.useQuery();
  const groups = api.groups.mine.useQuery();

  const groupSports = useMemo(
    () => (groups.data ?? []).map((group) => group.sport ?? null),
    [groups.data],
  );
  const known = onboarding.data !== undefined && groups.data !== undefined;
  const sports = useMemo(
    () =>
      known
        ? sportContextSports({
            played: onboarding.data?.sports,
            groupSports,
            stored,
          })
        : [],
    [known, onboarding.data?.sports, groupSports, stored],
  );
  // Until the User's sports are read, trust the browser: it was right last time.
  const sport = known
    ? activeSport(stored, sports)
    : (stored ?? activeSport(null, []));

  const current = useRef(sport);
  current.current = sport;

  const select = useCallback((next: Sport) => {
    setStored(next);
    storeSport(next);
  }, []);

  const enter = useCallback(
    (opened: string | null | undefined) => {
      const next = sportOnOpen(current.current, opened);
      if (!next) {
        return;
      }
      current.current = next;
      setStored(next);
      storeSport(next);
      toast(switchedToSportMessage(next, locale));
    },
    [locale],
  );

  const value = useMemo<SportContextValue>(
    () => ({
      sport,
      sports,
      canSwitch: sports.length > 1,
      groupSports,
      ready,
      select,
      enter,
    }),
    [sport, sports, groupSports, ready, select, enter],
  );

  return (
    <SportContext.Provider value={value}>{children}</SportContext.Provider>
  );
}
