import { radii } from "@repo/design-tokens";
import { joinSettingsSummary } from "@repo/domain/game-join-settings";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { EyeOff, UserCheck } from "lucide-react-native";
import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { SwitchRow } from "../profile-settings/settings-rows";
import { useColors } from "../theme/theme-provider";
import { createJoinSettings, type JoinSettingsDraft } from "./create-model";
import type { ReviewRow } from "./review-card";
import type { StepProps } from "./step-props";
import { StepSection } from "./step-section";

/** Require approval and Hidden as switches. A setting the Game cannot take is passed as null and left out. */
export function JoinSettingsSwitches({
  requiresApproval,
  isHidden,
  onRequiresApproval,
  onHidden,
}: {
  requiresApproval: boolean | null;
  isHidden: boolean | null;
  onRequiresApproval: (requiresApproval: boolean) => void;
  onHidden: (isHidden: boolean) => void;
}) {
  const colors = useColors();
  const copy = useMessages().createGame.joinSettings;
  if (requiresApproval == null && isHidden == null) {
    return null;
  }
  return (
    <View
      style={{
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: colors.paper,
        overflow: "hidden",
      }}
    >
      {requiresApproval != null ? (
        <SwitchRow
          icon={UserCheck}
          title={copy.approval.label}
          sub={copy.approval.help}
          value={requiresApproval}
          onChange={onRequiresApproval}
        />
      ) : null}
      {requiresApproval != null && isHidden != null ? <Hairline /> : null}
      {isHidden != null ? (
        <SwitchRow
          icon={EyeOff}
          title={copy.hidden.label}
          sub={copy.hidden.help}
          value={isHidden}
          onChange={onHidden}
        />
      ) : null}
    </View>
  );
}

/** The two join settings without a section around them, for a Social's entry row. */
export function JoinSettingsControls({
  state,
  dispatch,
}: Pick<StepProps, "state" | "dispatch">) {
  const settings = createJoinSettings(state.draft);
  return (
    <JoinSettingsSwitches
      requiresApproval={settings.requiresApproval}
      isHidden={settings.hiddenOffered ? settings.isHidden : null}
      onRequiresApproval={(requiresApproval) =>
        dispatch({ kind: "setRequiresApproval", requiresApproval })
      }
      onHidden={(isHidden) => dispatch({ kind: "setHidden", isHidden })}
    />
  );
}

/** The join settings on the create details step: both off until switched on. */
export function JoinSettingsField(props: StepProps) {
  const m = useMessages();
  return (
    <StepSection
      title={m.createGame.joinSettings.title}
      note={m.common.optional}
    >
      <JoinSettingsControls {...props} />
    </StepSection>
  );
}

export function joinSettingsReviewRows(
  draft: JoinSettingsDraft,
  locale: Locale,
): ReviewRow[] {
  const value = joinSettingsSummary(createJoinSettings(draft), locale);
  return value
    ? [
        {
          label: messagesFor(locale).createGame.joinSettings.review.label,
          value,
        },
      ]
    : [];
}
