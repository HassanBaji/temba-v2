import { maidanModesView, maidanPlayActions } from "@repo/domain/maidan-play";
import { useCallback, useMemo, useState } from "react";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { useLeaveScreen } from "../primitives/screen-header";
import { useSportContext } from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import { MAIDAN_PATH } from "./maidan-model";
import { MaidanPlayView } from "./maidan-play-view";
import { useOpenTarget } from "./use-open-target";
import { useRefetchOnFocus } from "./use-refetch-on-focus";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/** Maidan › Play: the Game modes of the sport the App is in, and the ways into them. */
export function MaidanPlayScreen() {
  const open = useOpenTarget();
  const m = useMessages();
  const locale = useLocale();
  const { sport } = useSportContext();
  const leave = useLeaveScreen(MAIDAN_PATH);
  const [refreshing, setRefreshing] = useState(false);

  const hub = api.maidan.hub.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const { refetch } = hub;
  useRefetchOnFocus(() => refetch({ cancelRefetch: false }));

  const play = useMemo(
    () =>
      hub.data && {
        actions: maidanPlayActions(hub.data, locale),
        modes: maidanModesView(hub.data, locale),
      },
    [hub.data, locale],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return (
    <MaidanPlayView
      pictureLabel={m.maidan.sections.play.picture[sport]}
      play={slotOf({
        data: play,
        error: hub.data ? null : hub.error,
        isLoading: hub.isLoading,
      })}
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      onBack={leave}
      onRetry={() => void refetch()}
      onOpen={open}
    />
  );
}
