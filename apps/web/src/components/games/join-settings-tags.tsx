"use client";

import {
  joinSettingsTags,
  type GameJoinSettings,
} from "@repo/domain/game-join-settings";
import type { SurfaceTone } from "@repo/domain/surface-tone";

import { ChallengeTag } from "~/components/games/challenge-tag";
import { useLocale } from "~/components/locale-provider";
import { Badge } from "~/components/ui/badge";

/** `Hidden` and `Approval needed` on a Game card. Renders nothing on a Game that takes joins as usual. */
export function JoinSettingsBadges({ game }: { game: GameJoinSettings }) {
  const locale = useLocale();
  return (
    <>
      {joinSettingsTags(game, locale).map((tag) => (
        <Badge key={tag} variant="outline" data-slot="game-join-settings-tag">
          {tag}
        </Badge>
      ))}
    </>
  );
}

/** `Hidden` and `Approval needed` in the head of Game details. */
export function JoinSettingsHeroTags({
  game,
  tone,
}: {
  game: GameJoinSettings;
  tone: SurfaceTone;
}) {
  const locale = useLocale();
  return (
    <>
      {joinSettingsTags(game, locale).map((tag) => (
        <ChallengeTag key={tag} label={tag} tone={tone} />
      ))}
    </>
  );
}
