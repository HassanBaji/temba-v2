"use client";

import { markName } from "@repo/domain/marks";
import { SPORTS, type Sport } from "@repo/domain/sport";
import { isTierBand, tierBandLabel } from "@repo/domain/tier-bands";

import { formatAgo, formatDateTime, formatDay } from "~/lib/admin/format";
import { PLAYER_STATUS_LABELS, SPORT_NAMES } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { ActivityFeed } from "./activity-feed";
import { AdminTable, wholeList } from "./admin-table";
import { GamesTable, useGamesTableState } from "./games-table";
import {
  Facts,
  PageHeader,
  Panel,
  PanelSkeleton,
  Section,
  TextLink,
} from "./layout-parts";
import { PhoneNumber, SetRatingAction, SuspendAction } from "./player-actions";
import { QueryState } from "./query-state";
import { RatingChart } from "./rating-chart";
import { useAdminParams } from "./use-admin-params";

type Player = RouterOutputs["admin"]["player"];

const FOOTBALL_FIRST = [...SPORTS].reverse();

export function PlayerPage({ id }: { id: string }) {
  const { href } = useAdminParams();
  const query = api.admin.player.useQuery({ id });
  return (
    <QueryState
      query={query}
      backHref={href("/admin/players")}
      backLabel="Back to Players"
    >
      {(player) => <PlayerDetail player={player} />}
    </QueryState>
  );
}

function PlayerDetail({ player }: { player: Player }) {
  const { sport, href } = useAdminParams();
  const games = useGamesTableState("games_");
  const sports = sport ? [sport] : FOOTBALL_FIRST;
  const inView = <Row extends { sport: Sport }>(rows: Row[]) =>
    sport ? rows.filter((row) => row.sport === sport) : rows;
  const groups = inView(player.groups);
  const teams = inView(player.teams);
  return (
    <>
      <PageHeader
        title={player.name}
        status={PLAYER_STATUS_LABELS[player.status]}
        detail={
          player.suspendedAt
            ? `Suspended ${formatDateTime(player.suspendedAt)}`
            : undefined
        }
        actions={<SuspendAction player={player} />}
      />
      <Panel>
        <Facts
          facts={[
            { label: "Phone", value: <PhoneNumber player={player} /> },
            { label: "Email", value: player.email ?? "–" },
            { label: "Joined", value: formatDay(player.joinedAt) },
            {
              label: "Last active",
              value: (
                <span title={formatDateTime(player.lastActiveAt)}>
                  {formatAgo(player.lastActiveAt)}
                </span>
              ),
            },
            {
              label: "Plays",
              value:
                player.sports?.map((item) => SPORT_NAMES[item]).join(", ") ??
                "Not said",
            },
            { label: "Home area", value: player.homeArea ?? "–" },
            {
              label: "Last opened Temba",
              value: formatAgo(player.lastOpenedAt),
            },
            { label: "Last played", value: formatAgo(player.lastPlayedAt) },
          ]}
        />
        <div
          className={
            sports.length === 2 ? "divide-rule grid grid-cols-2 divide-x" : ""
          }
        >
          {sports.map((item) => (
            <Rating key={item} player={player} sport={item} />
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-6">
        <Section
          title="Groups"
          detail="Group ratings belong to the Group's admin and are read only here."
        >
          <AdminTable
            label="Groups"
            query={wholeList(groups)}
            empty={{ title: "In no Group" }}
            columns={[
              {
                label: "Group",
                className: "max-w-44 truncate",
                cell: (row) => (
                  <TextLink href={href(`/admin/groups/${row.id}`)}>
                    {row.name}
                  </TextLink>
                ),
              },
              {
                label: "Role",
                className: "text-muted-foreground capitalize",
                cell: (row) => row.role,
              },
              {
                label: "Group rating",
                cell: (row) => (
                  <TierText points={row.tierPoints} band={row.tierBand} />
                ),
              },
              {
                label: "Joined",
                className: "whitespace-nowrap",
                cell: (row) => formatDay(row.joinedAt),
              },
            ]}
          />
        </Section>
        <div>
          <Section title="Teams">
            <AdminTable
              label="Teams"
              query={wholeList(teams)}
              empty={{ title: "In no Team" }}
              columns={[
                {
                  label: "Team",
                  className: "max-w-44 truncate",
                  cell: (row) =>
                    row.sport === "football" ? (
                      <TextLink href={href(`/admin/teams/${row.id}`)}>
                        {row.name}
                      </TextLink>
                    ) : (
                      row.name
                    ),
                },
                {
                  label: "Role",
                  className: "text-muted-foreground",
                  cell: (row) => (row.isCaptain ? "Captain" : "Player"),
                },
              ]}
            />
          </Section>
          <Marks player={player} sports={sports} />
        </div>
      </div>

      <Section title="Match history">
        <GamesTable
          filters={{ sport, userId: player.id }}
          state={games}
          empty={{ title: "No Games yet" }}
        />
      </Section>

      <Section title="Activity">
        <ActivityFeed
          filters={{ sport, userId: player.id }}
          empty={{ title: "Nothing recorded yet" }}
        />
      </Section>
    </>
  );
}

export function TierText({
  points,
  band,
}: {
  points: number | null;
  band: string | null;
}) {
  return points === null ? (
    <span className="text-muted-foreground">–</span>
  ) : (
    <>
      {points}
      {isTierBand(band) ? (
        <span className="text-muted-foreground">
          {" "}
          {tierBandLabel(band, "en")}
        </span>
      ) : null}
    </>
  );
}

function Rating({ player, sport }: { player: Player; sport: Sport }) {
  const rating = player.ratings[sport];
  const games = sport === "football" ? player.footballGames : player.padelGames;
  const history = api.admin.playerRatingHistory.useQuery({
    id: player.id,
    sport,
  });
  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-meta text-muted-foreground">
            {sport === "football" ? "Football OVR" : "Padel Level"}
          </p>
          <p className="text-display font-expanded font-bold">
            {rating?.text ?? "–"}
          </p>
          <p className="text-eyebrow text-muted-foreground">
            {games} {games === 1 ? "Game" : "Games"} played
            {rating?.lastRatedAt
              ? `, last rated ${formatDay(rating.lastRatedAt)}`
              : null}
          </p>
        </div>
        <SetRatingAction player={player} sport={sport} />
      </div>
      <div className="mt-5">
        <QueryState
          query={history}
          skeleton={<PanelSkeleton className="h-36" />}
        >
          {(changes) =>
            changes.length === 0 ? (
              <p className="text-meta text-muted-foreground">
                No rating change yet.
              </p>
            ) : (
              <RatingChart sport={sport} changes={changes} />
            )
          }
        </QueryState>
      </div>
    </div>
  );
}

function Marks({ player, sports }: { player: Player; sports: Sport[] }) {
  return (
    <Section title="Marks" detail="Given by other players, each sport apart.">
      <Panel>
        {sports.map((sport) => (
          <div key={sport} className="text-meta flex gap-4 px-5 py-3">
            <span className="text-muted-foreground w-16 shrink-0">
              {SPORT_NAMES[sport]}
            </span>
            <p>
              {player.marks[sport].length === 0
                ? "None"
                : player.marks[sport]
                    .map(
                      ({ kind, count }) => `${markName(kind, "en")} ${count}`,
                    )
                    .join(", ")}
            </p>
          </div>
        ))}
      </Panel>
    </Section>
  );
}
