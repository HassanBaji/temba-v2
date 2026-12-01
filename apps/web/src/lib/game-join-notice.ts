import {
  joinApprovalNotice,
  type JoinApprovalInput,
  type JoinApprovalNotice,
} from "@repo/domain/game-join-settings";
import type { Locale } from "@repo/i18n/locale";

export type GameJoinNoticeInput = JoinApprovalInput & {
  isOrganizer?: boolean;
  isRegistered?: boolean;
  isWaitlisted?: boolean;
  canRegister?: boolean;
  canWaitlist?: boolean;
  cancelledAt?: Date | string | null;
  registrationStatus?: string;
};

/**
 * The viewer's join standing as the Game page shows it (ADR-0121). A request
 * that waits can always be taken back; the other notes speak of joining, so
 * they need a Game that still takes players. A cancelled Game says nothing.
 */
export function gameJoinNotice(
  game: GameJoinNoticeInput,
  locale: Locale,
): JoinApprovalNotice | null {
  if (game.cancelledAt != null) {
    return null;
  }
  const notice = joinApprovalNotice(game, locale);
  if (!notice || notice.state === "pending") {
    return notice;
  }
  const takesPlayers =
    game.registrationStatus === undefined ||
    game.registrationStatus === "open" ||
    game.registrationStatus === "full";
  return takesPlayers ? notice : null;
}
