"use client";

import { keepPreviousData } from "@tanstack/react-query";

import { formatDateTime, formatScore } from "~/lib/admin/format";
import {
  ACTOR_ROLE_LABELS,
  AUDIT_ACTION_LABELS,
  type AdminAction,
} from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { DayRangeFilter, FilterBar, LookupFilter, UrlSelect } from "./filters";
import { PageHeader, TextLink } from "./layout-parts";
import { useAdminParams, useTableState } from "./use-admin-params";

type Row = RouterOutputs["admin"]["auditLog"]["rows"][number];

const TARGETS = {
  player: { path: "/admin/players", name: "Player" },
  group: { path: "/admin/groups", name: "Group" },
  game: { path: "/admin/games", name: "Game" },
};

export function AuditPage() {
  const { get, oneOf, day } = useAdminParams();
  const { page, onPage } = useTableState({
    sorts: ["time"] as const,
    defaultSort: "time",
  });
  const filters = {
    action: oneOf("action", Object.keys(AUDIT_ACTION_LABELS) as AdminAction[]),
    actorId: get("actor"),
    from: day("from"),
    to: day("to"),
  };
  const query = api.admin.auditLog.useQuery(
    { ...filters, page },
    { placeholderData: keepPreviousData },
  );
  return (
    <>
      <PageHeader
        title="Audit log"
        detail="Every admin action, newest first. Nothing here can be changed or removed."
        actions={<ExportButton input={{ table: "audit", ...filters }} />}
      />
      <FilterBar>
        <UrlSelect
          name="action"
          label="Action"
          any="All actions"
          options={AUDIT_ACTION_LABELS}
        />
        <LookupFilter kind="player" name="actor" label="Done by anyone" />
        <DayRangeFilter label="Day" />
      </FilterBar>
      <AdminTable
        label="Audit log"
        query={query}
        state={{
          sort: "time",
          dir: "desc",
          page,
          onPage,
          onSort: () => undefined,
        }}
        empty={{
          title: "No action recorded",
          description: "No admin action matches these filters.",
        }}
        columns={[
          {
            label: "Time",
            className: "text-muted-foreground whitespace-nowrap align-top",
            cell: (row) => formatDateTime(row.createdAt),
          },
          {
            label: "Who",
            className: "align-top",
            cell: (row) => (
              <>
                <TextLink href={`/admin/players/${row.actorId}`}>
                  {row.actorName}
                </TextLink>
                <span className="text-eyebrow text-muted-foreground block whitespace-nowrap">
                  {ACTOR_ROLE_LABELS[row.actorRole]}
                </span>
              </>
            ),
          },
          {
            label: "What",
            className: "align-top font-semibold",
            cell: (row) => AUDIT_ACTION_LABELS[row.action],
          },
          {
            label: "On",
            className: "max-w-44 align-top",
            cell: (row) => <Target row={row} />,
          },
          {
            label: "Before",
            className: "align-top",
            cell: (row) => <State row={row} side="before" />,
          },
          {
            label: "After",
            className: "align-top",
            cell: (row) => <State row={row} side="after" />,
          },
          {
            label: "Reason",
            className: "max-w-72 whitespace-pre-wrap break-words align-top",
            cell: (row) =>
              row.reason ?? (
                <span className="text-muted-foreground">None asked for</span>
              ),
          },
        ]}
      />
    </>
  );
}

function Target({ row }: { row: Row }) {
  const { path, name } = TARGETS[row.targetType];
  return (
    <TextLink href={`${path}/${row.targetId}`} className="block truncate">
      {row.targetName ?? name}
    </TextLink>
  );
}

/** Kept in the log, but not worth a column: the reason the player read, and ids. */
const UNSHOWN = ["matchId", "sport", "overrideReason"];

const STATE_KEYS: Record<string, string> = {
  verified: "Verified",
  suspended: "Suspended",
  playedWithoutScore: "Closed without a score",
};

/** One side of the change, in words where the log holds a known shape. */
export function stateText(state: Row["before"]) {
  if (!state) {
    return "–";
  }
  const parts = Object.entries(state).flatMap(([key, value]) => {
    if (UNSHOWN.includes(key) || value === null) {
      return [];
    }
    if (Array.isArray(value)) {
      return [formatScore(value as number[][])];
    }
    if (typeof value === "boolean") {
      const name = STATE_KEYS[key] ?? key;
      return [value ? name : `Not ${name.toLowerCase()}`];
    }
    return [String(value)];
  });
  const sport =
    state.sport === "football"
      ? "Football "
      : state.sport === "padel"
        ? "Padel "
        : "";
  return parts.length > 0 ? sport + parts.join(", ") : "–";
}

function State({ row, side }: { row: Row; side: "before" | "after" }) {
  return <span>{stateText(row[side])}</span>;
}
