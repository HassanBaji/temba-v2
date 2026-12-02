import {
  joinSettingsTags,
  type GameJoinSettings,
} from "@repo/domain/game-join-settings";

import { ChallengeTag } from "../game-details/challenge-tag";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Text } from "../primitives/text";

/** `Hidden` and `Approval needed` on a Game card or in the head of Game details. Renders nothing on a Game that takes joins as usual. */
export function JoinSettingsTags({ game }: { game: GameJoinSettings }) {
  const locale = useLocale();
  return (
    <>
      {joinSettingsTags(game, locale).map((tag) => (
        <ChallengeTag key={tag} label={tag} />
      ))}
    </>
  );
}

export function hasJoinSettingsTags(game: GameJoinSettings) {
  return Boolean(game.requiresApproval) || Boolean(game.isHidden);
}

/** Stands where a card's join action would be while the viewer's Game join request waits. */
export function RequestedMark() {
  const m = useMessages();
  return (
    <Text size="meta" weight="semibold">
      {m.game.joinApproval.requested}
    </Text>
  );
}
