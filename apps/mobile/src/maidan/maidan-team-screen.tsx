import { maidanTeamView } from "@repo/domain/maidan-team";
import { inSport } from "@repo/domain/sport-context";
import { useRouter, useSegments } from "expo-router";
import { useCallback, useMemo, useState } from "react";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { slotOf } from "../lib/slot-of";
import { playerPath } from "../player-profile/player-path";
import { useLeaveScreen } from "../primitives/screen-header";
import { useToast } from "../primitives/toast";
import { useSportContext } from "../sport-context/sport-context-provider";
import { teamPath } from "../teams/teams-model";
import { api } from "../trpc/react";
import { MAIDAN_PATH } from "./maidan-model";
import { knownPrimary, primaryTeamRead } from "./maidan-team-model";
import { MaidanTeamView, type MaidanTeamPage } from "./maidan-team-view";
import { useOpenTarget } from "./use-open-target";
import { useRefetchOnFocus } from "./use-refetch-on-focus";

const REFETCH_ON_FOREGROUND = { refetchOnWindowFocus: "always" as const };

/**
 * Maidan › My team: the hub's primary Team of the sport, read as its own page
 * reads it, with the viewer's other Teams and the invites they can answer.
 */
export function MaidanTeamScreen() {
  const router = useRouter();
  const open = useOpenTarget();
  const segments = useSegments();
  const toast = useToast();
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const { sport } = useSportContext();
  const leave = useLeaveScreen(MAIDAN_PATH);
  const [now] = useState(() => new Date());
  const [refreshing, setRefreshing] = useState(false);

  const hub = api.maidan.hub.useQuery({ sport }, REFETCH_ON_FOREGROUND);
  const teams = api.teams.mine.useQuery(undefined, REFETCH_ON_FOREGROUND);
  const pending = api.teams.pendingInvites.useQuery(
    undefined,
    REFETCH_ON_FOREGROUND,
  );
  const mine = useMemo(
    () => teams.data && inSport(teams.data, sport),
    [teams.data, sport],
  );
  const primary = knownPrimary(
    hub.data && { primary: hub.data.team.primary, fetching: hub.isFetching },
    mine?.map((team) => team.id),
  );
  const primaryId = primary?.id ?? null;
  const detail = api.teams.byId.useQuery(
    { id: primaryId ?? "" },
    { ...REFETCH_ON_FOREGROUND, enabled: primaryId != null },
  );
  const invites = useMemo(
    () => pending.data && inSport(pending.data, sport),
    [pending.data, sport],
  );

  const { refetch: refetchHub } = hub;
  const { refetch: refetchTeams } = teams;
  const { refetch: refetchInvites } = pending;
  const { refetch: refetchDetail } = detail;
  const refetchAll = useCallback(
    (options?: { cancelRefetch: boolean }) =>
      Promise.all([
        refetchHub(options),
        refetchTeams(options),
        refetchInvites(options),
        ...(primaryId == null ? [] : [refetchDetail(options)]),
      ]),
    [refetchHub, refetchTeams, refetchInvites, refetchDetail, primaryId],
  );
  useRefetchOnFocus(() => refetchAll({ cancelRefetch: false }));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  }, [refetchAll]);

  const accept = api.teams.acceptInAppInvite.useMutation({
    onSuccess: async (result) => {
      toast.show(m.team.toast.joined);
      await Promise.all([
        utils.teams.pendingInvites.invalidate(),
        utils.teams.mine.invalidate(),
        utils.maidan.hub.invalidate(),
      ]);
      router.push(teamPath(result.teamId));
    },
    onError: (error) => toast.show(error.message),
  });

  const hubError = hub.data ? null : hub.error;
  const hubFetching = hub.isFetching;
  const { data: team, error: teamError } = detail;
  const page = useMemo((): MaidanTeamPage => {
    if (hubError) {
      return {
        status: "error",
        title: m.maidan.hub.errorTitle,
        message: hubError.message,
      };
    }
    const read = primaryTeamRead(
      primary,
      { data: team, error: teamError },
      hubFetching,
    );
    if (read.status === "error") {
      return {
        status: "error",
        title: m.team.teamErrorTitle,
        message: read.message,
      };
    }
    if (read.status === "loading") {
      return { status: "loading" };
    }
    return {
      status: "ready",
      view: maidanTeamView(
        {
          sport,
          primary: read.team,
          others: (mine ?? []).filter((other) => other.id !== primary?.id),
        },
        now,
        locale,
      ),
    };
  }, [
    hubError,
    hubFetching,
    primary,
    team,
    teamError,
    mine,
    sport,
    now,
    locale,
    m,
  ]);

  return (
    <MaidanTeamView
      title={
        page.status === "ready"
          ? page.view.title
          : (primary?.displayName ?? m.maidanTeam.title[sport])
      }
      pictureLabel={m.maidan.sections.team.picture[sport]}
      page={page}
      invites={slotOf({
        data: invites,
        error: pending.data ? null : pending.error,
        isLoading: pending.isLoading,
      })}
      othersError={teams.data ? null : (teams.error?.message ?? null)}
      acceptingId={
        accept.isPending ? (accept.variables?.inviteId ?? null) : null
      }
      refreshing={refreshing}
      onRefresh={() => void onRefresh()}
      onBack={leave}
      onRetry={() => void refetchAll()}
      onOpen={open}
      onOpenPlayer={(userId) => router.push(playerPath(segments, userId))}
      onAccept={(inviteId) => accept.mutate({ inviteId })}
    />
  );
}
