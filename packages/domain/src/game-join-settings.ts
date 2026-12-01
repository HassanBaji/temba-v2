import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

export type GameJoinSettings = {
  requiresApproval?: boolean | null;
  isHidden?: boolean | null;
};

/** `Approval required`, `Hidden`, or both; null when the Game takes joins as usual. */
export function joinSettingsSummary(
  settings: GameJoinSettings,
  locale: Locale,
): string | null {
  const m = messagesFor(locale).createGame.joinSettings.review;
  if (settings.requiresApproval && settings.isHidden) {
    return m.both;
  }
  if (settings.requiresApproval) {
    return m.approval;
  }
  return settings.isHidden ? m.hidden : null;
}

/** The tags a Game card or hero carries for its join settings (ADR-0121). */
export function joinSettingsTags(
  settings: GameJoinSettings,
  locale: Locale,
): string[] {
  const m = messagesFor(locale).game.joinApproval;
  return [
    ...(settings.isHidden ? [m.hiddenTag] : []),
    ...(settings.requiresApproval ? [m.tag] : []),
  ];
}

/** What the viewer's join standing on a Game reads from `games.byId`, a hub row or the Invite link preview. */
export type JoinApprovalInput = GameJoinSettings & {
  viewerNeedsApproval?: boolean | null;
  joinRequest?: { status: string } | null;
  /** A hub row carries the waiting request as a flag instead of the row. */
  joinRequestPending?: boolean | null;
};

export function joinRequestIsPending(game: JoinApprovalInput) {
  return (
    game.joinRequest?.status === "pending" || game.joinRequestPending === true
  );
}

/** `Request to join` where joining sends a Game join request; the screen's own label otherwise. */
export function joinActionLabel(
  game: JoinApprovalInput,
  label: string,
  locale: Locale,
) {
  return game.viewerNeedsApproval
    ? messagesFor(locale).game.joinApproval.requestToJoin
    : label;
}

export type JoinApprovalNotice = {
  state: "pending" | "declined" | "approval" | "hidden";
  title: string | null;
  body: string;
  /** The requester may take a waiting request back. */
  canWithdraw: boolean;
};

export type JoinApprovalNoticeInput = JoinApprovalInput & {
  isOrganizer?: boolean;
  isRegistered?: boolean;
  isWaitlisted?: boolean;
  canRegister?: boolean;
  canWaitlist?: boolean;
  cancelledAt?: Date | string | null;
  /** Absent where the caller already knows the Game still takes players. */
  registrationStatus?: string;
};

/**
 * What a viewer who is not on the Game is told about its join settings: their
 * request waits or was declined, joining needs approval, or the Game is
 * invite only. Null when there is nothing to say. A request that waits can
 * always be taken back; the other notes speak of joining, so they need a Game
 * that still takes players. A cancelled Game says nothing.
 */
export function joinApprovalNotice(
  game: JoinApprovalNoticeInput,
  locale: Locale,
): JoinApprovalNotice | null {
  const m = messagesFor(locale).game.joinApproval;
  if (
    game.cancelledAt != null ||
    game.isOrganizer ||
    game.isRegistered ||
    game.isWaitlisted
  ) {
    return null;
  }
  if (joinRequestIsPending(game)) {
    return {
      state: "pending",
      title: m.pendingTitle,
      body: m.pendingBody,
      canWithdraw: true,
    };
  }
  const takesPlayers =
    game.registrationStatus === undefined ||
    game.registrationStatus === "open" ||
    game.registrationStatus === "full";
  if (!takesPlayers) {
    return null;
  }
  const canJoin = game.canRegister === true || game.canWaitlist === true;
  if (game.isHidden && !canJoin) {
    return {
      state: "hidden",
      title: null,
      body: m.hiddenNote,
      canWithdraw: false,
    };
  }
  if (game.joinRequest?.status === "rejected") {
    return {
      state: "declined",
      title: null,
      body: m.declined,
      canWithdraw: false,
    };
  }
  if (game.viewerNeedsApproval && canJoin) {
    return { state: "approval", title: null, body: m.note, canWithdraw: false };
  }
  return null;
}
