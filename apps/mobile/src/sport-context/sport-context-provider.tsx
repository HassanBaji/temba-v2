import type { Sport } from "@repo/domain/sport";
import {
  activeSport,
  sportContextSports,
  sportOnOpen,
  switchedToSportMessage,
} from "@repo/domain/sport-context";
import { useFocusEffect } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useLocale } from "../i18n/locale-provider";
import { useToast } from "../primitives/toast";
import { api } from "../trpc/react";
import {
  loadLastSport,
  loadStoredSport,
  storeLastSport,
  storeSport,
} from "./sport-context-store";

type SportContextValue = {
  /** The sport the App is in on this device. */
  sport: Sport;
  /** The User's sports, football first. */
  sports: Sport[];
  /** False for a one-sport player: the sport name is a plain title. */
  canSwitch: boolean;
  /** The sport of each of the User's Groups, for the sheet's counts. */
  groupSports: (string | null)[];
  /** The player's own pick, from the "Your sports" sheet or the Profile segment. */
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
 * Puts the App in the sport of the thing this screen shows (a Game, a Group, a
 * Team, a Challenge), each time the screen takes focus.
 */
export function useEnterSport(sport: string | null | undefined) {
  const { enter } = useSportContext();
  useFocusEffect(
    useCallback(() => {
      enter(sport);
    }, [enter, sport]),
  );
}

export function SportContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const toast = useToast();
  const [stored, setStored] = useState<Sport | null>(null);
  const [last, setLast] = useState<Sport | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadStoredSport(), loadLastSport()]).then(
      ([loadedStored, loadedLast]) => {
        if (!cancelled) {
          setStored(loadedStored);
          setLast(loadedLast);
          setReady(true);
        }
      },
    );
    return () => {
      cancelled = true;
    };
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
  // Until the User's sports are read, trust the device: it was right last time.
  const sport = known
    ? activeSport(stored, sports)
    : (stored ?? last ?? activeSport(null, []));

  useEffect(() => {
    if (ready && known && last !== sport) {
      setLast(sport);
      void storeLastSport(sport);
    }
  }, [ready, known, last, sport]);

  const current = useRef(sport);
  current.current = sport;

  const select = useCallback((next: Sport) => {
    setStored(next);
    void storeSport(next);
  }, []);

  const enter = useCallback(
    (opened: string | null | undefined) => {
      const next = sportOnOpen(current.current, opened);
      if (!next) {
        return;
      }
      current.current = next;
      setStored(next);
      void storeSport(next);
      toast.show(switchedToSportMessage(next, locale));
    },
    [toast, locale],
  );

  const value = useMemo<SportContextValue>(
    () => ({
      sport,
      sports,
      canSwitch: sports.length > 1,
      groupSports,
      select,
      enter,
    }),
    [sport, sports, groupSports, select, enter],
  );

  if (!ready) {
    return null;
  }
  return (
    <SportContext.Provider value={value}>{children}</SportContext.Provider>
  );
}
