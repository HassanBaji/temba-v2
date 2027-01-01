"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { formatAgo, formatDateTime, formatDay } from "~/lib/admin/format";
import { PLAYER_STATUS_LABELS, type PlayerStatus } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable, type AdminColumn } from "./admin-table";
import { ExportButton } from "./export-button";
import { FilterBar, SearchFilter, UrlSelect } from "./filters";
import { PageHeader, TextLink } from "./layout-parts";
import { PlayerStatusText } from "./status";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["players"]["rows"][number];

export function PlayersPage() {
  const { sport, get, oneOf, href } = useAdminParams();
  const state = useTableState({
    sorts: [
      "name",
      "football",
      "padel",
      "games",
      "lastActive",
      "groups",
      "joined",
    ] as const,
    defaultSort: "joined",
  });
  const filters = {
    sport,
    q: get("q"),
    status: oneOf(
      "status",
      Object.keys(PLAYER_STATUS_LABELS) as PlayerStatus[],
    ),
    sort: state.sort,
    dir: state.dir,
  };
  const query = api.admin.players.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData },
  );
  const rowHref = (row: Row) => href(`/admin/players/${row.id}`);
  const ratings: AdminColumn<Row>[] = (["football", "padel"] as const)
    .filter((column) => !sport || sport === column)
    .map((column) => ({
      label: column === "football" ? "Football OVR" : "Padel Level",
      sort: column,
      align: "end",
      cell: (row) =>
        row[column] ?? <span className="text-muted-foreground">–</span>,
    }));
  const columns: AdminColumn<Row>[] = [
    {
      label: "Name",
      sort: "name",
      className: "max-w-64 truncate",
      cell: (row) => (
        <TextLink href={rowHref(row)} className="font-semibold">
          {row.name}
        </TextLink>
      ),
    },
    {
      label: "Phone",
      className: "text-muted-foreground whitespace-nowrap",
      cell: (row) => row.phoneMasked ?? "–",
    },
    ...ratings,
    {
      label: "Games",
      sort: "games",
      align: "end",
      cell: (row) => row.gamesPlayed,
    },
    {
      label: "Groups",
      sort: "groups",
      align: "end",
      cell: (row) => row.groupCount,
    },
    {
      label: "Last active",
      sort: "lastActive",
      className: "whitespace-nowrap",
      cell: (row) => (
        <span title={formatDateTime(row.lastActiveAt)}>
          {formatAgo(row.lastActiveAt)}
        </span>
      ),
    },
    {
      label: "Joined",
      sort: "joined",
      className: "whitespace-nowrap",
      cell: (row) => formatDay(row.joinedAt),
    },
    {
      label: "Status",
      cell: (row) => <PlayerStatusText status={row.status} />,
    },
  ];
  return (
    <>
      <PageHeader
        title="Players"
        actions={<ExportButton input={{ table: "players", ...filters }} />}
      />
      <FilterBar>
        <SearchFilter label="Name or full phone number" />
        <UrlSelect
          name="status"
          label="Status"
          any="All but Guest and deleted"
          options={PLAYER_STATUS_LABELS}
        />
      </FilterBar>
      <AdminTable
        label="Players"
        columns={columns}
        query={query}
        rowHref={rowHref}
        state={state}
        empty={{
          title: "No player found",
          description:
            "A name can be part of one. A phone number has to be whole.",
        }}
      />
    </>
  );
}
