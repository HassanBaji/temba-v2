import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import { groupsTabFromQuery } from "@repo/domain/groups-tab";
import { inSport } from "@repo/domain/sport-context";

import { slotOf } from "../lib/slot-of";
import { apiOrigin } from "../lib/api-origin-runtime";
import { Screen } from "../primitives/screen";
import { useSportContext } from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import { groupPath, type GroupsTab } from "./groups-model";
import { GroupsView } from "./groups-view";
import { RequestJoinSheet } from "./request-join-sheet";
import { useGroupJoin } from "./use-group-join";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

export function GroupsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = groupsTabFromQuery(params.tab);
  const setTab = (next: GroupsTab) =>
    router.setParams({ tab: next === "mine" ? undefined : next });
  const { sport, canSwitch } = useSportContext();
  const [refreshing, setRefreshing] = useState(false);
  const { join, pendingGroupId, requestSheet } = useGroupJoin();

  const mine = api.groups.mine.useQuery(undefined, REFETCH_ON_FOREGROUND);
  const mineInSport = useMemo(
    () => mine.data && inSport(mine.data, sport),
    [mine.data, sport],
  );
  const publicGroups = api.groups.listPublic.useQuery(
    { sport },
    {
      ...REFETCH_ON_FOREGROUND,
      enabled: tab === "public",
    },
  );

  const refetchActive = useCallback(
    () =>
      tab === "public"
        ? Promise.all([mine.refetch(), publicGroups.refetch()])
        : mine.refetch(),
    [tab, mine, publicGroups],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchActive();
    } finally {
      setRefreshing(false);
    }
  }, [refetchActive]);

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <GroupsView
        tab={tab}
        onTabChange={setTab}
        sport={sport}
        canSwitch={canSwitch}
        mine={slotOf({
          data: mineInSport,
          error: mine.error,
          isLoading: mine.isLoading,
        })}
        publicGroups={slotOf(publicGroups)}
        apiOrigin={apiOrigin}
        pendingGroupId={pendingGroupId}
        onOpen={(groupId) => router.push(groupPath(groupId))}
        onJoin={join}
        onRetry={() => void refetchActive()}
        onCreate={() => router.push("/groups/new")}
      />
      <RequestJoinSheet {...requestSheet} />
    </Screen>
  );
}
