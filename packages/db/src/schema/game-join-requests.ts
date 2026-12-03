import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

import { user } from "./user";
import { games } from "./games";
import { gameInviteLinks } from "./game-invite-links";
import type { GroupJoinRequestHeldSeat } from "./group-join-requests";

export const gameJoinRequestStatuses = pgEnum("game_join_request_status", [
  "pending",
  "approved",
  "rejected",
]);

export enum GameJoinRequestStatusEnum {
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected",
}

/**
 * A User asking the Organizers of a Game that requires approval to let them
 * play (ADR-0121). The row keeps what they asked for, so approval seats them
 * as their Register or Invite link would have.
 */
export const gameJoinRequests = pgTable(
  "game_join_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    gameId: uuid("game_id")
      .references(() => games.id, { onDelete: "restrict" })
      .notNull(),
    userId: uuid("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    status: gameJoinRequestStatuses()
      .notNull()
      .default(GameJoinRequestStatusEnum.PENDING),
    decidedBy: uuid("decided_by").references(() => user.id, {
      onDelete: "set null",
    }),
    heldSeat: jsonb("held_seat").$type<GroupJoinRequestHeldSeat>(),
    /** Alone only: the side asked for. */
    preferredSide: varchar("preferred_side", { length: 8 }).$type<
      "left" | "right"
    >(),
    /** Partner registration: the partner named, seated with the requester. */
    partnerUserId: uuid("partner_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    /** The Game Invite link the request came through; approval then also opens the Group door. */
    inviteLinkId: uuid("invite_link_id").references(() => gameInviteLinks.id, {
      onDelete: "set null",
    }),
    /** False asks for a guest seat on a public Game, without joining its Group. */
    joinGroup: boolean("join_group"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    uniqueGameUser: unique("game_join_requests_game_id_user_id_unique").on(
      table.gameId,
      table.userId,
    ),
    userIdx: index("game_join_requests_user_id_idx").on(table.userId),
  }),
);

export const gameJoinRequestRelations = relations(
  gameJoinRequests,
  ({ one }) => ({
    game: one(games, {
      fields: [gameJoinRequests.gameId],
      references: [games.id],
    }),
    user: one(user, {
      fields: [gameJoinRequests.userId],
      references: [user.id],
    }),
    partner: one(user, {
      fields: [gameJoinRequests.partnerUserId],
      references: [user.id],
      relationName: "gameJoinRequestPartner",
    }),
    decidedBy: one(user, {
      fields: [gameJoinRequests.decidedBy],
      references: [user.id],
      relationName: "gameJoinRequestDecidedBy",
    }),
    inviteLink: one(gameInviteLinks, {
      fields: [gameJoinRequests.inviteLinkId],
      references: [gameInviteLinks.id],
    }),
  }),
);
