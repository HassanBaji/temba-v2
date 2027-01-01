"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { formatDay, formatHour } from "~/lib/admin/format";
import { SPORT_NAMES, WEEKDAYS } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { FilterBar, SearchFilter } from "./filters";
import { PageHeader, TextLink } from "./layout-parts";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["venues"]["rows"][number];

export function VenuesPage() {
  const { sport, get, href } = useAdminParams();
  const state = useTableState({
    sorts: ["name", "hosted", "recent", "upcoming", "lastGame"] as const,
    defaultSort: "hosted",
  });
  const filters = { sport, q: get("q"), sort: state.sort, dir: state.dir };
  const query = api.admin.venues.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData },
  );
  const rowHref = (row: Row) => href(`/admin/venues/${row.id}`);
  return (
    <>
      <PageHeader
        title="Venues"
        detail="Games played through Temba. Courts booked any other way are not known here."
        actions={<ExportButton input={{ table: "venues", ...filters }} />}
      />
      <FilterBar>
        <SearchFilter label="Venue or city" />
      </FilterBar>
      <AdminTable
        label="Venues"
        query={query}
        rowHref={rowHref}
        state={state}
        empty={{ title: "No Venue found" }}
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
          { label: "City", cell: (row) => row.city ?? "–" },
          {
            label: "Sports",
            cell: (row) =>
              row.sports.map((item) => SPORT_NAMES[item]).join(", "),
          },
          {
            label: "Games hosted",
            sort: "hosted",
            align: "end",
            cell: (row) => row.hosted,
          },
          {
            label: "Last 30 days",
            sort: "recent",
            align: "end",
            cell: (row) => row.recent,
          },
          {
            label: "Upcoming",
            sort: "upcoming",
            align: "end",
            cell: (row) => row.upcoming,
          },
          {
            label: "Busiest day",
            cell: (row) =>
              row.busiestDay === null ? "–" : WEEKDAYS[row.busiestDay],
          },
          {
            label: "Busiest hour",
            cell: (row) =>
              row.busiestHour === null ? "–" : formatHour(row.busiestHour),
          },
          {
            label: "Last Game",
            sort: "lastGame",
            align: "end",
            className: "whitespace-nowrap",
            cell: (row) => formatDay(row.lastGameAt),
          },
        ]}
      />
    </>
  );
}
