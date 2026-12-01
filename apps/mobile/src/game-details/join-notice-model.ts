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
  /** Absent where the caller already knows the Game still takes players. */
  registrationStatus?: string;
};

/**
 * A request that waits can always be taken back. The other notes speak of
 * joining, so they need a Game that still takes players.
 */
export function gameJoinNotice(
  game: GameJoinNoticeInput,
  locale: Locale,
): JoinApprovalNotice | null {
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
