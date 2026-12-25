import {
  boolean,
  index,
  pgTable,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

import { gameJoinRequests } from "./game-join-requests";
import { user } from "./user";

/**
 * A registered player's word on a Game join request (ADR-0127). It counts
 * only while they are still registered on the Game.
 */
export const gameJoinRequestVotes = pgTable(
  "game_join_request_votes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .references(() => gameJoinRequests.id, { onDelete: "cascade" })
      .notNull(),
    userId: uuid("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    approved: boolean("approved").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    uniqueRequestUser: unique(
      "game_join_request_votes_request_id_user_id_unique",
    ).on(table.requestId, table.userId),
    userIdx: index("game_join_request_votes_user_id_idx").on(table.userId),
  }),
);

export const gameJoinRequestVoteRelations = relations(
  gameJoinRequestVotes,
  ({ one }) => ({
    request: one(gameJoinRequests, {
      fields: [gameJoinRequestVotes.requestId],
      references: [gameJoinRequests.id],
    }),
    user: one(user, {
      fields: [gameJoinRequestVotes.userId],
      references: [user.id],
    }),
  }),
);
