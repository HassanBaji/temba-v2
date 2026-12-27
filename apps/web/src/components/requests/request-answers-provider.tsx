"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

import { messagesFor } from "@repo/i18n/messages";
import {
  createRequestAnswerQueue,
  hasUnsentAnswer,
  requestDoor,
  requestRows,
  requestTouches,
  type AnsweredRequests,
  type RequestRow,
} from "@repo/domain/request-answers";
import {
  waitingRequestCard,
  type RequestDecision,
  type SeatOutcome,
  type WaitingRequest,
} from "@repo/domain/waiting-requests";
import { useLocale } from "~/components/locale-provider";
import { api } from "~/trpc/react";

type Utils = ReturnType<typeof api.useUtils>;

type RequestAnswersValue = {
  isLoading: boolean;
  error: { message: string } | null;
  refetch: () => void;
  rows: RequestRow[];
  answer: (request: WaitingRequest, decision: RequestDecision) => void;
  approveMany: (requests: readonly WaitingRequest[]) => void;
};

const RequestAnswersContext = createContext<RequestAnswersValue | null>(null);

/** An answer still has to arrive when the page is left while it is on its way. */
const OUTLIVES_PAGE = { context: { keepalive: true } };

async function sendAnswer(
  utils: Utils,
  request: WaitingRequest,
  decision: RequestDecision,
): Promise<SeatOutcome> {
  const input = { requestId: request.id };
  switch (requestDoor(request, decision)) {
    case "approveLevelRange": {
      const result = await utils.client.games.approveLevelRangeRequest.mutate(
        input,
        OUTLIVES_PAGE,
      );
      return result.seated;
    }
    case "rejectLevelRange":
      await utils.client.games.rejectLevelRangeRequest.mutate(
        input,
        OUTLIVES_PAGE,
      );
      return null;
    case "approveGameJoin": {
      const result = await utils.client.games.approveJoinRequest.mutate(
        input,
        OUTLIVES_PAGE,
      );
      return result.seated;
    }
    case "rejectGameJoin":
      await utils.client.games.rejectJoinRequest.mutate(input, OUTLIVES_PAGE);
      return null;
    case "approveJoin": {
      const result = await utils.client.groups.approveJoinRequest.mutate(
        input,
        OUTLIVES_PAGE,
      );
      return result.heldSeat;
    }
    case "rejectJoin":
      await utils.client.groups.rejectJoinRequest.mutate(
        { ...input, block: false },
        OUTLIVES_PAGE,
      );
      return null;
  }
}

function refreshAfterAnswer(utils: Utils, request: WaitingRequest) {
  const { gameId, groupId } = requestTouches(request);
  return Promise.all([
    utils.notifications.waitingRequests.invalidate(),
    utils.notifications.unreadCount.invalidate(),
    ...(gameId
      ? [
          utils.games.byId.invalidate({ id: gameId }),
          utils.users.home.invalidate(),
        ]
      : []),
    ...(groupId
      ? [
          utils.groups.byId.invalidate({ id: groupId }),
          utils.groups.listJoinRequests.invalidate({ groupId }),
          utils.groups.mine.invalidate(),
        ]
      : []),
  ]);
}

/**
 * Answers to waiting requests, shared by every screen that shows one. An
 * answer is sent as it is given, and the browser asks before the page closes
 * while one is not confirmed (ADR-0128).
 */
export function RequestAnswersProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const utils = api.useUtils();
  const waiting = api.notifications.waitingRequests.useQuery();
  const [answered, setAnswered] = useState<AnsweredRequests>(() => new Map());

  const latest = useRef({ locale, utils });
  latest.current = { locale, utils };

  const [queue] = useState(() =>
    createRequestAnswerQueue({
      send: (request, decision) =>
        sendAnswer(latest.current.utils, request, decision),
      refresh: (request) => refreshAfterAnswer(latest.current.utils, request),
      onChange: setAnswered,
      onFailed: (request, failure) => {
        const { locale: current } = latest.current;
        const m = messagesFor(current).requests;
        const { name } = waitingRequestCard(request, current);
        toast.error(
          failure === "unreachable" ? m.unsent(name) : m.failed(name),
        );
      },
      setTimer: (run, ms) => setTimeout(run, ms),
      now: Date.now,
    }),
  );

  const unsent = hasUnsentAnswer(answered);
  useEffect(() => {
    if (!unsent) {
      return;
    }
    const askBeforeClosing = (event: BeforeUnloadEvent) =>
      event.preventDefault();
    window.addEventListener("beforeunload", askBeforeClosing);
    return () => window.removeEventListener("beforeunload", askBeforeClosing);
  }, [unsent]);

  const { data, isLoading, error, refetch } = waiting;
  const value = useMemo<RequestAnswersValue>(
    () => ({
      isLoading,
      error,
      refetch: () => void refetch(),
      rows: requestRows(data ?? [], answered),
      answer: (request, decision) => queue.answer([request], decision),
      approveMany: (requests) => queue.answer(requests, "approve"),
    }),
    [data, isLoading, error, refetch, answered, queue],
  );

  return (
    <RequestAnswersContext.Provider value={value}>
      {children}
    </RequestAnswersContext.Provider>
  );
}

export function useRequestAnswers() {
  const value = useContext(RequestAnswersContext);
  if (!value) {
    throw new Error("useRequestAnswers needs a RequestAnswersProvider");
  }
  return value;
}
