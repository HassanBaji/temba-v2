"use client";

import { Hatch } from "~/components/ui/hatch";
import {
  formatDateTime,
  formatDay,
  formatScore,
  formatTime,
} from "~/lib/admin/format";
import {
  formatName,
  GAME_STATUS_LABELS,
  gameTitle,
  SPORT_NAMES,
} from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable, wholeList } from "./admin-table";
import { CloseGameAction, CorrectScoreAction } from "./game-actions";
import {
  Facts,
  PageHeader,
  Panel,
  Seats,
  Section,
  TextLink,
} from "./layout-parts";
import { QueryState } from "./query-state";
import { useAdminParams } from "./use-admin-params";

type Game = RouterOutputs["admin"]["game"];
type Match = Game["matches"][number];

const MATCH_STATUS_LABELS: Record<string, string> = {
  pending: "Waiting for a score",
  in_progress: "Under way",
  completed: "Final",
  cancelled: "Cancelled",
};

const SCORE_SOURCES = {
  player: "Entered",
  admin: "Corrected by an Admin",
  before_tracking: "Entered before tracking began",
};

export function GamePage({ id }: { id: string }) {
  const { href } = useAdminParams();
  const query = api.admin.game.useQuery({ id });
  return (
    <QueryState
      query={query}
      backHref={href("/admin/games")}
      backLabel="Back to Games"
    >
      {(game) => <GameDetail game={game} />}
    </QueryState>
  );
}

function when(game: Game) {
  const start = formatDateTime(game.windowStart);
  return game.windowEnd ? `${start} to ${formatTime(game.windowEnd)}` : start;
}

function matchStatus(match: Match) {
  if (match.notFinishedAt) {
    return "Not finished";
  }
  return match.status !== "completed" &&
    match.status !== "cancelled" &&
    match.sets.length > 0
    ? "Waiting to be confirmed"
    : (MATCH_STATUS_LABELS[match.status ?? "pending"] ?? "–");
}

