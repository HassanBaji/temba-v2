"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { toast } from "sonner";

import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { gameHomeHref } from "~/lib/dashboard-paths";
import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";
import {
  postedAcceptView,
  type PostedAcceptInput,
  type PostedAcceptView,
} from "@repo/domain/challenge-accept";
import { api } from "~/trpc/react";

import { ChallengeInfoRows } from "./challenge-detail-parts";

/**
 * What the Accept sheet of a posted Challenge holds under its title: the terms
 * Temba set, the Team that accepts (a choice only when several may), and
 * "Accept, make it a game". When none of the viewer's Teams may accept, the
 * button gives way to why; a viewer with no Team of the sport gets the way to
 * create one.
 */
export function PostedAcceptPanel({
  view,
  teamId,
  pending = false,
  onTeam,
  onConfirm,
}: {
  view: PostedAcceptView;
  teamId: string | null;
  pending?: boolean;
  onTeam: (teamId: string) => void;
  onConfirm: () => void;
}) {
  const teamLabelId = React.useId();
  const only = view.pickTeam ? null : (view.teams[0] ?? null);
  const rows = only
    ? [...view.terms, { key: "team", label: view.teamLabel, value: only.label }]
    : view.terms;
  return (
    <>
      <div
        data-slot="posted-accept-terms"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-[22px] py-5"
      >
        <ChallengeInfoRows rows={rows} />
        {view.pickTeam ? (
          <div>
            <p
              id={teamLabelId}
              className="text-meta text-muted-foreground pb-2.5"
            >
              {view.teamLabel}
            </p>
            <RovingRadioGroup
              aria-labelledby={teamLabelId}
              className="grid grid-cols-2 gap-2"
            >
              {view.teams.map((team) => {
                const checked = team.value === teamId;
                return (
                  <button
                    key={team.value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={pending}
                    onClick={() => onTeam(team.value)}
                    className={cn(
                      "text-body focus-visible:ring-ring/50 flex min-h-[52px] min-w-0 items-center rounded-lg border px-3.5 py-3 text-start font-semibold outline-none transition-colors focus-visible:ring-[3px]",
                      checked
                        ? "border-control-edge bg-control text-on-control"
                        : "border-rule bg-paper hover:bg-wash",
                    )}
                  >
                    <span className="truncate">{team.label}</span>
                  </button>
                );
              })}
            </RovingRadioGroup>
          </div>
        ) : null}
      </div>
      <div
        data-slot="posted-accept-action"
        className="border-rule border-t px-[22px] py-4"
      >
        {view.blocked ? (
          <p className="text-meta text-muted-foreground">{view.blocked}</p>
        ) : view.noTeam ? (
          <div className="space-y-3">
            <p className="text-meta text-muted-foreground">
              {view.noTeam.line}
            </p>
            <Button
              asChild
              variant="outline"
              className="border-rule h-[52px] w-full rounded-lg font-semibold shadow-none"
            >
              <Link href={maidanTargetHref(view.noTeam.target)}>
                {view.noTeam.actionLabel}
              </Link>
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            className="h-[52px] w-full rounded-lg font-semibold"
            pending={pending}
            disabled={teamId == null}
            onClick={onConfirm}
          >
            {view.confirmLabel}
          </Button>
        )}
      </div>
    </>
  );
}

/**
 * Accept on a posted Challenge (ADR-0125): the first Team to accept plays, so
 * confirming creates the Game and goes to it. A refusal (another Team was
 * first, the Team no longer qualifies) says why and reads the Challenge again.
 */
export function ChallengePostedAcceptDialog({
  challengeId,
  card,
  open,
  onOpenChange,
}: {
  challengeId: string;
  card: PostedAcceptInput;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const utils = api.useUtils();
  const view = postedAcceptView(card, locale);
  const [picked, setPicked] = React.useState<string | null>(null);
  const teamId = view?.teams.some((team) => team.value === picked)
    ? picked
    : (view?.defaultTeamId ?? null);

  const refresh = () =>
    Promise.all([
      utils.challenges.byId.invalidate({ id: challengeId }),
      utils.challenges.listOpen.invalidate(),
      utils.challenges.listMine.invalidate(),
      utils.maidan.hub.invalidate(),
    ]);
  const accept = api.challenges.accept.useMutation({
    onSuccess: async ({ gameId }) => {
      if (view) {
        toast.success(view.toast);
      }
      await Promise.all([refresh(), utils.games.invalidate()]);
      router.push(gameHomeHref(gameId));
    },
    onError: (error) => {
      toast.error(error.message);
      void refresh();
    },
  });

  if (!view) {
    return null;
  }
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (accept.isPending && !next) {
          return;
        }
        onOpenChange(next);
      }}
    >
      <ResponsiveDialogContent
        showCloseButton={false}
        className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[460px]"
      >
        <ResponsiveDialogHeader className="px-[22px] pb-0 pt-3 text-start group-data-[vaul-drawer-direction=bottom]/drawer-content:text-start md:pt-[22px]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <ResponsiveDialogTitle className="font-expanded text-[30px] leading-none">
                {view.title}
              </ResponsiveDialogTitle>
              <ResponsiveDialogDescription className="text-meta text-muted-foreground mt-2 leading-normal">
                {view.description}
              </ResponsiveDialogDescription>
            </div>
            <ResponsiveDialogClose asChild>
              <button
                type="button"
                aria-label={m.common.close}
                disabled={accept.isPending}
                className="border-rule text-ink focus-visible:ring-ring/50 flex size-10 shrink-0 items-center justify-center rounded-md border outline-none focus-visible:ring-[3px]"
              >
                <X aria-hidden="true" className="size-[18px]" />
              </button>
            </ResponsiveDialogClose>
          </div>
        </ResponsiveDialogHeader>
        <PostedAcceptPanel
          view={view}
          teamId={teamId}
          pending={accept.isPending}
          onTeam={setPicked}
          onConfirm={() => {
            if (teamId) {
              accept.mutate({ challengeId, teamId });
            }
          }}
        />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
