"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { EmptyState } from "~/components/common/empty-state";
import { formatDateTime } from "~/lib/admin/format";
import {
  formatName,
  GAME_STATUS_LABELS,
  gameTitle,
  type GameStatus,
} from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { FilterBar, SearchFilter, UrlSelect } from "./filters";
import { PageHeader, Seats, TextLink } from "./layout-parts";
import { GameStatusText } from "./status";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["socials"]["rows"][number];

export function SocialsPage() {
  const { sport, get, oneOf, href } = useAdminParams();
  const state = useTableState({
    sorts: ["start", "registrations", "progress"] as const,
    defaultSort: "start",
  });
  const filters = {
    sport,
    q: get("q"),
    status: oneOf("status", Object.keys(GAME_STATUS_LABELS) as GameStatus[]),
    sort: state.sort,
    dir: state.dir,
  };
  const query = api.admin.socials.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData, enabled: sport !== "football" },
  );
  if (sport === "football") {
    return (
      <>
        <PageHeader title="Socials" />
        <div className="border-rule rounded-xl border">
          <EmptyState
            title="Socials are padel only"
            description="Temba has no Football Socials or tournaments yet. Choose Padel or All to see the padel ones."
          />
        </div>
      </>
    );
  }
  const rowHref = (row: Row) => href(`/admin/games/${row.id}`);
  return (
    <>
      <PageHeader
        title="Socials"
        detail="Tournaments, Americanos and King of the court. Open one for its Matches and standings."
        actions={<ExportButton input={{ table: "socials", ...filters }} />}
      />
      <FilterBar>
        <SearchFilter label="Social, Venue, Group or Organizer" />
        <UrlSelect
          name="status"
          label="Status"
          any="Any status"
          options={GAME_STATUS_LABELS}
        />
      </FilterBar>
      <AdminTable
        label="Socials"
        query={query}
        rowHref={rowHref}
        state={state}
        empty={{
          title: "No Social found",
          description: "No Social matches these filters.",
        }}
        columns={[
          {
            label: "Social",
            className: "max-w-56",
            cell: (row) => (
              <TextLink
                href={rowHref(row)}
                className="block truncate font-semibold"
              >
                {row.name ??
                  (row.sport === "padel" ? "Padel Social" : gameTitle(row))}
              </TextLink>
            ),
          },
          {
            label: "Format",
            className: "whitespace-nowrap",
            cell: (row) => formatName(row),
          },
          {
            label: "Starts",
            sort: "start",
            className: "whitespace-nowrap",
            cell: (row) => formatDateTime(row.windowStart),
          },
          {
            label: "Registered",
            sort: "registrations",
            cell: (row) => (
              <Seats taken={row.registered} total={row.playersAllowed} />
            ),
          },
          {
            label: "Progress",
            sort: "progress",
            className: "w-44",
            cell: (row) => <Progress row={row} />,
          },
          {
            label: "Status",
            cell: (row) => <GameStatusText status={row.status} />,
          },
          {
            label: "Venue",
            className: "max-w-36 truncate",
            cell: (row) => row.venueName,
          },
          {
            label: "Organizer",
            className: "max-w-32 truncate",
            cell: (row) => row.organizerName,
          },
        ]}
      />
    </>
  );
}

/** Finished Matches are solid, the rest hatched. */
function Progress({ row }: { row: Row }) {
  if (row.matchesTotal === 0) {
    return (
      <span className="text-muted-foreground">
        {row.finalOrderPostedAt ? "Final order posted" : "No draw yet"}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className="hatch flex h-2 w-16 overflow-hidden rounded-[2px] [--hatch-inset:var(--color-muted-foreground)] [--hatch-stroke:var(--color-muted-foreground)]"
      >
        <span
          className="bg-ink"
          style={{ width: `${(row.matchesDone / row.matchesTotal) * 100}%` }}
        />
      </span>
      {row.matchesDone} of {row.matchesTotal}
    </span>
  );
}
