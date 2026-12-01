"use client";

import { EyeOff, UserCheck } from "lucide-react";

import { useMessages } from "~/components/locale-provider";
import { SwitchRow } from "~/components/temba/switch-row";

/**
 * The two join settings of a Game (ADR-0121): Organizers approve who joins,
 * and the Game is left off its Group's lists. Only a Group's Game can be
 * hidden, so `onIsHidden` is left out for a Public Game.
 */
export function JoinSettingsSwitches({
  idPrefix,
  labelledBy,
  requiresApproval,
  onRequiresApproval,
  isHidden,
  onIsHidden,
}: {
  idPrefix: string;
  labelledBy: string;
  requiresApproval?: boolean;
  onRequiresApproval?: (requiresApproval: boolean) => void;
  isHidden?: boolean;
  onIsHidden?: (isHidden: boolean) => void;
}) {
  const copy = useMessages().createGame.joinSettings;
  return (
    <div
      role="group"
      aria-labelledby={labelledBy}
      className="border-rule bg-paper rounded-card overflow-hidden border"
    >
      {onRequiresApproval ? (
        <SwitchRow
          id={`${idPrefix}-requires-approval`}
          icon={UserCheck}
          title={copy.approval.label}
          description={copy.approval.help}
          checked={requiresApproval ?? false}
          onChange={onRequiresApproval}
        />
      ) : null}
      {onIsHidden ? (
        <SwitchRow
          id={`${idPrefix}-is-hidden`}
          icon={EyeOff}
          title={copy.hidden.label}
          description={copy.hidden.help}
          checked={isHidden ?? false}
          onChange={onIsHidden}
        />
      ) : null}
    </div>
  );
}
