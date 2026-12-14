import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";

/**
 * Reads again each time the screen takes focus. A tab's screens stay mounted
 * under the ones pushed over them, and the screens that create, join or leave
 * a Team, or take a seat in a Game, know nothing of the Maidan reads.
 */
export function useRefetchOnFocus(refetch: () => unknown) {
  const latest = useRef(refetch);
  useEffect(() => {
    latest.current = refetch;
  });
  useFocusEffect(
    useCallback(() => {
      void latest.current();
    }, []),
  );
}
