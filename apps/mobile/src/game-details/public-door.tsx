import { radii, sizes, spacing } from "@repo/design-tokens";
import {
  createGroupMeta,
  publicGameDoorCopy,
  publicGameJoinToast,
  type PublicGameDoor,
} from "@repo/domain/game-audience";
import { useRouter } from "expo-router";
import { ChevronRight, Users } from "lucide-react-native";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { groupPath } from "../groups/groups-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { Surface } from "../primitives/surface";
import { useTonePalette } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { api } from "../trpc/react";

type DoorGame = { id: string; registrationStatus: string };

/**
 * A Group's Game found in Public, for a viewer who is not a member
 * (ADR-0122): the request they sent, when one waits, then the Group the Game
 * belongs to and why a seat goes through it.
 */
export function PublicDoorCard({
  door,
  game,
}: {
  door: PublicGameDoor;
  game: DoorGame;
}) {
  const router = useRouter();
  const locale = useLocale();
  const m = useMessages();
  const palette = useTonePalette();
  const copy = publicGameDoorCopy(door, game, locale);
  const groupName = door.group.name ?? m.publicGames.header.groupTitle;
  return (
    <>
      {copy.requested ? (
        <View
          accessible
          accessibilityRole="alert"
          style={{
            gap: 4,
            padding: spacing.surface,
            borderRadius: radii.card,
            overflow: "hidden",
          }}
        >
          <Hatch radius={radii.card} />
          <Text weight="semibold">{copy.requested.title}</Text>
          <Text size="meta" tone="muted">
            {copy.requested.line}
          </Text>
        </View>
      ) : null}
      <Surface padded={false} style={{ overflow: "hidden" }}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={m.publicGames.door.openGroup(groupName)}
          onPress={() => router.push(groupPath(door.group.id))}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: spacing.surface,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <View
            style={{
              width: sizes.touchTarget,
              height: sizes.touchTarget,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radii.sm,
              borderWidth: hairline,
              borderColor: palette.rule,
            }}
          >
            <Users size={sizes.iconAction} color={palette.foreground} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="semibold" numberOfLines={1}>
              {groupName}
            </Text>
            <Text size="meta" tone="muted">
              {createGroupMeta(door.group, locale)}
            </Text>
          </View>
          <ChevronRight
            size={sizes.iconAction}
            color={palette.muted}
            style={mirrorInRtl}
          />
        </Pressable>
        <Hairline />
        <Text size="meta" tone="muted" style={{ padding: spacing.surface }}>
          {copy.note}
        </Text>
      </Surface>
    </>
  );
}

/**
 * The actions of the Group door: Join the group and play over Just join the
 * group, or Withdraw the request once one waits.
 */
export function PublicDoorBar({
  door,
  game,
  inset = true,
}: {
  door: PublicGameDoor;
  game: DoorGame;
  inset?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const locale = useLocale();
  const m = useMessages();
  const toast = useToast();
  const utils = api.useUtils();
  const copy = publicGameDoorCopy(door, game, locale);
  const refresh = () =>
    Promise.all([
      utils.games.byId.invalidate({ id: game.id }),
      utils.games.listMyGames.invalidate(),
      utils.games.listPublicPickup.invalidate(),
      utils.groups.invalidate(),
      utils.users.home.invalidate(),
    ]);
  const join = api.games.joinGroupFromPublicGame.useMutation({
    onSuccess: (result, input) =>
      toast.show(publicGameJoinToast(result, input.takeSeat, locale)),
    onError: (error) => toast.show(error.message),
    onSettled: refresh,
  });
  const withdraw = api.groups.withdrawJoinRequest.useMutation({
    onSuccess: () => toast.show(m.publicGames.door.toast.withdrawn),
    onError: (error) => toast.show(error.message),
    onSettled: refresh,
  });
  const requestId = door.request?.id;
  const busy = join.isPending || withdraw.isPending;

  return (
    <View>
      <Hairline />
      <View
        style={{
          gap: 8,
          paddingHorizontal: spacing.surface,
          paddingTop: 12,
          paddingBottom: (inset ? insets.bottom : 0) + 12,
        }}
      >
        {copy.requested && requestId ? (
          <Button
            label={copy.requested.withdraw}
            variant="outline"
            size="lg"
            pending={withdraw.isPending}
            onPress={() => withdraw.mutate({ requestId })}
          />
        ) : null}
        {copy.joinAndPlay ? (
          <Button
            label={copy.joinAndPlay}
            size="lg"
            pending={join.isPending && join.variables?.takeSeat === true}
            disabled={busy}
            onPress={() => join.mutate({ gameId: game.id, takeSeat: true })}
          />
        ) : null}
        {copy.joinOnly ? (
          <Button
            label={copy.joinOnly}
            variant={copy.joinAndPlay ? "outline" : "default"}
            size="lg"
            pending={join.isPending && join.variables?.takeSeat === false}
            disabled={busy}
            onPress={() => join.mutate({ gameId: game.id, takeSeat: false })}
          />
        ) : null}
        {copy.footnote ? (
          <Text size="eyebrow" tone="muted" style={{ textAlign: "center" }}>
            {copy.footnote}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
