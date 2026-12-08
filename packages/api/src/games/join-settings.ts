import { TRPCError } from "@trpc/server";

import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

export type GameJoinSettings = {
  requiresApproval?: boolean;
  isHidden?: boolean;
};

/**
 * Which Games take the two join settings (ADR-0121). Only a Group's Game can
 * be a Hidden Game: its lists are the Group's, and one shown in Public is
 * there to be found (ADR-0122). A Game that registers complete
 * Teams cannot require approval, since a Game join request is one User's.
 */
export function assertJoinSettingsAllowed(
  game: {
    groupId?: string | null;
    registrationMode: string;
    isPublic?: boolean;
  },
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
  if (settings.isHidden && game.isPublic) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).publicGames.errors.hiddenNotPublic,
    });
  }
  if (settings.requiresApproval && game.registrationMode === "team_only") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: errors.approvalNoTeamOnly,
    });
  }
}
