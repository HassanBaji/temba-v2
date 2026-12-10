import {
  challengeTeamInviteView,
  type ChallengeTeamInviteInput,
} from "@repo/domain/challenges-tab";
import { Fragment } from "react";
import { View } from "react-native";

import { Notice } from "../groups/notice";
import type { Slot } from "../home/home-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { InitialsTile } from "../primitives/initials-tile";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { SectionHead } from "./section-page";

const ROW = { paddingVertical: 13, paddingHorizontal: 16, gap: 12 };

export type TeamInvite = ChallengeTeamInviteInput;

/**
 * The Teams the viewer is invited to, each with its Join button. Nothing is
 * drawn while they load or when there are none; a failed read keeps its head
 * and offers a retry.
 */
export function TeamInvites({
  title,
  invites,
  acceptingId,
  onAccept,
  onRetry,
}: {
  title: string;
  /** The Sport context's invites. */
  invites: Slot<readonly TeamInvite[]>;
  acceptingId: string | null;
  onAccept: (inviteId: string) => void;
  onRetry: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  if (invites.status === "error") {
    return (
      <View>
        <SectionHead title={title} />
        <Notice
          alert
          title={m.invite.inbox.errorTitle}
          description={invites.message}
          onRetry={onRetry}
        />
      </View>
    );
  }
  if (invites.status !== "ready" || invites.value.length === 0) {
    return null;
  }
  return (
    <View>
      <SectionHead title={title} count={invites.value.length} />
      <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
        {invites.value.map((invite, index) => {
          const view = challengeTeamInviteView(invite, locale);
          return (
            <Fragment key={view.id}>
              {index > 0 ? <Hairline /> : null}
              <View
                style={{ ...ROW, flexDirection: "row", alignItems: "center" }}
              >
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <InitialsTile name={view.title} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text weight="semibold" numberOfLines={2}>
                    {view.title}
                  </Text>
                  <Text size="eyebrow" tone="muted" style={{ marginTop: 2 }}>
                    {view.line}
                  </Text>
                </View>
                <Button
                  label={m.challenge.teams.join}
                  accessibilityLabel={view.joinA11y}
                  size="sm"
                  pending={acceptingId === view.id}
                  onPress={() => onAccept(view.id)}
                />
              </View>
            </Fragment>
          );
        })}
      </Surface>
    </View>
  );
}
