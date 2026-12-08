import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import { JoinSettingsSwitches } from "~/components/games/join-settings-switches";
import { useMessages } from "~/components/locale-provider";

/** Create step 4: who gets in. A Public Game has no Group to be hidden from. */
export function JoinSettingsField({
  idPrefix,
  labelledBy,
  requiresApproval,
  onRequiresApproval,
  isHidden,
  onIsHidden,
  canHide,
}: {
  idPrefix: string;
  /** Set inside an entry row, whose own label names the field. */
  labelledBy?: string;
  requiresApproval: boolean;
  onRequiresApproval: (requiresApproval: boolean) => void;
  isHidden: boolean;
  onIsHidden: (isHidden: boolean) => void;
  canHide: boolean;
}) {
  const m = useMessages();
  const headingId = `${idPrefix}-join-settings-label`;
  return (
    <section className="flex flex-col gap-3">
      {labelledBy ? null : (
        <SectionHeading
          id={headingId}
          title={m.createGame.joinSettings.title}
        />
      )}
      <JoinSettingsSwitches
        idPrefix={idPrefix}
        labelledBy={labelledBy ?? headingId}
        requiresApproval={requiresApproval}
        onRequiresApproval={onRequiresApproval}
        isHidden={isHidden}
        onIsHidden={canHide ? onIsHidden : undefined}
      />
    </section>
  );
}
