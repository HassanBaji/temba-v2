"use client";

import {
  challengeTeamInviteView,
  type ChallengeTeamInviteInput,
} from "@repo/domain/challenges-tab";
import { useId } from "react";

import { EntityMonogram } from "~/components/common/entity-monogram";
import { ErrorState } from "~/components/common/error-state";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";

import { SectionHead } from "./section-page";

export type TeamInvite = ChallengeTeamInviteInput;

/**
 * The Teams the viewer is invited to, each with its Join button. Nothing is
 * drawn when there are none; a failed read keeps its head and offers a retry.
 */
export function TeamInvites({
  title,
  invites,
  error = null,
  acceptingId,
  onAccept,
  onRetry,
}: {
  title: string;
  /** The Sport context's invites. */
  invites: readonly TeamInvite[] | undefined;
  error?: { message: string } | null;
  acceptingId: string | null;
  onAccept: (inviteId: string) => void;
  onRetry: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const headId = useId();

  if (error) {
    return (
      <section aria-labelledby={headId} data-slot="team-invites">
        <SectionHead id={headId} title={title} />
        <ErrorState
          headingLevel={3}
          className="py-6"
          title={m.invite.inbox.errorTitle}
          error={error}
          onRetry={onRetry}
        />
      </section>
    );
  }
  if (!invites || invites.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby={headId} data-slot="team-invites">
      <SectionHead id={headId} title={title} count={invites.length} />
      <ul className="border-rule divide-rule bg-paper rounded-card divide-y overflow-hidden border">
        {invites.map((invite) => {
          const view = challengeTeamInviteView(invite, locale);
          return (
            <li
              key={view.id}
              className="flex items-center gap-3 px-4 py-[13px]"
            >
              <EntityMonogram name={view.title} size="xl" tone="control" />
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold">{view.title}</p>
                <p className="text-eyebrow text-muted-foreground mt-0.5">
                  {view.line}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="h-8.5 min-h-8.5 text-meta font-semibold"
                aria-label={view.joinA11y}
                pending={acceptingId === view.id}
                onClick={() => onAccept(view.id)}
              >
                {m.challenge.teams.join}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
