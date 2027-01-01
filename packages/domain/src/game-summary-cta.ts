import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { isRosterRegistrationGame } from "./game-shape";
import { isDrawnTournament } from "./tournament-rounds";

export type GameSummaryCta = "join" | "join_waitlist" | "register" | "view";

export type GameSummaryCtaInput = {
  format: string;
  sport?: string | null;
  registrationMode: string;
  canRegister: boolean;
  canWaitlist: boolean;
  isRegistered: boolean;
  isSeated: boolean;
  isWaitlisted: boolean;
  registrationStatus: string;
  poolCount?: number | null;
  tournamentShape?: string | null;
  tournament?: { drawPosted: boolean } | null;
};

export function gameSummaryPrimaryAction(
  game: GameSummaryCtaInput,
): GameSummaryCta {
  if (
    game.isRegistered ||
    game.isSeated ||
    game.isWaitlisted ||
    game.registrationStatus === "closed" ||
    game.registrationStatus === "cancelled"
  ) {
    return "view";
  }

  if (game.registrationMode === "team_only") {
    return "view";
  }

  if (
    game.format === "friendly_tournament" &&
    !isRosterRegistrationGame(game)
  ) {
    if (
      isDrawnTournament(game.format, game.poolCount, game.tournamentShape) &&
      game.canRegister &&
      game.tournament?.drawPosted !== true
    ) {
      return "join";
    }
    if (game.canWaitlist) {
      return "join_waitlist";
    }
    return "view";
  }

  if (isRosterRegistrationGame(game)) {
    if (game.canRegister) {
      return "register";
    }
    if (game.canWaitlist) {
      return "join_waitlist";
    }
    return "view";
  }

  if (game.canRegister) {
    return "join";
  }
  if (game.canWaitlist) {
    return "join_waitlist";
  }
  return "view";
}

export function gameSummaryCtaLabel(action: GameSummaryCta, locale: Locale) {
  const m = messagesFor(locale).game;
  switch (action) {
    case "join":
      return m.cta.join;
    case "join_waitlist":
      return m.cta.joinWaitlist;
    case "register":
      return m.card.register;
    case "view":
      return m.card.view;
  }
}

export function gameCardActionLabel(
  action: GameSummaryCta,
  locale: Locale,
  context?: { viewerIn?: boolean; openSpots?: number },
) {
  const m = messagesFor(locale).game;
  switch (action) {
    case "join":
      return m.cta.join;
    case "join_waitlist":
      return m.cta.joinWaitlist;
    case "register":
      return m.card.register;
    case "view":
      if (context?.viewerIn && (context.openSpots ?? 0) > 0) {
        return m.cta.inviteAPlayer;
      }
      return m.card.details;
  }
}

export function gameCardActionSolid(
  label: string,
  action: GameSummaryCta,
  locale: Locale,
) {
  return (
    action !== "view" || label === messagesFor(locale).game.cta.inviteAPlayer
  );
}

export type GameViewerStatus = "in" | "waitlisted" | null;

/** Null when the viewer has no standing on the Game, so cards stay quiet. */
export function gameViewerStatus(
  game: Pick<GameSummaryCtaInput, "isRegistered" | "isSeated" | "isWaitlisted">,
): GameViewerStatus {
  if (game.isSeated || game.isRegistered) {
    return "in";
  }
  if (game.isWaitlisted) {
    return "waitlisted";
  }
  return null;
}

export function showsFriendlyRoster(format: string, registrationMode: string) {
  return format === "friendly_game" && registrationMode === "individual";
}
