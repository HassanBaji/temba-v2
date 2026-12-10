import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { postedChallengeClosesAt } from "./challenge-request";
import { formatGameStart } from "./format-game-start";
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
    /** Of those, the Teams with the players it takes to ask for a game. */
    askingCount: number;
    pendingInvites: number;
  };
  play: {
    /** Open posted Challenges of the sport, other than the viewer's Teams'. */
    versusOpen: number;
    /** Rush games of the sport still to start that the viewer can take a seat in. */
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

export type MaidanHubSection = {
  key: MaidanSection;
  title: string;
  lines: [string, string];
  target: MaidanTarget;
  /** What the section's picture shows, for a screen reader. */
  pictureLabel: string;
  accessibilityLabel: string;
};

export type MaidanNeedsYou = {
  key: "suggestion" | "operator";
  title: string;
  line: string;
  actionLabel: string;
  target: MaidanTarget;
  accessibilityLabel: string;
};

export type MaidanActionKey =
  | "join"
  | "rush"
  | "request"
  | "add_player"
  | "another_pair"
  | "create_team";

export type MaidanHubAction = {
  key: MaidanActionKey;
  title: string;
  line: string;
  /** The section whose colour marks the action. */
  section: MaidanSection;
  target: MaidanTarget;
  accessibilityLabel: string;
};

function instant(value: Date | string) {
  return value instanceof Date ? value : new Date(value);
}

function spoken(parts: readonly string[], locale: Locale) {
  return parts.join(messagesFor(locale).group.metaSeparator);
}

function teamSection(hub: MaidanHubInput, locale: Locale): MaidanHubSection {
  const m = messagesFor(locale);
  const copy = m.maidan.sections.team;
  const { primary } = hub.team;
  const partner =
    (primary?.otherMemberNames[0] ?? "").trim() || m.team.memberFallback;
  const lines: [string, string] = !primary
    ? [
        copy.noneTitle[hub.sport],
        hub.team.pendingInvites > 0
          ? copy.invited(hub.team.pendingInvites)
          : copy.noneLine,
      ]
    : hub.sport === "football"
      ? [primary.displayName, copy.squad(primary.rosterCount)]
      : [
          primary.displayName,
          primary.otherMemberNames.length === 0
            ? copy.waitingPartner
            : copy.withPartner(partner),
        ];
  const title = copy.title[hub.sport];
  return {
    key: "team",
    title,
    lines,
    target: { kind: "team" },
    pictureLabel: copy.picture[hub.sport],
    accessibilityLabel: spoken([title, ...lines], locale),
  };
}

/** What the viewer could join: Versus counts only for someone who acts for a Team. */
function openToViewer(hub: MaidanHubInput) {
  return (
    (hub.team.actingCount > 0 ? hub.play.versusOpen : 0) + hub.play.rushOpen
  );
}

function playSection(hub: MaidanHubInput, locale: Locale): MaidanHubSection {
  const copy = messagesFor(locale).maidan.sections.play;
  const lines: [string, string] = [
    copy.modes(GAME_MODES.length),
    hub.team.count === 0 ? copy.rushOpen : copy.open(openToViewer(hub)),
  ];
  return {
    key: "play",
    title: copy.title,
    lines,
    target: { kind: "play" },
    pictureLabel: copy.picture[hub.sport],
    accessibilityLabel: spoken([copy.title, ...lines], locale),
  };
}

function requestsSection(
  hub: MaidanHubInput,
  locale: Locale,
): MaidanHubSection {
  const copy = messagesFor(locale).maidan.sections.requests;
  const lines: [string, string] = [
    copy.open(hub.requests.live),
    hub.requests.needsAnswer > 0
      ? copy.needsAnswer(hub.requests.needsAnswer)
      : hub.team.askingCount > 0
        ? copy.ask
        : copy.cannotAsk[hub.sport],
  ];
  return {
    key: "requests",
    title: copy.title,
    lines,
    target: { kind: "requests" },
    pictureLabel: copy.picture,
    accessibilityLabel: spoken([copy.title, ...lines], locale),
  };
}

/** A suggestion to answer comes first; an Operator otherwise reads what waits for Temba. */
function needsYou(
  hub: MaidanHubInput,
  now: Date,
  locale: Locale,
): MaidanNeedsYou | null {
  const copy = messagesFor(locale).maidan.needsYou;
  const { suggestion } = hub.requests;
  if (
    suggestion &&
    postedChallengeClosesAt(suggestion.startsAt).getTime() > now.getTime()
  ) {
    const when = formatGameStart(suggestion.startsAt, locale);
    const line =
      hub.team.actingCount > 1
        ? copy.suggestionLineFor(when, suggestion.teamName)
        : copy.suggestionLine(when);
    return {
      key: "suggestion",
      title: copy.suggestionTitle,
      line,
      actionLabel: copy.answer,
      target: { kind: "requests" },
      accessibilityLabel: spoken([copy.suggestionTitle, line], locale),
    };
  }
  if (hub.operator && hub.operator.waiting > 0) {
    const title = copy.operatorTitle(hub.operator.waiting);
    return {
      key: "operator",
      title,
      line: copy.operatorLine,
      actionLabel: copy.open,
      target: { kind: "operator_queue" },
      accessibilityLabel: spoken([title, copy.operatorLine], locale),
    };
  }
  return null;
}

type ActionDraft = Omit<MaidanHubAction, "accessibilityLabel">;

function rushAction(
  hub: MaidanHubInput,
  now: Date,
  locale: Locale,
): ActionDraft | null {
  const copy = messagesFor(locale).maidan.actions.rush;
  const next = hub.play.nextRush;
  if (!next || instant(next.startsAt).getTime() <= now.getTime()) {
    return null;
  }
  const when = formatGameStart(next.startsAt, locale);
  return {
    key: "rush",
    title: copy.title,
    line:
      next.seatsLeft == null
        ? when
        : copy.line(when, copy.seatsLeft(next.seatsLeft)),
    section: "play",
    target: { kind: "game", gameId: next.gameId },
  };
}

function teamActions(hub: MaidanHubInput, locale: Locale): ActionDraft[] {
  const copy = messagesFor(locale).maidan.actions;
  const { primary } = hub.team;
  const actions: ActionDraft[] = [];
  if (
    hub.sport === "football" &&
    primary?.viewerActs &&
    primary.rosterCount < primary.rosterMax
  ) {
    actions.push({
      key: "add_player",
      title: copy.addPlayer.title,
      line: copy.addPlayer.line(
        primary.displayName,
        primary.rosterCount,
        primary.rosterMax,
      ),
      section: "team",
      target: { kind: "team_invite", teamId: primary.id },
    });
  }
  if (hub.sport === "padel" && hub.team.count > 0) {
    actions.push({
      key: "another_pair",
      title: copy.anotherPair.title,
      line: copy.anotherPair.line,
      section: "team",
      target: { kind: "team_new" },
    });
  }
  return actions;
}

/**
 * The Maidan hub (design 1a, 2a, 2d): the one row that needs the viewer, the
 * sections with their two lines, and the actions that fit them. Requests is
 * there only for someone who acts for a Team of the sport, and asking only
 * once one of those Teams has its players. A player with no Team reads Create
 * a team first.
 */
export function maidanHubView(hub: MaidanHubInput, now: Date, locale: Locale) {
  const copy = messagesFor(locale).maidan.actions;
  const acts = hub.team.actingCount > 0;
  const sections = [
    teamSection(hub, locale),
    playSection(hub, locale),
    ...(acts ? [requestsSection(hub, locale)] : []),
  ];
  const create: ActionDraft | null =
    hub.team.count === 0
      ? {
          key: "create_team",
          title: copy.create.title[hub.sport],
          line: copy.create.line[hub.sport],
          section: "team",
          target: { kind: "team_new" },
        }
      : null;
  const join: ActionDraft = {
    key: "join",
    title: copy.join.title,
    line: acts
      ? copy.join.line(openToViewer(hub))
      : messagesFor(locale).maidan.modes.rush.open(hub.play.rushOpen),
    section: "play",
    target: { kind: "play" },
  };
  const request: ActionDraft | null =
    hub.team.askingCount > 0
      ? {
          key: "request",
          title: copy.request.title,
          line: copy.request.line,
          section: "requests",
          target: { kind: "request_new" },
        }
      : null;
  const actions = [
    create,
    join,
    rushAction(hub, now, locale),
    request,
    ...teamActions(hub, locale),
  ]
    .filter((action): action is ActionDraft => action != null)
    .map(
      (action): MaidanHubAction => ({
        ...action,
        accessibilityLabel: spoken([action.title, action.line], locale),
      }),
    );
  return { needsYou: needsYou(hub, now, locale), sections, actions };
}

export type MaidanHubView = ReturnType<typeof maidanHubView>;
