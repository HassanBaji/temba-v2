"use client";

import { toast } from "sonner";

import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import {
  joinApprovalNotice,
  type JoinApprovalNoticeInput,
} from "@repo/domain/game-join-settings";
import { api } from "~/trpc/react";

/**
 * Where the viewer stands on a Game that requires approval or is hidden
 * (ADR-0121): their request waits and can be withdrawn, it was declined,
 * joining asks an Organizer first, or the Game is invite only.
 */
export function GameJoinNotice({
  gameId,
  game,
}: {
  gameId: string;
  game: JoinApprovalNoticeInput;
}) {
  const locale = useLocale();
  const m = useMessages();
  const utils = api.useUtils();
  const withdraw = api.games.withdrawJoinRequest.useMutation({
    onSuccess: async () => {
      toast.success(m.game.joinApproval.withdrawn);
      await Promise.all([
        utils.games.byId.invalidate({ id: gameId }),
        utils.games.listMyGames.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        utils.games.previewInviteLink.invalidate(),
        utils.groups.byId.invalidate(),
        utils.users.home.invalidate(),
      ]);
    },
    onError: (error) => {
      toastGlobalFormError(error);
    },
  });
  const notice = joinApprovalNotice(game, locale);
  if (!notice) {
    return null;
  }
  if (notice.state !== "pending") {
    return (
      <p
        role="note"
        data-slot="game-join-notice"
        data-state={notice.state}
        className="text-meta text-muted-foreground"
      >
        {notice.body}
      </p>
    );
  }
  return (
    <Card
      variant="outlined"
      data-slot="game-join-notice"
      data-state={notice.state}
      className="space-y-3"
    >
      <div>
        {notice.title ? (
          <h3 className="text-title font-medium">{notice.title}</h3>
        ) : null}
        <p className="text-body text-muted-foreground">{notice.body}</p>
      </div>
      {notice.canWithdraw ? (
        <Button
          type="button"
          variant="outline"
          pending={withdraw.isPending}
          onClick={() => withdraw.mutate({ gameId })}
        >
          {m.game.joinApproval.withdraw}
        </Button>
      ) : null}
    </Card>
  );
}
