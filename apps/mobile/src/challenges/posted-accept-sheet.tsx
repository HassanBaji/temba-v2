import type { PostedAcceptView } from "@repo/domain/challenge-accept";
import { useRouter } from "expo-router";
import { Fragment, useEffect, useState } from "react";
import { View } from "react-native";

import { gamePath } from "../games/games-model";
import { Button } from "../primitives/button";
import { ChoiceCard } from "../primitives/choice-card";
import { Hairline } from "../primitives/hairline";
import { Sheet } from "../primitives/sheet";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import { api } from "../trpc/react";
import { ChallengeInfoRows } from "./challenge-detail-parts";
import { postedAcceptEnd, postedAcceptRows } from "./posted-accept-model";

const BLOCK_GAP = 20;
const LABEL_BOTTOM = 10;

/**
 * Accept on a Challenge Temba posted: the set terms, the Team that takes it
 * (a choice only when more than one may), and the confirm that makes it a
 * Game at once. When no Team of the viewer's may accept, the confirm gives
 * way to why, with the way to create a Team for a viewer who has none.
 */
export function PostedAcceptSheet({
  challengeId,
  view,
  visible,
  onClose,
}: {
  challengeId: string;
  view: PostedAcceptView;
  visible: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const utils = api.useUtils();
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setPickedTeamId(null);
    }
  }, [visible]);

  const accept = api.challenges.accept.useMutation({
    onSuccess: async ({ gameId }) => {
      toast.show(view.toast);
      await Promise.all([
        utils.challenges.byId.invalidate({ id: challengeId }),
        utils.challenges.listOpen.invalidate(),
        utils.challenges.listMine.invalidate(),
        utils.maidan.hub.invalidate(),
        utils.games.invalidate(),
        utils.users.home.invalidate(),
      ]);
      onClose();
      router.push(gamePath(gameId));
    },
    onError: async (error) => {
      toast.show(error.message);
      await Promise.all([
        utils.challenges.byId.invalidate({ id: challengeId }),
        utils.challenges.listOpen.invalidate(),
      ]);
    },
  });

  const end = postedAcceptEnd(view, pickedTeamId);
  const createTeamPath = end?.kind === "no_team" ? end.path : null;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={view.title}
      subtitle={view.description}
      closeButton
      tall
      footer={
        end?.kind === "confirm" ? (
          <Button
            label={view.confirmLabel}
            size="lg"
            pending={accept.isPending}
            onPress={() => accept.mutate({ challengeId, teamId: end.teamId })}
          />
        ) : end?.kind === "no_team" && createTeamPath ? (
          <Button
            label={end.actionLabel}
            size="lg"
            onPress={() => {
              onClose();
              router.push(createTeamPath);
            }}
          />
        ) : null
      }
    >
      <View style={{ gap: BLOCK_GAP }}>
        <ChallengeInfoRows rows={postedAcceptRows(view)} />
        {end?.kind === "confirm" && view.pickTeam ? (
          <View>
            <Text
              size="meta"
              tone="muted"
              accessibilityRole="header"
              style={{ paddingBottom: LABEL_BOTTOM }}
            >
              {view.teamLabel}
            </Text>
            <Surface
              padded={false}
              radius="card"
              style={{ overflow: "hidden" }}
            >
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel={view.teamLabel}
              >
                {view.teams.map((team, index) => (
                  <Fragment key={team.value}>
                    {index > 0 ? <Hairline /> : null}
                    <ChoiceCard
                      variant="row"
                      role="radio"
                      selected={team.value === end.teamId}
                      title={team.label}
                      onPress={() => setPickedTeamId(team.value)}
                    />
                  </Fragment>
                ))}
              </View>
            </Surface>
          </View>
        ) : null}
        {end && end.kind !== "confirm" ? (
          <Text tone="muted">{end.line}</Text>
        ) : null}
      </View>
    </Sheet>
  );
}
