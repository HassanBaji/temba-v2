"use client";

import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { groupHomeHref } from "~/lib/dashboard-paths";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { api } from "~/trpc/react";
import {
  publicGameDoorCopy,
  publicGameJoinToast,
  type PublicGameDoor,
} from "@repo/domain/game-audience";

/**
 * A Group's Game shown in Public, as a viewer who is not a member finds it
 * (ADR-0122): the Group it belongs to, and the two ways in. Once they have
 * asked, the request waits here and can be withdrawn.
 */
export function PublicGameDoorPanel({
  gameId,
  door,
  registrationStatus,
}: {
  gameId: string;
  door: PublicGameDoor;
  registrationStatus: string;
}) {
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const doorCopy = m.publicGames.door;
  const copy = publicGameDoorCopy(door, { registrationStatus }, locale);
  const groupName = door.group.name ?? m.group.untitled;

  function refresh() {
    return Promise.all([
      utils.games.invalidate(),
      utils.groups.invalidate(),
      utils.users.home.invalidate(),
    ]);
  }

  const join = api.games.joinGroupFromPublicGame.useMutation({
    onSuccess: async (result, variables) => {
      toast.success(publicGameJoinToast(result, variables.takeSeat, locale));
      await refresh();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await utils.games.byId.invalidate({ id: gameId });
    },
  });
  const withdraw = api.groups.withdrawJoinRequest.useMutation({
    onSuccess: async () => {
      toast.success(doorCopy.toast.withdrawn);
      await refresh();
    },
    onError: async (error) => {
      toastGlobalFormError(error);
      await utils.games.byId.invalidate({ id: gameId });
    },
  });
  const request = copy.requested ? door.request : null;
  const joiningWithSeat = join.isPending && join.variables.takeSeat;
  const joiningOnly = join.isPending && !join.variables.takeSeat;

  return (
    <section
      data-slot="public-game-door"
      data-status={door.status}
      aria-label={groupName}
      className="space-y-3"
    >
      {copy.requested ? (
        <div
          role="status"
          data-slot="public-game-door-requested"
          className="border-rule hatch rounded-xl border p-5"
        >
          <p className="font-semibold">{copy.requested.title}</p>
          <p className="text-muted-foreground text-meta mt-1">
            {copy.requested.line}
          </p>
        </div>
      ) : null}

      <div className="border-rule bg-paper divide-rule divide-y overflow-hidden rounded-xl border">
        <Link
          href={groupHomeHref(door.group.id)}
          aria-label={doorCopy.openGroup(groupName)}
          className="hover:bg-wash focus-visible:ring-ring/50 flex min-h-11 items-center gap-3 px-5 py-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
        >
          <span
            aria-hidden="true"
            className="border-rule inline-flex size-11 shrink-0 items-center justify-center rounded-lg border"
          >
            <Users className="size-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span dir="auto" className="text-lead block truncate font-semibold">
              {groupName}
            </span>
            <span className="text-muted-foreground text-meta mt-0.5 block">
              {m.publicGames.group.members(door.group.memberCount)}
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="text-muted-foreground size-[18px] shrink-0 rtl:-scale-x-100"
          />
        </Link>
        <p className="text-muted-foreground text-meta px-5 py-4">{copy.note}</p>
      </div>

      <div className="flex flex-col gap-2">
        {copy.joinAndPlay ? (
          <Button
            type="button"
            size="lg"
            className="w-full font-semibold"
            pending={joiningWithSeat}
            pendingLabel={doorCopy.joining}
            disabled={join.isPending}
            onClick={() => join.mutate({ gameId, takeSeat: true })}
          >
            {copy.joinAndPlay}
          </Button>
        ) : null}
        {copy.joinOnly ? (
          <Button
            type="button"
            size="lg"
            variant={copy.joinAndPlay ? "outline" : "default"}
            className="w-full"
            pending={joiningOnly}
            pendingLabel={doorCopy.joining}
            disabled={join.isPending}
            onClick={() => join.mutate({ gameId, takeSeat: false })}
          >
            {copy.joinOnly}
          </Button>
        ) : null}
        {copy.requested && request ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="w-full"
            pending={withdraw.isPending}
            pendingLabel={doorCopy.withdrawing}
            onClick={() => withdraw.mutate({ requestId: request.id })}
          >
            {copy.requested.withdraw}
          </Button>
        ) : null}
        {copy.footnote ? (
          <p className="text-muted-foreground text-eyebrow text-center">
            {copy.footnote}
          </p>
        ) : null}
      </div>
    </section>
  );
}
