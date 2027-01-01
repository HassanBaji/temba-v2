"use client";

import type { ReactNode } from "react";

import { ErrorState } from "~/components/common/error-state";

import { PanelSkeleton } from "./layout-parts";

type Query<T> = {
  data: T | undefined;
  error: { message: string; data?: { code?: string } | null } | null;
  refetch: () => unknown;
};

/** An address whose id is not one of ours is a page that does not exist. */
const isMalformedId = (error: Query<unknown>["error"]) =>
  error?.data?.code === "BAD_REQUEST";

/** What a block shows while its query loads or after it failed. Stale data wins over an error. */
export function QueryState<T>({
  query,
  skeleton,
  backHref = "/admin",
  backLabel = "Back to the Overview",
  children,
}: {
  query: Query<T>;
  skeleton?: ReactNode;
  backHref?: string;
  backLabel?: string;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) {
    return children(query.data);
  }
  if (query.error) {
    return (
      <ErrorState
        error={query.error}
        refusal={isMalformedId(query.error) ? "notFound" : undefined}
        onRetry={() => void query.refetch()}
        backHref={backHref}
        backLabel={backLabel}
      />
    );
  }
  return skeleton ?? <PanelSkeleton />;
}
