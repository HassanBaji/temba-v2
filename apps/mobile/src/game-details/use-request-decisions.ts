import type {
  OrganizerRequest,
  OrganizerRequestKind,
} from "@repo/domain/game-requests";

import { useMessages } from "../i18n/locale-provider";
import { useToast } from "../primitives/toast";
import { api } from "../trpc/react";

export type RequestDecisions = {
  decidingRequestId: string | null;
  onApprove: (request: OrganizerRequest) => void;
  onReject: (request: OrganizerRequest) => void;
};

/** Approve and Decline on the Game's Requests queue: a Seat hold goes to the Group, a Level range request and a Game join request to the Game. */
export function useRequestDecisions({
  refresh,
}: {
  refresh: () => Promise<unknown>;
}): RequestDecisions {
  const m = useMessages();
  const toast = useToast();
  const copy = m.mobileGameDetails;
  const failure = (error: { message: string }) => toast.show(error.message);
  const approveLevel = api.games.approveLevelRangeRequest.useMutation({
    onSuccess: () => toast.show(copy.toast.requestApproved),
    onError: failure,
    onSettled: refresh,
  });
  const rejectLevel = api.games.rejectLevelRangeRequest.useMutation({
    onSuccess: () => toast.show(copy.toast.requestRejected),
    onError: failure,
    onSettled: refresh,
  });
  const approveSeatHold = api.groups.approveJoinRequest.useMutation({
    onSuccess: () => toast.show(copy.toast.requestApproved),
    onError: failure,
    onSettled: refresh,
  });
  const rejectSeatHold = api.groups.rejectJoinRequest.useMutation({
    onSuccess: () => toast.show(copy.toast.requestRejected),
    onError: failure,
    onSettled: refresh,
  });
  const approveJoin = api.games.approveJoinRequest.useMutation({
    onSuccess: ({ seated }) =>
      toast.show(
        seated === "voting" ? copy.toast.voteSaved : copy.toast.requestApproved,
      ),
    onError: failure,
    onSettled: refresh,
  });
  const rejectJoin = api.games.rejectJoinRequest.useMutation({
    onSuccess: () => toast.show(copy.toast.requestRejected),
    onError: failure,
    onSettled: refresh,
  });
  const doors = {
    level_range: { approve: approveLevel, reject: rejectLevel },
    seat_hold: { approve: approveSeatHold, reject: rejectSeatHold },
    game_join: { approve: approveJoin, reject: rejectJoin },
  } satisfies Record<OrganizerRequestKind, unknown>;
  return {
    decidingRequestId:
      (approveLevel.isPending ? approveLevel.variables?.requestId : null) ??
      (rejectLevel.isPending ? rejectLevel.variables?.requestId : null) ??
      (approveSeatHold.isPending
        ? approveSeatHold.variables?.requestId
        : null) ??
      (rejectSeatHold.isPending ? rejectSeatHold.variables?.requestId : null) ??
      (approveJoin.isPending ? approveJoin.variables?.requestId : null) ??
      (rejectJoin.isPending ? rejectJoin.variables?.requestId : null) ??
      null,
    onApprove: (request) =>
      doors[request.kind].approve.mutate({ requestId: request.id }),
    onReject: (request) =>
      doors[request.kind].reject.mutate({ requestId: request.id }),
  };
}
