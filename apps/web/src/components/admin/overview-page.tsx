"use client";

import type { ReactNode } from "react";

import {
  formatAgo,
  formatDateTime,
  formatDay,
  formatDelta,
  formatNumber,
  formatTime,
  plural,
} from "~/lib/admin/format";
import { gameTitle } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { DailyBars } from "./daily-bars";
import { PageHeader, Panel, Seats, Section, TextLink } from "./layout-parts";
import { QueryState } from "./query-state";
import { useAdminParams } from "./use-admin-params";

type Overview = RouterOutputs["admin"]["overview"];
type Metric = keyof Overview["metrics"];

const METRICS: { key: Metric; label: string; detail: string }[] = [
  {
    key: "activePlayers",
    label: "Active players",
    detail: "Opened Temba or played a Game",
  },
  { key: "signups", label: "New signups", detail: "Accounts made" },
  {
    key: "gamesCreated",
    label: "Games created",
    detail: "By when they were made",
  },
  {
    key: "gamesPlayed",
    label: "Games played",
    detail: "With a result, or closed without one",
  },
  {
    key: "gamesCancelled",
    label: "Games cancelled",
    detail: "By when they were called off",
  },
  { key: "activeGroups", label: "Active groups", detail: "Played a Game" },
];

const PERIODS = [
  { key: "today", label: "Today", against: "yesterday by now" },
  { key: "week", label: "7 days", against: "the 7 before" },
  { key: "month", label: "30 days", against: "the 30 before" },
] as const;

export function OverviewPage() {
  const { sport } = useAdminParams();
  const query = api.admin.overview.useQuery(
    { sport },
    { refetchInterval: 60_000 },
  );
  return (
    <>
      <PageHeader
        title="Overview"
        detail={
          query.data ? `As of ${formatTime(query.data.asOf)}` : "Loading…"
        }
      />
      <QueryState query={query}>
        {(overview) => (
          <>
            <Metrics overview={overview} />
            <Trend overview={overview} />
            <Attention attention={overview.attention} />
          </>
        )}
      </QueryState>
    </>
  );
}

function opensNote(since: Date | null) {
  return since
    ? `App opens count from ${formatDay(since)}. Active players before that day come from played Games alone.`
    : "App opens are not tracked yet, so active players come from played Games alone.";
}

