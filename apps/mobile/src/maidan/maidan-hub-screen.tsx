import { maidanHubView, type MaidanHubAction } from "@repo/domain/maidan";
import { useCallback, useMemo, useState } from "react";
import { View } from "react-native";

import { useNow } from "../games/use-now";
import { useLocale } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { Screen } from "../primitives/screen";
import { useSportContext } from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import { hubInThisApp } from "./maidan-hub-model";
import {
  HubActionsFooter,
  HubActionsSheet,
  MaidanHubView,
} from "./maidan-hub-view";
import { useOpenTarget } from "./use-open-target";
import { useRefetchOnFocus } from "./use-refetch-on-focus";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/** The Maidan tab's root: the hub of the sport the App is in. */
export function MaidanHubScreen() {
  const open = useOpenTarget();
  const locale = useLocale();
  const { sport } = useSportContext();
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  const hub = api.maidan.hub.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const { refetch } = hub;
  useRefetchOnFocus(() => refetch({ cancelRefetch: false }));

  const view = useMemo(
    () => hub.data && hubInThisApp(maidanHubView(hub.data, now, locale)),
    [hub.data, now, locale],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const pick = (action: MaidanHubAction) => {
    setActionsOpen(false);
    open(action.target);
  };
  const actions = view?.actions ?? [];

  return (
    <View style={{ flex: 1 }}>
      <Screen refreshing={refreshing} onRefresh={onRefresh}>
        <MaidanHubView
          hub={slotOf({
            data: view,
            error: hub.data ? null : hub.error,
            isLoading: hub.isLoading,
          })}
          sport={sport}
          onOpen={open}
          onRetry={() => void refetch()}
        />
      </Screen>
      {actions.length > 0 ? (
        <HubActionsFooter onPress={() => setActionsOpen(true)} />
      ) : null}
      <HubActionsSheet
        visible={actionsOpen}
        actions={actions}
        onClose={() => setActionsOpen(false)}
        onPick={pick}
      />
    </View>
  );
}
