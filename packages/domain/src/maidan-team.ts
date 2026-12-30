import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import type { MaidanTarget } from "./maidan";
import type { ResultMarkVariant } from "./result-mark";
import type { Sport } from "./sport";
import {
  teamDetailView,
  type TeamDetailInput,
  type TeamDetailView,
} from "./team-detail";
import { teamCardView, type TeamCardInput } from "./teams";

/** Roster rows My team shows before the row that opens the Team's own page. */
export const MAIDAN_TEAM_ROSTER_PREVIEW = 5;

export const MAIDAN_TEAM_FORM_SLOTS = 5;

export type MaidanTeamInput = {
  sport: Sport;
  /** `teams.byId` of the hub's primary Team; null when the viewer has no Team of the sport. */
  primary: (TeamDetailInput & { id: string }) | null;
  /** The viewer's other Teams of the sport, from `teams.mine`. */
  others: readonly TeamCardInput[];
};

export type MaidanTeamButtonKey =
  | "request"
  | "add_player"
  | "invite_partner"
  | "join_game";

export type MaidanTeamButton = {
  key: MaidanTeamButtonKey;
  label: string;
  target: MaidanTarget;
  solid: boolean;
};

const MAX_BUTTONS = 2;

function lead(team: TeamDetailInput, sport: Sport, locale: Locale) {
  const m = messagesFor(locale);
  const copy = m.maidanTeam.lead;
  if (sport === "padel") {
    const partner = team.members.find((member) => !member.isViewer);
    return team.waitingForPartner || !partner
      ? copy.waiting
      : copy.pair(partner.name ?? m.team.memberFallback);
  }
  const viewer = team.members.find((member) => member.isViewer);
  const role = viewer?.isCreator
    ? copy.captain
    : team.viewerActsForTeam
      ? copy.organizer
      : viewer
        ? copy.member
        : null;
  const plays =
    team.roster.formatsPlayable.length > 0
      ? m.team.roster.plays(team.roster.formatsPlayable)
      : null;
  const parts = [role, plays].filter((part): part is string => part != null);
  return parts.length > 0 ? m.team.detail.sentences(parts) : null;
}

/** Newest five results, oldest first; games not played yet sit at the new end. */
function lastFive(team: TeamDetailInput) {
  const shown: ResultMarkVariant[] = team.formGames
    .slice(-MAIDAN_TEAM_FORM_SLOTS)
    .map((game) => game.result);
  const slots: ResultMarkVariant[] = [
    ...shown,
    ...Array.from(
      { length: MAIDAN_TEAM_FORM_SLOTS - shown.length },
      () => "not-played" as const,
    ),
  ];
  return slots.map((variant, index) => ({ key: `last-${index}`, variant }));
}

function buttons(
  team: TeamDetailInput & { id: string },
  sport: Sport,
  locale: Locale,
): MaidanTeamButton[] {
  const copy = messagesFor(locale).maidanTeam.buttons;
  const complete = team.roster.count >= team.roster.completeAt;
  const candidates: Omit<MaidanTeamButton, "solid">[] = [];
  if (sport === "padel" && !complete && team.canInvite) {
    candidates.push({
      key: "invite_partner",
      label: copy.invitePartner,
      target: { kind: "team_invite", teamId: team.id },
    });
  }
  if (team.viewerActsForTeam && complete) {
    candidates.push({
      key: "request",
      label: copy.request,
      target: { kind: "request_new" },
    });
  }
  if (
    sport === "football" &&
    team.canInvite &&
    team.roster.count < team.roster.max
  ) {
    candidates.push({
      key: "add_player",
      label: copy.addPlayer,
      target: { kind: "team_invite", teamId: team.id },
    });
  }
  candidates.push({
    key: "join_game",
    label: copy.joinGame,
    target: { kind: "play" },
  });
  return candidates
    .slice(0, MAX_BUTTONS)
    .map((button, index) => ({ ...button, solid: index === 0 }));
}

function rosterView(
  team: TeamDetailInput & { id: string },
  detail: TeamDetailView,
  sport: Sport,
  locale: Locale,
) {
  const copy = messagesFor(locale).maidanTeam.roster;
  const { rows } = detail.members;
  return {
    title: detail.members.title,
    count: detail.members.count,
    rows: rows.slice(0, MAIDAN_TEAM_ROSTER_PREVIEW),
    open: {
      label:
        rows.length > MAIDAN_TEAM_ROSTER_PREVIEW
          ? copy.all(rows.length)
          : copy.open[sport],
      target: { kind: "team_home", teamId: team.id } as const,
    },
  };
}

/**
 * Maidan › My team (design 3a, 7c): the viewer's primary Team as its own
 * detail draws it, cut down to the record, the last five and the first of the
 * Roster, then their other Teams. The rank and points of the design wait for
 * the Season.
 */
export function maidanTeamView(
  input: MaidanTeamInput,
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale);
  const copy = m.maidanTeam;
  const { sport, primary } = input;
  const others = input.others.map((team) => ({
    ...teamCardView(team, locale),
    target: { kind: "team_home", teamId: team.id } as const,
  }));
  const hasTeam = primary != null || others.length > 0;
  const shared = {
    others:
      others.length > 0
        ? { title: copy.others[sport], count: others.length, rows: others }
        : null,
    invitesTitle: copy.invites,
    create: {
      label: hasTeam ? copy.create.another[sport] : copy.create[sport],
      target: { kind: "team_new" } as const,
    },
  };

  if (!primary) {
    return {
      ...shared,
      title: copy.title[sport],
      lead: null,
      empty: copy.empty[sport],
      team: null,
    };
  }

  const detail = teamDetailView(primary, now, locale);
  return {
    ...shared,
    title: detail.hero.title,
    lead: lead(primary, sport, locale),
    empty: null,
    team: {
      id: primary.id,
      detail,
      tiles: detail.home.recordTiles,
      recordSpoken: detail.hero.record.spoken,
      lastFive: {
        label: copy.lastFive,
        slots: lastFive(primary),
        emptyCopy: detail.form.emptyCopy,
      },
      buttons: buttons(primary, sport, locale),
      roster: rosterView(primary, detail, sport, locale),
    },
  };
}

export type MaidanTeamView = ReturnType<typeof maidanTeamView>;
