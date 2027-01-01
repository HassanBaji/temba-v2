"use client";

import type { ReactNode } from "react";

import { productDayKey } from "@repo/domain/product-timezone";

import { EmptyState } from "~/components/common/empty-state";
import { Button } from "~/components/ui/button";
import {
  formatDay,
  formatDateTime,
  formatLongDay,
  formatScore,
  formatTime,
} from "~/lib/admin/format";
import { SPORT_NAMES } from "~/lib/admin/labels";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";

import { TextLink } from "./layout-parts";
import { QueryState } from "./query-state";
import { useAdminParams } from "./use-admin-params";

type Item = RouterOutputs["admin"]["activity"]["items"][number];
type Filters = Omit<RouterInputs["admin"]["activity"], "cursor">;

export const FEED_REFRESH_MS = 15_000;

const RATING_SOURCES: Record<string, string> = {
  match: "after",
  place_award: "for a place in",
  level_check: "by the Level check after",
  taken_back: "when a score was taken back in",
};

const TOURNAMENT_UPDATES: Record<string, string> = {
  draw_posted: "The draw was posted for",
  final_order_posted: "The final order was posted for",
  registration_closed: "Registration closed for",
};

export function ActivityFeed({
  filters,
  live = false,
  empty,
}: {
  filters: Filters;
  /** Keeps asking for what is new while the page is open. */
  live?: boolean;
  empty: { title: string; description?: string };
}) {
  const query = api.admin.activity.useInfiniteQuery(filters, {
    getNextPageParam: (page) => page.nextCursor,
    refetchInterval: live ? FEED_REFRESH_MS : false,
  });
  return (
    <QueryState query={query}>
      {({ pages }) => {
        const items = pages.flatMap((page) => page.items);
        const since = pages[0]?.trackedSince;
        if (items.length === 0) {
          return (
            <div className="border-rule rounded-xl border">
              <EmptyState {...empty} />
            </div>
          );
        }
        return (
          <>
            <div className="border-rule overflow-hidden rounded-xl border">
              {byDay(items).map(({ day, items: onDay }) => (
                <section
                  key={day}
                  className="border-rule border-b last:border-0"
                >
                  <h3 className="text-meta bg-wash px-5 py-2 font-semibold">
                    {formatLongDay(onDay[0]!.createdAt)}
                  </h3>
                  <ol className="divide-rule divide-y">
                    {onDay.map((item) => (
                      <li
                        key={item.id}
                        className="text-meta grid grid-cols-[52px_minmax(0,1fr)_72px] items-baseline gap-3 px-5 py-2.5"
                      >
                        <time
                          dateTime={item.createdAt.toISOString()}
                          title={formatDateTime(item.createdAt)}
                          className="text-muted-foreground"
                        >
                          {formatTime(item.createdAt)}
                        </time>
                        <p>
                          <Sentence item={item} />
                        </p>
                        <span className="text-muted-foreground text-end">
                          {item.sport ? SPORT_NAMES[item.sport] : null}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-6">
              <p className="text-eyebrow text-muted-foreground">
                {since
                  ? `Players leaving and score edits are recorded from ${formatDay(since)}.`
                  : null}
              </p>
              {query.hasNextPage ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-meta shrink-0 shadow-none"
                  pending={query.isFetchingNextPage}
                  pendingLabel="Loading…"
                  onClick={() => void query.fetchNextPage()}
                >
                  Show older
                </Button>
              ) : null}
            </div>
          </>
        );
      }}
    </QueryState>
  );
}

function byDay(items: Item[]) {
  const days: { day: string; items: Item[] }[] = [];
  for (const item of items) {
    const day = productDayKey(item.createdAt);
    const current = days.at(-1);
    if (current?.day === day) {
      current.items.push(item);
    } else {
      days.push({ day, items: [item] });
    }
  }
  return days;
}

function Sentence({ item }: { item: Item }) {
  const { href } = useAdminParams();
  const link = (path: string, id: string | null, text: string) =>
    id ? <TextLink href={href(`${path}/${id}`)}>{text}</TextLink> : text;
  const player = item.userName
    ? link("/admin/players", item.userId, item.userName)
    : "Someone";
  const game: ReactNode = item.gameId ? (
    <>
      {link(
        "/admin/games",
        item.gameId,
        item.gameName ??
          `a ${item.sport === "football" ? "Football" : "Padel"} Game`,
      )}{" "}
      <span className="text-muted-foreground">
        {[
          item.venueName ? `at ${item.venueName}` : null,
          item.gameStart ? formatDateTime(item.gameStart) : null,
        ]
          .filter(Boolean)
          .join(", ")}
      </span>
    </>
  ) : (
    "a Game since deleted"
  );
  const group = link(
    "/admin/groups",
    item.groupId,
    item.groupName ?? item.data.name ?? "a Group",
  );
  const team = link(
    "/admin/teams",
    item.teamId,
    item.teamName ?? item.data.name ?? "a Team",
  );

  switch (item.type) {
    case "signup":
      return <>{player} signed up</>;
    case "game_created":
      return (
        <>
          {player} created {game}
        </>
      );
    case "game_cancelled":
      return <>{game} was cancelled</>;
    case "game_joined":
      return (
        <>
          {player} joined {game}
        </>
      );
    case "game_left":
      return (
        <>
          {player} left {game}
        </>
      );
    case "score_added":
      return (
        <>
          {item.userName ? <>{player} entered</> : "Score entered:"}{" "}
          <strong>{formatScore(item.data.after ?? [])}</strong> in {game}
        </>
      );
    case "score_edited":
      return (
        <>
          {item.userName ? <>{player} changed the score</> : "Score changed"}{" "}
          from {formatScore(item.data.before ?? [])} to{" "}
          <strong>{formatScore(item.data.after ?? [])}</strong> in {game}
        </>
      );
    case "rating_changed": {
      const source = item.data.source ?? "match";
      return (
        <>
          {player}{" "}
          {item.ratingBefore === item.ratingAfter ? (
            <>
              stayed at <strong>{item.ratingAfter}</strong>
            </>
          ) : item.ratingBefore ? (
            <>
              went from {item.ratingBefore} to{" "}
              <strong>{item.ratingAfter}</strong>
            </>
          ) : (
            <>
              was given <strong>{item.ratingAfter}</strong>
            </>
          )}{" "}
          {source === "set_by_hand" ? (
            "by hand"
          ) : (
            <>
              {RATING_SOURCES[source]} {game}
            </>
          )}
        </>
      );
    }
    case "group_created":
      return (
        <>
          {player} created the Group {group}
        </>
      );
    case "group_deleted":
      return (
        <>
          {player} deleted the Group {group}
        </>
      );
    case "group_joined":
      return (
        <>
          {player} joined the Group {group}
        </>
      );
    case "group_left":
      return (
        <>
          {player} left the Group {group}
        </>
      );
    case "team_created":
      return (
        <>
          {player} created the Team {team}
        </>
      );
    case "team_dissolved":
      return <>The Team {team} was dissolved</>;
    case "tournament_updated":
      return (
        <>
          {TOURNAMENT_UPDATES[item.data.update ?? ""] ?? "An update to"} {game}
        </>
      );
  }
}
