import { gameFormatLabel } from "@repo/domain/game-format-label";
import type { Sport } from "@repo/domain/sport";

import type { RouterOutputs } from "~/trpc/react";

type GameRow = RouterOutputs["admin"]["games"]["rows"][number];
export type GameStatus = GameRow["status"];
export type PlayerStatus =
  RouterOutputs["admin"]["players"]["rows"][number]["status"];
export type AdminAction =
  RouterOutputs["admin"]["auditLog"]["rows"][number]["action"];
export type ActivityType =
  RouterOutputs["admin"]["activity"]["items"][number]["type"];

export const SPORT_NAMES: Record<Sport, string> = {
  football: "Football",
  padel: "Padel",
};

export const GAME_STATUS_LABELS: Record<GameStatus, string> = {
  upcoming: "Upcoming",
  live: "Live",
  needs_score: "Needs score",
  unconfirmed: "Score to confirm",
  final: "Final",
  played_without_score: "Played without score",
  not_played: "Not played",
  cancelled: "Cancelled",
};

export const PLAYER_STATUS_LABELS: Record<PlayerStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  unclaimed: "Unclaimed",
  guest: "Guest",
  deleted: "Deleted",
};

export const GROUP_STATUS_LABELS = {
  verified: "Verified",
  unverified: "Not verified",
  quiet: "Quiet for 14 days",
  deleted: "Deleted",
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  signup: "Signups",
  game_created: "Games created",
  game_cancelled: "Games cancelled",
  game_joined: "Games joined",
  game_left: "Games left",
  score_added: "Scores added",
  score_edited: "Scores edited",
  rating_changed: "Rating changes",
  group_created: "Groups created",
  group_deleted: "Groups deleted",
  group_joined: "Groups joined",
  group_left: "Groups left",
  team_created: "Teams created",
  team_dissolved: "Teams dissolved",
  tournament_updated: "Tournament updates",
};

export const AUDIT_ACTION_LABELS: Record<AdminAction, string> = {
  player_suspended: "Player suspended",
  player_restored: "Player restored",
  group_verified: "Group verified",
  group_unverified: "Group unverified",
  score_corrected: "Score corrected",
  game_closed_without_score: "Game closed without a score",
  game_close_undone: "Game close undone",
  rating_set: "Rating set",
  phone_revealed: "Phone number revealed",
};

export const ACTOR_ROLE_LABELS = {
  system: "System admin",
  support: "Support",
  operator: "Operator",
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const SHAPE_LABELS: Record<string, string> = {
  groups_only: "Round robin",
  groups_then_knockout: "Pools, then knockout",
  knockout_only: "Knockout",
  king_of_the_court: "King of the court",
  rounds: "Rounds",
  americano: "Americano",
};

/** What a Game or Social is: its tournament shape when it has one, else its format. */
export function formatName(game: { format: string; shape?: string | null }) {
  return game.shape
    ? (SHAPE_LABELS[game.shape] ?? game.shape)
    : gameFormatLabel(game.format, "en");
}

export function gameTitle(game: { name: string | null; sport: string }) {
  return (
    game.name ?? (game.sport === "football" ? "Football Game" : "Padel Game")
  );
}
