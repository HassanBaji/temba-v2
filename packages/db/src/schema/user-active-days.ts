import {
  date,
  index,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./user";

/** One row for each Bahrain day a player opened Temba, on any App (ADR-0131). */
export const userActiveDays = pgTable(
  "user_active_days",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    firstSeenAt: timestamp("first_seen_at").notNull(),
    lastSeenAt: timestamp("last_seen_at").notNull(),
  },
  (table) => ({
    key: primaryKey({ columns: [table.userId, table.day] }),
    dayIdx: index("user_active_days_day_idx").on(table.day),
  }),
);
