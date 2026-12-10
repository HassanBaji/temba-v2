import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import {
  GAME_MODES,
  type GameMode,
  type MaidanHubInput,
  type MaidanTarget,
} from "./maidan";

export type MaidanModeCard = {
  mode: GameMode;
  title: string;
  tagline: string;
  line: string;
  target: MaidanTarget;
  /** What the mode's picture shows, for a screen reader. */
  pictureLabel: string;
  accessibilityLabel: string;
};

/** Maidan › Play (design 3b): one card per Game mode, Versus first. */
export function maidanModesView(
  hub: MaidanHubInput,
  locale: Locale,
): MaidanModeCard[] {
  const m = messagesFor(locale);
  const open: Record<GameMode, number> = {
    versus: hub.play.versusOpen,
    rush: hub.play.rushOpen,
  };
  return GAME_MODES.map((mode) => {
    const copy = m.maidan.modes[mode];
    const tagline = copy.tagline[hub.sport];
    const line = copy.open(open[mode]);
    return {
      mode,
      title: copy.title,
      tagline,
      line,
      target: { kind: mode },
      pictureLabel: copy.picture[hub.sport],
      accessibilityLabel: [copy.title, tagline, line].join(
        m.group.metaSeparator,
      ),
    };
  });
}

export type MaidanPlayActionKey = "join" | "request";

export type MaidanPlayAction = {
  key: MaidanPlayActionKey;
  label: string;
  target: MaidanTarget;
  solid: boolean;
};

/**
 * Versus needs a Team, so a player without one lands on Rush. With a Team the
 * mode that has something open wins, Versus first.
 */
function joinMode(hub: MaidanHubInput): GameMode {
  if (hub.team.count === 0) {
    return "rush";
  }
  return hub.play.versusOpen === 0 && hub.play.rushOpen > 0 ? "rush" : "versus";
}

/** The buttons above the mode cards: Join a game, and Request a challenge for someone who acts for a Team. */
export function maidanPlayActions(
  hub: MaidanHubInput,
  locale: Locale,
): MaidanPlayAction[] {
  const copy = messagesFor(locale).maidan.play;
  const join: MaidanPlayAction = {
    key: "join",
    label: copy.join,
    target: { kind: joinMode(hub) },
    solid: true,
  };
  if (hub.team.actingCount === 0) {
    return [join];
  }
  return [
    join,
    {
      key: "request",
      label: copy.request,
      target: { kind: "request_new" },
      solid: false,
    },
  ];
}
