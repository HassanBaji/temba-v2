"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { formatAgo, formatDateTime, formatDay } from "~/lib/admin/format";
import { GROUP_STATUS_LABELS, SPORT_NAMES } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { FilterBar, SearchFilter, UrlSelect } from "./filters";
import { PageHeader, TextLink } from "./layout-parts";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["groups"]["rows"][number];

export function GroupsPage() {
  const { sport, get, oneOf, href } = useAdminParams();
  const state = useTableState({
    sorts: [
      "name",
      "members",
      "gamesPerWeek",
      "lastActivity",
      "created",
    ] as const,
    defaultSort: "lastActivity",
  });
  const filters = {
    sport,
    q: get("q"),
    status: oneOf("status", [
      "verified",
      "unverified",
      "quiet",
      "deleted",
    ] as const),
    sort: state.sort,
    dir: state.dir,
  };
  const query = api.admin.groups.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData },
  );
  const rowHref = (row: Row) => href(`/admin/groups/${row.id}`);
  return (
    <>
      <PageHeader
        title="Groups"
        detail="Games a week is the average over the last 8 weeks, or since the Group began."
        actions={<ExportButton input={{ table: "groups", ...filters }} />}
      />
      <FilterBar>
        <SearchFilter label="Group name" />
        <UrlSelect
          name="status"
          label="Status"
          any="All but deleted"
          options={GROUP_STATUS_LABELS}
        />
      </FilterBar>
      <AdminTable
        label="Groups"
        query={query}
        rowHref={rowHref}
        state={state}
        empty={{
          title: "No Group found",
          description: "No Group matches these filters.",
        }}
        columns={[
          {
            label: "Name",
            sort: "name",
            className: "max-w-64 truncate",
            cell: (row) => (
              <TextLink href={rowHref(row)} className="font-semibold">
                {row.name ?? "Unnamed Group"}
              </TextLink>
            ),
          },
          { label: "Sport", cell: (row) => SPORT_NAMES[row.sport] },
          {
            label: "Members",
            sort: "members",
            align: "end",
            cell: (row) => row.members,
          },
          {
            label: "Games a week",
            sort: "gamesPerWeek",
            align: "end",
            cell: (row) => row.gamesPerWeek.toFixed(1),
          },
          {
            label: "Last activity",
            sort: "lastActivity",
            className: "whitespace-nowrap",
            cell: (row) => (
              <span title={formatDateTime(row.lastActivityAt)}>
                {formatAgo(row.lastActivityAt)}
              </span>
            ),
          },
          {
            label: "Latest Game",
            className: "whitespace-nowrap",
            cell: (row) => formatDay(row.lastGameAt),
          },
          {
            label: "Owner",
            className: "max-w-44 truncate",
            cell: (row) => (
              <TextLink href={href(`/admin/players/${row.ownerId}`)}>
                {row.ownerName}
              </TextLink>
            ),
          },
          {
            label: "Created",
            sort: "created",
            className: "whitespace-nowrap",
            cell: (row) => formatDay(row.createdAt),
          },
          {
            label: "Status",
            cell: (row) => (
              <span className="text-muted-foreground">
                {row.deletedAt
                  ? "Deleted"
                  : row.verified
                    ? "Verified"
                    : "Not verified"}
              </span>
            ),
          },
        ]}
      />
    </>
  );
}
