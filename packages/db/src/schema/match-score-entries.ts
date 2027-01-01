import { relations } from "drizzle-orm";
import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { matches } from "./matches";
import { user } from "./user";

export const MATCH_SCORE_ENTRY_SOURCE_VALUES = [
  "player",
  "admin",
  "before_tracking",
] as const;

export const matchScoreEntrySources = pgEnum(
  "match_score_entry_source",
  MATCH_SCORE_ENTRY_SOURCE_VALUES,
);

/**
 * Every score a Match has held, oldest first (ADR-0131). `match_score_changes`
 * keeps only the change a padel Match is waiting on; this is the history, in
 * both sports, and it is never rewritten. An empty `sets` means the score was
 * taken away.
 */
export const matchScoreEntries = pgTable(
  "match_score_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    sets: jsonb("sets").$type<[number, number][]>().notNull(),
    enteredByUserId: uuid("entered_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    source: matchScoreEntrySources("source").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    matchIdx: index("match_score_entries_match_id_created_at_idx").on(
      table.matchId,
      table.createdAt,
    ),
  }),
);

export const matchScoreEntryRelations = relations(
  matchScoreEntries,
  ({ one }) => ({
    match: one(matches, {
      fields: [matchScoreEntries.matchId],
      references: [matches.id],
    }),
    enteredBy: one(user, {
      fields: [matchScoreEntries.enteredByUserId],
      references: [user.id],
    }),
  }),
);
