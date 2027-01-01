import { and, gte, lt, type SQL } from "drizzle-orm";
import { type PgColumn } from "drizzle-orm/pg-core";

import { addProductDays } from "@repo/domain/product-timezone";

/** The instant a Bahrain calendar day, `YYYY-MM-DD`, starts. */
export function startOfDayKey(day: string) {
  return addProductDays(new Date(`${day}T09:00:00Z`), 0);
}

/** From the start of one day to the end of another, both included. */
export function betweenDays(
  column: PgColumn,
  from: string | undefined,
  to: string | undefined,
): SQL | undefined {
  return and(
    from ? gte(column, startOfDayKey(from)) : undefined,
    to ? lt(column, addProductDays(startOfDayKey(to), 1)) : undefined,
  );
}
