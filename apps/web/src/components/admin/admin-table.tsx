"use client";

import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import type { ReactNode } from "react";

import { EmptyState } from "~/components/common/empty-state";
import { ErrorState } from "~/components/common/error-state";
import { LinkedTableRow } from "~/components/common/linked-table-row";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { formatNumber } from "~/lib/admin/format";
import { cn } from "~/lib/utils";

const PAGE_SIZE = 50;
const SKELETON_ROWS = 8;

export type AdminColumn<Row> = {
  label: string;
  /** The server's name for sorting by this column. */
  sort?: string;
  align?: "end";
  className?: string;
  cell: (row: Row) => ReactNode;
};

type TableQuery<Row> = {
  data: { rows: Row[]; total: number } | undefined;
  error: { message: string } | null;
  isPlaceholderData?: boolean;
  refetch: () => unknown;
};

/** A list that came whole with its page, in the shape the table reads. */
export const wholeList = <Row,>(rows: Row[]): TableQuery<Row> => ({
  data: { rows, total: rows.length },
  error: null,
  refetch: () => undefined,
});

const CELL = "h-10 px-3 py-1.5 first:ps-5 last:pe-5";

export function AdminTable<Row extends { id: string }>({
  label,
  columns,
  query,
  rowHref,
  empty,
  state,
}: {
  label: string;
  columns: AdminColumn<Row>[];
  query: TableQuery<Row>;
  rowHref?: (row: Row) => string;
  empty: { title: string; description?: string };
  /** Left out for a short list that comes whole. */
  state?: {
    sort: string;
    dir: "asc" | "desc";
    page: number;
    onSort: (sort: string) => void;
    onPage: (page: number) => void;
  };
}) {
  const { data, error } = query;
  if (error && !data) {
    return (
      <div className="border-rule rounded-xl border">
        <ErrorState
          title={`${label} did not load`}
          message={error.message}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }
  if (data?.rows.length === 0) {
    const pastTheEnd = state && state.page > 1;
    return (
      <div className="border-rule rounded-xl border">
        <EmptyState
          title={pastTheEnd ? "Nothing on this page" : empty.title}
          description={pastTheEnd ? undefined : empty.description}
          action={
            pastTheEnd ? (
              <Button variant="outline" onClick={() => state.onPage(1)}>
                Go to the first page
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const cells = (row: Row) =>
    columns.map((column) => (
      <td
        key={column.label}
        className={cn(
          CELL,
          "align-middle",
          column.align === "end" && "text-end",
          column.className,
        )}
      >
        {column.cell(row)}
      </td>
    ));
  return (
    <div className="border-rule overflow-hidden rounded-xl border">
      <table
        aria-label={label}
        aria-busy={!data || query.isPlaceholderData}
        className={cn(
          "text-meta w-full",
          query.isPlaceholderData && "opacity-60",
        )}
      >
        <thead>
          <tr className="border-rule border-b">
            {columns.map((column) => {
              const sorted = state && column.sort === state.sort;
              const Arrow = state?.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
              return (
                <th
                  key={column.label}
                  scope="col"
                  aria-sort={
                    sorted
                      ? state.dir === "asc"
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                  className={cn(
                    CELL,
                    "text-muted-foreground whitespace-nowrap text-start font-normal",
                    column.align === "end" && "text-end",
                  )}
                >
                  {state && column.sort ? (
                    <button
                      type="button"
                      onClick={() => state.onSort(column.sort!)}
                      className={cn(
                        "hover:text-ink focus-visible:ring-ring/50 rounded-xs inline-flex h-7 items-center gap-1 outline-none focus-visible:ring-[3px]",
                        sorted && "text-ink font-semibold",
                      )}
                    >
                      {column.label}
                      {sorted ? (
                        <Arrow aria-hidden="true" className="size-3" />
                      ) : null}
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-rule divide-y">
          {data
            ? data.rows.map((row) =>
                rowHref ? (
                  <LinkedTableRow
                    key={row.id}
                    href={rowHref(row)}
                    className="hover:bg-wash"
                  >
                    {cells(row)}
                  </LinkedTableRow>
                ) : (
                  <tr key={row.id}>{cells(row)}</tr>
                ),
              )
            : Array.from({ length: SKELETON_ROWS }, (_, index) => (
                <tr key={index}>
                  {columns.map((column) => (
                    <td key={column.label} className={CELL}>
                      <Skeleton className="h-3.5 w-full max-w-28" />
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {state && data ? (
        <Pagination
          page={state.page}
          shown={data.rows.length}
          total={data.total}
          onPage={state.onPage}
        />
      ) : null}
    </div>
  );
}

function Pagination({
  page,
  shown,
  total,
  onPage,
}: {
  page: number;
  shown: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const first = (page - 1) * PAGE_SIZE + 1;
  return (
    <div className="border-rule text-meta text-muted-foreground flex h-12 items-center justify-between border-t pe-3 ps-5">
      <p>
        {formatNumber(first)}–{formatNumber(first + shown - 1)} of{" "}
        {formatNumber(total)}
      </p>
      {total > PAGE_SIZE ? (
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="text-meta"
            disabled={page === 1}
            onClick={() => onPage(page - 1)}
          >
            Previous
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-meta"
            disabled={first + shown > total}
            onClick={() => onPage(page + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}
