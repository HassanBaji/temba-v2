"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { formatDateTime } from "~/lib/admin/format";
import { formatName, gameTitle } from "~/lib/admin/labels";
import { api, type RouterInputs, type RouterOutputs } from "~/trpc/react";

import { AdminTable, type AdminColumn } from "./admin-table";
import { Seats, TextLink } from "./layout-parts";
import { GameStatusText } from "./status";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["games"]["rows"][number];
type Filters = Omit<RouterInputs["admin"]["games"], "page" | "sort" | "dir">;

const SORTS = ["start", "created", "players", "venue"] as const;

export const useGamesTableState = (prefix?: string) =>
  useTableState({ sorts: SORTS, defaultSort: "start", prefix });

/** Games in a table: the Games page, and the ones of one player, Group or Venue. */
export function GamesTable({
  filters,
  state,
  hide = [],
  empty,
}: {
  filters: Filters;
  state: ReturnType<typeof useGamesTableState>;
  hide?: ("Group" | "Venue")[];
  empty: { title: string; description?: string };
}) {
  const { href } = useAdminParams();
  const query = api.admin.games.useQuery(
    { ...filters, sort: state.sort, dir: state.dir, page: state.page },
    { placeholderData: keepPreviousData },
  );
  const rowHref = (row: Row) => href(`/admin/games/${row.id}`);
  const columns: AdminColumn<Row>[] = [
    {
      label: "Game",
      className: "max-w-52",
      cell: (row) => (
        <>
          <TextLink
            href={rowHref(row)}
            className="block truncate font-semibold"
          >
            {gameTitle(row)}
          </TextLink>
          <span className="text-eyebrow text-muted-foreground block truncate">
            {row.sport === "football" ? "Football" : "Padel"}, {formatName(row)}
          </span>
        </>
      ),
    },
    {
      label: "Starts",
      sort: "start",
      className: "whitespace-nowrap",
      cell: (row) => formatDateTime(row.windowStart),
    },
    {
      label: "Status",
      cell: (row) => <GameStatusText status={row.status} />,
    },
    {
      label: "Score",
      className: "whitespace-nowrap font-semibold",
      cell: (row) =>
        row.score ?? (
          <span className="text-muted-foreground font-normal">–</span>
        ),
    },
    {
      label: "Players",
      sort: "players",
      cell: (row) => (
        <Seats taken={row.registered} total={row.playersAllowed} />
      ),
    },
    {
      label: "Venue",
      sort: "venue",
      className: "max-w-40",
      cell: (row) => (
        <>
          <TextLink
            href={href(`/admin/venues/${row.venueId}`)}
            className="block truncate"
          >
            {row.venueName}
          </TextLink>
          {hide.includes("Group") || !row.groupId ? null : (
            <TextLink
              href={href(`/admin/groups/${row.groupId}`)}
              className="text-eyebrow text-muted-foreground block truncate"
            >
              {row.groupName}
            </TextLink>
          )}
        </>
      ),
    },
    {
      label: "Group",
      className: "max-w-36 truncate",
      cell: (row) =>
        row.groupId ? (
          <TextLink href={href(`/admin/groups/${row.groupId}`)}>
            {row.groupName}
          </TextLink>
        ) : (
          <span className="text-muted-foreground">–</span>
        ),
    },
    {
      label: "Organizer",
      className: "max-w-32 truncate",
      cell: (row) => (
        <TextLink href={href(`/admin/players/${row.organizerId}`)}>
          {row.organizerName}
        </TextLink>
      ),
    },
  ];
  return (
    <AdminTable
      label="Games"
      columns={columns.filter(({ label }) => {
        if (label === "Group") return hide.includes("Venue");
        return !(hide as string[]).includes(label);
      })}
      query={query}
      rowHref={rowHref}
      state={state}
      empty={empty}
    />
  );
}
