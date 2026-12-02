import { TRPCError } from "@trpc/server";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

export type GameJoinSettings = {
  requiresApproval?: boolean;
  isHidden?: boolean;
};

/**
 * Which Games take the two join settings (ADR-0121). Only a Group's Game can
 * be a Hidden Game: its lists are the Group's. A Game that registers complete
 * Teams cannot require approval, since a Game join request is one User's.
 */
export function assertJoinSettingsAllowed(
  game: { groupId?: string | null; registrationMode: string },
  settings: GameJoinSettings,
  locale: Locale = DEFAULT_LOCALE,
) {
  const errors = messagesFor(locale).game.errors;
  if (settings.isHidden && !game.groupId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: errors.hiddenNeedsGroup,
    });
  }
  if (settings.requiresApproval && game.registrationMode === "team_only") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: errors.approvalNoTeamOnly,
    });
  }
}