function GameDetail({ game }: { game: Game }) {
  const { href } = useAdminParams();
  const empty = Math.max(0, (game.playersAllowed ?? 0) - game.players.length);
  const sideOf = new Map(
    game.matches.map((match) => [match.id, `${match.side1} v ${match.side2}`]),
  );
  return (
    <>
      <PageHeader
        title={gameTitle(game)}
        status={GAME_STATUS_LABELS[game.status]}
        detail={
          game.cancelledAt
            ? `Cancelled ${formatDateTime(game.cancelledAt)}`
            : game.playedWithoutScoreAt
              ? `Closed without a score ${formatDateTime(game.playedWithoutScoreAt)}`
              : undefined
        }
        actions={<CloseGameAction game={game} />}
      />
      <Panel>
        <Facts
          facts={[
            { label: "When", value: when(game) },
            {
              label: "Venue",
              value: (
                <TextLink href={href(`/admin/venues/${game.venue.id}`)}>
                  {game.venue.name}
                </TextLink>
              ),
            },
            {
              label: "Organizer",
              value: (
                <TextLink href={href(`/admin/players/${game.organizer.id}`)}>
                  {game.organizer.name}
                </TextLink>
              ),
            },
            {
              label: "Group",
              value: game.group ? (
                <TextLink href={href(`/admin/groups/${game.group.id}`)}>
                  {game.group.name}
                </TextLink>
              ) : (
                "–"
              ),
            },
            {
              label: "Format",
              value: `${SPORT_NAMES[game.sport]}, ${formatName(game)}`,
            },
            {
              label: "Players",
              value: (
                <Seats
                  taken={game.players.length}
                  total={game.playersAllowed}
                />
              ),
            },
            { label: "On the waitlist", value: game.waiting },
            {
              label: "Counts for ratings",
              value: `${game.rated ? "Yes" : "No"}${game.isPublic ? ", open to everyone" : ""}`,
            },
          ]}
        />
      </Panel>

      <Section title="Matches">
        <AdminTable
          label="Matches"
          query={wholeList(game.matches)}
          empty={{
            title: "No Match yet",
            description: "Matches appear once the sides or the draw are set.",
          }}
          columns={[
            ...(game.format === "friendly_game"
              ? []
              : [
                  {
                    label: "Round",
                    className: "text-muted-foreground whitespace-nowrap",
                    cell: (match: Match) =>
                      match.knockoutRound
                        ? `Knockout ${match.knockoutRound}`
                        : (match.roundNumber ?? "–"),
                  },
                ]),
            {
              label: "Side 1",
              cell: (match) => match.side1,
            },
            {
              label: "Score",
              className: "whitespace-nowrap font-semibold",
              cell: (match) =>
                match.sets.length > 0 ? (
                  formatScore(match.sets)
                ) : (
                  <>
                    <Hatch className="rounded-xs block h-5 w-14" />
                    <span className="sr-only">No score yet</span>
                  </>
                ),
            },
            {
              label: "Side 2",
              cell: (match) => match.side2,
            },
            {
              label: "Status",
              className: "text-muted-foreground",
              cell: matchStatus,
            },
            {
              label: "Action",
              align: "end",
              cell: (match) => <CorrectScoreAction game={game} match={match} />,
            },
          ]}
        />
      </Section>

      {game.standings.map((standing, index) => (
        <Section
          key={index}
          title={standing.title ?? "Standings"}
          detail={
            game.status === "final"
              ? undefined
              : "As they stand before the end."
          }
        >
          <AdminTable
            label={standing.title ?? "Standings"}
            query={wholeList(standing.rows)}
            empty={{ title: "No one is placed yet" }}
            columns={[
              {
                label: "Place",
                className: "w-16 font-semibold",
                cell: (row) => row.place ?? "–",
              },
              { label: "Name", cell: (row) => row.name },
              ...(
                [
                  ["Played", "played"],
                  ["Won", "won"],
                  ["Drawn", "drawn"],
                  ["Lost", "lost"],
                  ["Points", "points"],
                ] as const
              ).map(([label, key]) => ({
                label,
                align: "end" as const,
                cell: (row: (typeof standing.rows)[number]) => row[key] ?? "–",
              })),
            ]}
          />
        </Section>
      ))}

      <div className="grid grid-cols-2 gap-6">
        <Section title="Players">
          <AdminTable
            label="Players"
            query={wholeList([
              ...game.players.map((seat) => ({ ...seat, empty: false })),
              ...Array.from({ length: empty }, (_, index) => ({
                id: `empty-${index}`,
                name: "",
                side: null,
                joinedAt: null,
                empty: true,
              })),
            ])}
            empty={{ title: "No one has joined" }}
            columns={[
              {
                label: "Name",
                cell: (seat) =>
                  seat.empty ? (
                    <>
                      <Hatch className="rounded-xs block h-5 w-32" />
                      <span className="sr-only">Empty seat</span>
                    </>
                  ) : (
                    <TextLink href={href(`/admin/players/${seat.id}`)}>
                      {seat.name}
                    </TextLink>
                  ),
              },
              {
                label: "Side",
                className: "text-muted-foreground max-w-44 truncate",
                cell: (seat) => seat.side ?? "–",
              },
              {
                label: "Joined",
                className: "text-muted-foreground whitespace-nowrap",
                cell: (seat) => formatDateTime(seat.joinedAt),
              },
            ]}
          />
        </Section>
        <Section
          title="Score history"
          detail={
            game.scoreHistorySince
              ? `Every score these Matches held since ${formatDay(game.scoreHistorySince)}.`
              : undefined
          }
        >
          <AdminTable
            label="Score history"
            query={wholeList(game.scoreHistory)}
            empty={{ title: "No score entered yet" }}
            columns={[
              {
                label: "Time",
                className: "text-muted-foreground whitespace-nowrap",
                cell: (entry) => formatDateTime(entry.createdAt),
              },
              {
                label: "Score",
                className: "font-semibold",
                cell: (entry) => (
                  <>
                    <span className="whitespace-nowrap">
                      {formatScore(entry.sets)}
                    </span>
                    {game.matches.length > 1 ? (
                      <span className="text-eyebrow text-muted-foreground block font-normal">
                        {sideOf.get(entry.matchId)}
                      </span>
                    ) : null}
                  </>
                ),
              },
              {
                label: "By",
                cell: (entry) => (
                  <>
                    {entry.enteredById && entry.enteredByName ? (
                      <TextLink
                        href={href(`/admin/players/${entry.enteredById}`)}
                      >
                        {entry.enteredByName}
                      </TextLink>
                    ) : (
                      "Not recorded"
                    )}
                    <span className="text-eyebrow text-muted-foreground block">
                      {SCORE_SOURCES[entry.source]}
                    </span>
                  </>
                ),
              },
            ]}
          />
        </Section>
      </div>
    </>
  );
}
