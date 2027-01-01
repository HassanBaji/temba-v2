"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { EmptyState } from "~/components/common/empty-state";
import { formatDay } from "~/lib/admin/format";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { FilterBar, SearchFilter } from "./filters";
import { PageHeader, TextLink } from "./layout-parts";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["teams"]["rows"][number];

export function TeamsPage() {
  const { sport, get, href } = useAdminParams();
  const state = useTableState({
    sorts: ["name", "roster", "created"] as const,
    defaultSort: "created",
  });
  const filters = { q: get("q"), sort: state.sort, dir: state.dir };
  const query = api.admin.teams.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData, enabled: sport !== "padel" },
  );
  if (sport === "padel") {
    return (
      <>
        <PageHeader title="Teams" />
        <div className="border-rule rounded-xl border">
          <EmptyState
            title="Teams are football only"
            description="Choose Football or All to see them."
          />
        </div>
      </>
    );
  }
  const rowHref = (row: Row) => href(`/admin/teams/${row.id}`);
  return (
    <>
      <PageHeader
        title="Teams"
        detail="Football only. A record counts finished Matches the Team played as a Team."
        actions={<ExportButton input={{ table: "teams", ...filters }} />}
      />
      <FilterBar>
        <SearchFilter label="Team name" />
      </FilterBar>
      <AdminTable
        label="Teams"
        query={query}
        rowHref={rowHref}
        state={state}
        empty={{ title: "No Team found" }}
        columns={[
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
            label: "Captain",
            cell: (row) => (
              <TextLink href={href(`/admin/players/${row.captainId}`)}>
                {row.captainName}
              </TextLink>
            ),
          },
          {
            label: "Group",
            cell: (row) =>
              row.groupId ? (
                <TextLink href={href(`/admin/groups/${row.groupId}`)}>
                  {row.groupName}
                </TextLink>
              ) : (
                "–"
              ),
          },
          {
            label: "Players",
            sort: "roster",
            align: "end",
            cell: (row) => row.roster,
          },
          {
            label: "Played",
            align: "end",
            cell: (row) => row.record.gamesPlayed,
          },
          { label: "Won", align: "end", cell: (row) => row.record.wins },
          { label: "Drawn", align: "end", cell: (row) => row.record.draws },
          { label: "Lost", align: "end", cell: (row) => row.record.losses },
          {
            label: "Created",
            sort: "created",
            align: "end",
            className: "whitespace-nowrap",
            cell: (row) => formatDay(row.createdAt),
          },
        ]}
      />
    </>
  );
}
