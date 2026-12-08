import { sizes } from "@repo/design-tokens";
import {
  joinApprovalNotice,
  type JoinApprovalNoticeInput,
} from "@repo/domain/game-join-settings";
import { Info } from "lucide-react-native";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { Surface } from "../primitives/surface";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { api } from "../trpc/react";

/**
 * Where the viewer stands on a Game that requires approval or is hidden
 * (ADR-0121): their request waits and can be withdrawn, it was declined,
 * joining asks an Organizer first, or the Game is invite only.
 */
export function JoinNoticeCard({
  gameId,
  game,
}: {
  gameId: string;
  game: JoinApprovalNoticeInput;
}) {
  const locale = useLocale();
  const m = useMessages();
  const toast = useToast();
  const palette = useTonePalette();
  const utils = api.useUtils();
  const withdraw = api.games.withdrawJoinRequest.useMutation({
    onSuccess: () => toast.show(m.game.joinApproval.withdrawn),
    onError: (error) => toast.show(error.message),
    onSettled: () =>
      Promise.all([
        utils.games.byId.invalidate({ id: gameId }),
        utils.games.listMyGames.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        utils.games.previewInviteLink.invalidate(),
        utils.groups.byId.invalidate(),
        utils.users.home.invalidate(),
      ]),
  });
  const notice = joinApprovalNotice(game, locale);
  if (!notice) {
    return null;
  }
  if (notice.state !== "pending") {
    return (
      <View
        accessible
        accessibilityLabel={notice.body}
        style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}
      >
        <View style={{ paddingTop: 1 }}>
          <Info size={sizes.iconRow} color={palette.muted} />
        </View>
        <Text size="meta" tone="muted" style={{ flex: 1 }}>
          {notice.body}
        </Text>
      </View>
    );
  }
  return (
    <Surface style={{ gap: 10 }}>
      {notice.title ? (
        <Text size="lead" weight="semibold" accessibilityRole="header">
          {notice.title}
        </Text>
      ) : null}
      <Text size="meta" tone="muted">
        {notice.body}
      </Text>
      {notice.canWithdraw ? (
        <View style={{ flexDirection: "row" }}>
          <Button
            label={m.game.joinApproval.withdraw}
            variant="outline"
            pending={withdraw.isPending}
            onPress={() => withdraw.mutate({ gameId })}
          />
        </View>
      ) : null}
    </Surface>
  );
}
