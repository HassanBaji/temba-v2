import type { Sport } from "./sport";

/** The sections of the Maidan hub, in the order they are laid out (ADR-0125). */
export const MAIDAN_SECTIONS = ["team", "play", "requests"] as const;

export type MaidanSection = (typeof MAIDAN_SECTIONS)[number];

/** The ways to play in Maidan: Team against Team, or joining on your own. */
export const GAME_MODES = ["versus", "rush"] as const;

export type GameMode = (typeof GAME_MODES)[number];

/** Where a section, an action or the needs-you row lands. Each App maps it to its own route. */
export type MaidanTarget =
  | { kind: "team" }
  | { kind: "team_home"; teamId: string }
  | { kind: "team_new" }
  | { kind: "team_invite"; teamId: string }
  | { kind: "play" }
  | { kind: "versus" }
  | { kind: "rush" }
  | { kind: "game"; gameId: string }
  | { kind: "requests" }
  | { kind: "request_new" }
  | { kind: "operator_queue" };

/** What `maidan.hub` returns for one sport. */
export type MaidanHubInput = {
  sport: Sport;
  team: {
    /** The viewer's Teams of the sport. */
    count: number;
    /** The oldest Team the viewer acts for, else the oldest they are on. */
    primary: {
      id: string;
      displayName: string;
      rosterCount: number;
      rosterMax: number;
      /** The other members, for a padel pair's "With Khalid". */
      otherMemberNames: string[];
      viewerActs: boolean;
    } | null;
    /** Teams of the sport the viewer acts for. */
    actingCount: number;
    pendingInvites: number;
  };
  play: {
    /** Open posted Challenges of the sport. */
    versusOpen: number;
    /** Upcoming Rush games of the sport. */
    rushOpen: number;
    nextRush: {
      gameId: string;
      startsAt: Date | string;
      seatsLeft: number | null;
    } | null;
  };
  requests: {
    /** Live requests and open posted Challenges of the viewer's Teams. */
    live: number;
    needsAnswer: number;
    /** The oldest suggestion still waiting for the viewer's answer. */
    suggestion: {
      requestId: string;
      startsAt: Date | string;
      venueName: string;
      teamName: string;
    } | null;
  };
  /** Operators only: requests waiting for Temba. */
  operator: { waiting: number } | null;
};