function Metrics({ overview }: { overview: Overview }) {
  return (
    <Panel>
      <table className="w-full">
        <thead>
          <tr className="border-rule text-meta text-muted-foreground border-b">
            <td className="px-5 py-2.5" />
            {PERIODS.map(({ key, label, against }) => (
              <th
                key={key}
                scope="col"
                className="border-rule w-[24%] border-s px-5 py-2.5 text-start font-normal"
              >
                <span className="text-ink font-semibold">{label}</span> against{" "}
                {against}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-rule divide-y">
          {METRICS.map(({ key, label, detail }) => (
            <tr key={key}>
              <th scope="row" className="px-5 py-3 text-start font-normal">
                <span className="text-body block font-semibold">{label}</span>
                <span className="text-eyebrow text-muted-foreground block">
                  {detail}
                </span>
              </th>
              {PERIODS.map((period) => {
                const { now, previous } = overview.metrics[key][period.key];
                return (
                  <td
                    key={period.key}
                    className="border-rule border-s px-5 py-3"
                  >
                    <span className="flex items-baseline gap-3">
                      <span className="text-h1 font-expanded min-w-14 font-bold">
                        {formatNumber(now)}
                      </span>
                      <span className="text-meta text-muted-foreground">
                        {formatDelta(now - previous)} from{" "}
                        {formatNumber(previous)}
                      </span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-eyebrow text-muted-foreground px-5 py-2.5">
        {opensNote(overview.opensSince)}
      </p>
    </Panel>
  );
}

function Trend({ overview }: { overview: Overview }) {
  const days = (key: keyof Omit<Overview["trend"][number], "day">) =>
    overview.trend.map((day) => ({ day: day.day, count: day[key] }));
  const since = overview.opensSince;
  return (
    <Section
      title="Last 30 days"
      detail="The hatched bar is today, still under way."
    >
      <div className="border-rule bg-rule grid grid-cols-2 gap-px overflow-hidden rounded-xl border">
        <DailyBars
          title="Active players"
          detail={
            since ? `App opens from ${formatDay(since)}` : "From Games alone"
          }
          unit={["player", "players"]}
          days={days("activePlayers")}
        />
        <DailyBars
          title="New signups"
          unit={["signup", "signups"]}
          days={days("signups")}
        />
        <DailyBars
          title="Games created"
          unit={["Game", "Games"]}
          days={days("gamesCreated")}
        />
        <DailyBars
          title="Games played"
          unit={["Game", "Games"]}
          days={days("gamesPlayed")}
        />
      </div>
    </Section>
  );
}

function Attention({ attention }: { attention: Overview["attention"] }) {
  const { href } = useAdminParams();
  const games = (rows: Overview["attention"]["unscored"]["rows"]) =>
    rows.map((game) => ({
      id: game.id,
      href: href(`/admin/games/${game.id}`),
      title: gameTitle(game),
      detail: [game.groupName, game.venueName].filter(Boolean).join(", "),
      end: (
        <>
          <span className="block">{formatDateTime(game.windowStart)}</span>
          <Seats taken={game.registered} total={game.playersAllowed} />
        </>
      ),
    }));
  return (
    <Section title="Needs attention">
      <div className="border-rule bg-rule grid grid-cols-2 gap-px overflow-hidden rounded-xl border">
        <AttentionList
          title="No score after 24 hours"
          total={attention.unscored.total}
          all={href("/admin/games", { status: "needs_score" })}
          none="Every Game that ended has its score."
          rows={games(attention.unscored.rows)}
        />
        <AttentionList
          title="Starting within 24 hours with empty seats"
          total={attention.startingSoon.total}
          all={href("/admin/games", { status: "upcoming", dir: "asc" })}
          none="No Game starting soon is short of players."
          rows={games(attention.startingSoon.rows)}
        />
        <AttentionList
          title="Groups with join requests waiting"
          total={attention.joinRequests.total}
          none="No request is waiting."
          rows={attention.joinRequests.rows.map((group) => ({
            id: group.groupId,
            href: href(`/admin/groups/${group.groupId}`),
            title: group.name ?? "Unnamed Group",
            detail: plural(group.waiting, "request"),
            end: `Oldest ${formatAgo(group.oldestAt)}`,
          }))}
        />
        <AttentionList
          title="Groups with no Game for 14 days"
          total={attention.quietGroups.total}
          all={href("/admin/groups", { status: "quiet" })}
          none="Every Group that has played is still playing."
          rows={attention.quietGroups.rows.map((group) => ({
            id: group.groupId,
            href: href(`/admin/groups/${group.groupId}`),
            title: group.name ?? "Unnamed Group",
            detail: group.sport === "football" ? "Football" : "Padel",
            end: `Last Game ${formatDay(group.lastGameAt)}`,
          }))}
        />
      </div>
    </Section>
  );
}

function AttentionList({
  title,
  total,
  all,
  none,
  rows,
}: {
  title: string;
  total: number;
  all?: string;
  none: string;
  rows: {
    id: string;
    href: string;
    title: string;
    detail: string;
    end: ReactNode;
  }[];
}) {
  return (
    <div className="bg-paper">
      <div className="flex items-baseline justify-between gap-4 px-5 pb-2 pt-4">
        <h3 className="text-meta font-semibold">
          <span className="text-title font-expanded me-2 font-bold">
            {formatNumber(total)}
          </span>
          {title}
        </h3>
        {all && total > rows.length ? (
          <TextLink href={all} className="text-meta shrink-0">
            See all
          </TextLink>
        ) : null}
      </div>
      {rows.length === 0 ? (
        <p className="text-meta text-muted-foreground px-5 pb-5">{none}</p>
      ) : (
        <ul className="divide-rule divide-y pb-1">
          {rows.map((row) => (
            <li
              key={row.id}
              className="text-meta flex items-center justify-between gap-4 px-5 py-2"
            >
              <span className="min-w-0">
                <TextLink href={row.href} className="block truncate">
                  {row.title}
                </TextLink>
                <span className="text-muted-foreground block truncate">
                  {row.detail}
                </span>
              </span>
              <span className="text-muted-foreground shrink-0 text-end">
                {row.end}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
