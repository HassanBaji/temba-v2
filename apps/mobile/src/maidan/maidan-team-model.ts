export type HubPrimary = {
  id: string;
  displayName: string;
  rosterCount: number;
  otherMemberNames: readonly string[];
};

/** Someone may act for a Team without being on its Roster: `teams.mine` lists Rosters only. */
function onRoster(primary: HubPrimary) {
  return primary.otherMemberNames.length < primary.rosterCount;
}

/**
 * The hub's primary Team once it can be trusted: `undefined` until the hub is
 * read, and while it is read again at odds with the viewer's Teams, naming one
 * they are no longer on, or none when they now have one. They just left,
 * dissolved, joined or created a Team: `teams.mine` already knows, the hub's
 * next read will.
 */
export function knownPrimary(
  hub: { primary: HubPrimary | null; fetching: boolean } | undefined,
  mineIds: readonly string[] | undefined,
): HubPrimary | null | undefined {
  if (!hub) {
    return undefined;
  }
  const { primary } = hub;
  if (hub.fetching && mineIds) {
    const atOdds = primary
      ? onRoster(primary) && !mineIds.includes(primary.id)
      : mineIds.length > 0;
    if (atOdds) {
      return undefined;
    }
  }
  return primary;
}

export type PrimaryTeamRead<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; team: T | null };

/**
 * What My team has of the primary Team's own read (`teams.byId`). A read that
 * failed keeps what it last showed. With nothing to show, it waits out a hub
 * that is being read again before calling it an error: the Team it names may
 * be gone.
 */
export function primaryTeamRead<T>(
  primary: HubPrimary | null | undefined,
  detail: { data: T | undefined; error: { message: string } | null },
  hubFetching: boolean,
): PrimaryTeamRead<T> {
  if (primary === undefined) {
    return { status: "loading" };
  }
  if (primary === null) {
    return { status: "ready", team: null };
  }
  if (detail.data !== undefined) {
    return { status: "ready", team: detail.data };
  }
  if (detail.error && !hubFetching) {
    return { status: "error", message: detail.error.message };
  }
  return { status: "loading" };
}
