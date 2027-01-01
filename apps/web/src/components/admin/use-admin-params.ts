"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback } from "react";

import { isSport, type Sport } from "@repo/domain/sport";

type Changes = Record<string, string | undefined>;

/**
 * The dashboard keeps its filters in the URL, so a view can be linked and the
 * Back button undoes a filter. `sport` is carried from page to page.
 */
export function useAdminParams() {
  const params = useSearchParams();
  const pathname = usePathname();
  const raw = params.get("sport");
  const sport: Sport | undefined = isSport(raw) ? raw : undefined;

  const update = useCallback(
    (changes: Changes, { replace = false } = {}) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
      }
      const query = next.toString();
      const url = query ? `${pathname}?${query}` : pathname;
      window.history[replace ? "replaceState" : "pushState"](null, "", url);
    },
    [pathname],
  );

  const href = useCallback(
    (path: string, query: Changes = {}) => {
      const next = new URLSearchParams();
      for (const [key, value] of Object.entries({ sport, ...query })) {
        if (value) {
          next.set(key, value);
        }
      }
      const text = next.toString();
      return text ? `${path}?${text}` : path;
    },
    [sport],
  );

  const get = useCallback(
    (key: string) => params.get(key) ?? undefined,
    [params],
  );

  const oneOf = useCallback(
    <T extends string>(key: string, allowed: readonly T[]) =>
      allowed.find((value) => value === params.get(key)),
    [params],
  );

  const day = useCallback(
    (key: string) => {
      const value = params.get(key);
      return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
    },
    [params],
  );

  return { sport, get, oneOf, day, update, href };
}

/** One table's sort and page. `prefix` keeps two tables on a page apart. */
export function useTableState<S extends string>(args: {
  sorts: readonly S[];
  defaultSort: S;
  defaultDir?: "asc" | "desc";
  prefix?: string;
}) {
  const { get, oneOf, update } = useAdminParams();
  const key = (name: string) => `${args.prefix ?? ""}${name}`;
  const defaultDir = args.defaultDir ?? "desc";
  const sort = oneOf(key("sort"), args.sorts) ?? args.defaultSort;
  const dir = oneOf(key("dir"), ["asc", "desc"] as const) ?? defaultDir;
  const page = Math.max(1, Math.trunc(Number(get(key("page")))) || 1);
  return {
    sort,
    dir,
    page,
    onSort: (next: string) => {
      const nextDir = next === sort && dir === "desc" ? "asc" : "desc";
      update({
        [key("sort")]: next,
        [key("dir")]: nextDir,
        [key("page")]: undefined,
      });
    },
    onPage: (next: number) =>
      update({ [key("page")]: next > 1 ? String(next) : undefined }),
  };
}

export type TableState = ReturnType<typeof useTableState>;
