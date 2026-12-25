"use client";

import { toast } from "sonner";

import { FootballInfoRows } from "~/components/games/football-info-rows";
import { GameJoinNotice } from "~/components/games/game-join-notice";
import { PublicGameDoorPanel } from "~/components/games/public-game-door";
import { useRequestAnswers } from "~/components/requests/request-answers-provider";
import {
  isRequestFromPublic,
  RequestList,
  RequestRowItem,
  RequestsFootnote,
  RequestStandingLine,
} from "~/components/requests/request-card";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { publicGameSettingsRows } from "@repo/domain/game-audience";
import { joinApprovalNotice } from "@repo/domain/game-join-settings";
import {
  gameRequestsVisible,
  playerJoinStandings,
} from "@repo/domain/game-requests";
import { levelRangeRequestCard } from "@repo/domain/level-range-request";
import { requestsQueueHeading } from "@repo/domain/seat-hold-request";
import { useLocale, useMessages } from "~/components/locale-provider";
import { toastGlobalFormError } from "~/lib/form-mutation-error";
import { api } from "~/trpc/react";
import type { TournamentDetails } from "@repo/domain/tournament-details";
import {
  gameRequestRows,
  waitingQueueCounts,
  waitingRequestsOf,
} from "@repo/domain/request-answers";
import { isSeatRequest } from "@repo/domain/waiting-requests";

/** The Game fields the player's Level card, their join standing and the Requests queue read. */
type GameDetail = Pick<
  TournamentDetails,
  | "id"
  | "isOrganizer"
  | "sport"
  | "levelMinTenths"
  | "levelMaxTenths"
  | "viewerLevelTenths"
  | "canRequestLevelRange"
  | "levelRangeRequest"
  | "cancelledAt"
  | "registrationStatus"
  | "isRegistered"
  | "isWaitlisted"
  | "canRegister"
  | "canWaitlist"
  | "requiresApproval"
  | "isHidden"
  | "viewerNeedsApproval"
  | "joinRequest"
  | "isPublic"
  | "groupId"
  | "publicDoor"
  | "pendingLevelRangeRequests"
  | "pendingJoinRequests"
  | "newPlayersAsk"
>;

export function GameLevelRangePanel({ game }: { game: GameDetail }) {
  const locale = useLocale();
  const m = useMessages();
  const utils = api.useUtils();
  const requestLevelRange = api.games.requestLevelRange.useMutation({
    onSuccess: async () => {
      toast.success(m.level.request.sent);
      await utils.games.byId.invalidate({ id: game.id });
    },
    onError: (error) => {
      toastGlobalFormError(error);
    },
  });
  const requestCard = levelRangeRequestCard(game, locale);
  const { rows } = useRequestAnswers();
  const gameRows = gameRequestRows(rows, game.id);
  const standings = playerJoinStandings(
    game,
    new Set(gameRows.map((row) => row.request.id)),
    locale,
  );
  const showQueue = gameRequestsVisible(game) || gameRows.length > 0;
  const waitingCounts = waitingQueueCounts(gameRows);
  const queueCounts = {
    ...waitingCounts,
    levelRange: waitingCounts.levelRange + standings.length,
  };
  const queueHeading = requestsQueueHeading(queueCounts, locale);
  const first = gameRows[0]?.request;
  const groupName = first && isSeatRequest(first) ? first.game.groupName : null;

  const showJoinNotice = joinApprovalNotice(game, locale) != null;
  const door = game.publicDoor ?? null;
  const seatHeldFromPublic =
    waitingRequestsOf(gameRows).some(isRequestFromPublic);
  const publicSettings =
    game.isOrganizer && !game.cancelledAt
      ? publicGameSettingsRows(game, queueCounts.seatHolds, locale)
      : [];

  if (
    !requestCard &&
    !showQueue &&
    !showJoinNotice &&
    !door &&
    publicSettings.length === 0
  ) {
    return null;
  }

  return (
    <div className="space-y-6">
      {door ? (
        <PublicGameDoorPanel
          gameId={game.id}
          door={door}
          registrationStatus={game.registrationStatus}
        />
      ) : null}
      {showJoinNotice ? <GameJoinNotice gameId={game.id} game={game} /> : null}
      {requestCard ? (
        <Card variant="outlined" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-title font-medium">{requestCard.title}</h3>
            {requestCard.badge === "Pending" ? (
              <Badge variant="warning">{m.level.request.pending}</Badge>
            ) : null}
            {requestCard.badge === "Rejected" ? (
              <Badge variant="destructive">{m.level.request.rejected}</Badge>
            ) : null}
          </div>
          <p className="text-body text-muted-foreground">{requestCard.copy}</p>
          {requestCard.actionLabel ? (
            <Button
              type="button"
              disabled={
                requestLevelRange.isPending || !requestCard.actionEnabled
              }
              onClick={() => requestLevelRange.mutate({ gameId: game.id })}
            >
              {requestLevelRange.isPending
                ? m.webGame.levelRange.requesting
                : requestCard.actionLabel}
            </Button>
          ) : null}
        </Card>
      ) : null}

      {showQueue ? (
        <section
          className="space-y-2.5"
          aria-labelledby="game-requests-heading"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="game-requests-heading"
              className="text-h2 font-bold tracking-[-0.02em]"
            >
              {m.game.requests.title}
            </h2>
            <p className="text-meta text-muted-foreground">{queueHeading}</p>
          </div>
          {gameRows.length + standings.length > 0 ? (
            <>
              <RequestList>
                {gameRows.map((row) => (
                  <RequestRowItem key={row.request.id} row={row} />
                ))}
                {standings.map((standing) => (
                  <RequestStandingLine key={standing.id} standing={standing} />
                ))}
              </RequestList>
              {seatHeldFromPublic ? (
                <RequestsFootnote>
                  {m.publicGames.requests.approveNote}
                </RequestsFootnote>
              ) : null}
              <RequestsFootnote>
                {!game.isOrganizer
                  ? m.requests.playersNote
                  : groupName
                    ? m.requests.gameNote(groupName)
                    : m.requests.gamesNote}
              </RequestsFootnote>
            </>
          ) : null}
        </section>
      ) : null}

      {publicSettings.length > 0 ? (
        <div data-slot="game-public-settings">
          <FootballInfoRows rows={publicSettings} />
        </div>
      ) : null}
    </div>
  );
}
