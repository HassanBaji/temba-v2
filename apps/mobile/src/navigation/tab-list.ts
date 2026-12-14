import type { Messages } from "@repo/i18n/messages";

export type TabSlot =
  | "home"
  | "games"
  | "maidan"
  | "book"
  | "groups"
  | "profile";

export type TabEntry = { slot: TabSlot; title: string };

/** The one tab drawn as a lifted block whichever tab is active (ADR-0126). */
export const MARKED_TAB: TabSlot = "maidan";

export function visibleTabs(messages: Messages): TabEntry[] {
  const m = messages.common;
  return [
    { slot: "home", title: m.home },
    { slot: "games", title: m.games },
    { slot: "maidan", title: m.maidan },
    { slot: "groups", title: m.groups },
    { slot: "profile", title: m.profile },
  ];
}

export function tabBarHidden(segments: readonly string[]): boolean {
  if (segments.includes("complete-profile")) {
    return true;
  }
  const games = segments.indexOf("games");
  if (games !== -1 && segments[games + 1] !== undefined) {
    return true;
  }
  const maidan = segments.indexOf("maidan");
  if (maidan !== -1) {
    return maidanScreenHidesTabBar(segments.slice(maidan + 1));
  }
  const book = segments.indexOf("book");
  if (book === -1) {
    return false;
  }
  return segments[book + 2] !== undefined;
}

// The hub's sections, Teams, Player profiles and Series pages keep the bar so
// tapping Maidan pops back to the hub; a Challenge's own screens and the
// request form are focused flows, like a Game's.
const MAIDAN_KEEPS_TAB_BAR = new Set([
  "team",
  "play",
  "teams",
  "players",
  "series",
]);

function maidanScreenHidesTabBar([section, child]: readonly string[]) {
  if (section === undefined || MAIDAN_KEEPS_TAB_BAR.has(section)) {
    return false;
  }
  return section !== "requests" || child !== undefined;
}

type TabStackState = { key?: string; routes: readonly { name: string }[] };

// A link from another tab (Home to a Game, say) opens the screen without the
// tab's list beneath it, so tapping the tab has nothing to pop back to.
export function stackMissingRoot(
  stack: TabStackState | undefined,
): stack is TabStackState & { key: string } {
  return stack?.key !== undefined && stack.routes[0]?.name !== "index";
}
