"use client";

import { Send } from "lucide-react";
import * as React from "react";

import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { FormErrorSummary } from "~/components/ui/form-error-summary";
import { Switch } from "~/components/ui/switch";
import type { ChallengeNudgeView } from "@repo/domain/challenge-form";
import type { RequestReviewRow } from "@repo/domain/challenge-request-form";
import { cn } from "~/lib/utils";

import {
  RequestFormChip,
  RequestFormFooter,
  RequestFormGrid,
  RequestFormHeader,
} from "./request-form-parts";

/** The Rematch question and its switch; which Team when the asking Team has played several. */
function NudgeRow({
  nudge,
  onNudge,
}: {
  nudge: ChallengeNudgeView;
  onNudge: (teamId: string | null) => void;
}) {
  const textId = React.useId();
  return (
    <div className="border-rule bg-paper rounded-card space-y-3 border px-4 py-3.5">
      <div className="flex items-center gap-3">
        <Send
          aria-hidden="true"
          className="text-ink size-[18px] shrink-0 rtl:-scale-x-100"
        />
        <p id={textId} className="text-meta text-muted-foreground flex-1">
          {nudge.before}
          <span className="text-ink font-semibold">{nudge.teamName}</span>
          {nudge.after}
        </p>
        <Switch
          aria-labelledby={textId}
          checked={nudge.on}
          onCheckedChange={(on) => onNudge(on ? nudge.firstTeamId : null)}
        />
      </div>
      {nudge.on && nudge.options.length > 1 ? (
        <RequestFormGrid label={nudge.teamsLabel} columns={2}>
          {nudge.options.map((option) => (
            <RequestFormChip
              key={option.value}
              label={option.label}
              selected={option.value === nudge.selected}
              onClick={() => onNudge(option.value)}
            />
          ))}
        </RequestFormGrid>
      ) : null}
    </div>
  );
}

/** What is asked, row by row, the Rematch question, and "Send to Temba". */
export function RequestReview({
  rows,
  nudge,
  onNudge,
  error,
  pending,
  onEdit,
  onSend,
}: {
  rows: readonly RequestReviewRow[];
  nudge: ChallengeNudgeView | null;
  onNudge: (teamId: string | null) => void;
  error: string | null;
  pending: boolean;
  onEdit: () => void;
  onSend: () => void;
}) {
  const m = useMessages();
  const copy = m.challengeRequest.form;
  return (
    <>
      <RequestFormHeader title={copy.review} onBack={onEdit} />
      <div className="space-y-[22px] pt-[22px]">
        <dl className="border-rule bg-paper rounded-card overflow-hidden border">
          {rows.map((row, index) => (
            <div
              key={row.key}
              className={cn(
                "text-body flex justify-between gap-4 px-[18px] py-3.5",
                index > 0 && "border-rule border-t",
              )}
            >
              <dt className="text-muted-foreground shrink-0">{row.label}</dt>
              <dd className="min-w-0 break-words text-end">
                {row.key === "note" ? <bdi>{row.value}</bdi> : row.value}
              </dd>
            </div>
          ))}
        </dl>
        {nudge ? <NudgeRow nudge={nudge} onNudge={onNudge} /> : null}
        <FormErrorSummary message={error} />
      </div>
      <RequestFormFooter>
        <Button
          type="button"
          size="lg"
          className="flex-1"
          pending={pending}
          onClick={onSend}
        >
          {copy.submit}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="text-muted-foreground w-[104px] font-normal"
          onClick={onEdit}
        >
          {copy.edit}
        </Button>
      </RequestFormFooter>
    </>
  );
}
