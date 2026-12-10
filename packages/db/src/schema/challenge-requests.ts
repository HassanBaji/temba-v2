import {
  check,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

import { user } from "./user";
import { teams } from "./teams";
import { venues } from "./venues";
import { groupSports } from "./group-enums";
import { challengeRequestStatuses } from "./challenge-enums";
import { challenges } from "./challenges";

/**
 * A Team's ask to Temba for a Versus game at a Venue and a start (ADR-0125).
 * An Operator agrees, suggests another time or declines, then posts it as a
 * Challenge. Other Teams never see a request.
 */
export const challengeRequests = pgTable(
  "challenge_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    /** The Team's sport when it asked. */
    sport: groupSports("sport").notNull(),
    status: challengeRequestStatuses("status").notNull().default("requested"),
    requestedBy: uuid("requested_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    /** The Challenge format: football only. */
    sideSize: integer("side_size"),
    /** Level wanted, inclusive, in the same tenths as a Game Level range. */
    levelMinTenths: integer("level_min_tenths"),
    levelMaxTenths: integer("level_max_tenths"),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "restrict" }),
    startsAt: timestamp("starts_at").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    note: varchar("note", { length: 140 }),
    /** The Team a Rematch is sent to once the Challenge is posted. */
    nudgeTeamId: uuid("nudge_team_id").references(() => teams.id, {
      onDelete: "set null",
    }),
    /** The Operator's other time, and other Venue when it differs. */
    suggestedVenueId: uuid("suggested_venue_id").references(() => venues.id, {
      onDelete: "restrict",
    }),
    suggestedStartsAt: timestamp("suggested_starts_at"),
    suggestedAt: timestamp("suggested_at"),
    /** Set when the Team took the suggestion; its terms then stand. */
    suggestionAcceptedAt: timestamp("suggestion_accepted_at"),
    /** The Operator who last acted on it. */
    handledBy: uuid("handled_by").references(() => user.id, {
      onDelete: "set null",
    }),
    agreedAt: timestamp("agreed_at"),
    postedAt: timestamp("posted_at"),
    declinedAt: timestamp("declined_at"),
    withdrawnAt: timestamp("withdrawn_at"),
    expiredAt: timestamp("expired_at"),
    declineReason: varchar("decline_reason", { length: 280 }),
    /** The Challenge it was posted as. */
    challengeId: uuid("challenge_id").references(() => challenges.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    teamIdx: index("challenge_requests_team_id_idx").on(table.teamId),
    queueIdx: index("challenge_requests_queue_idx").on(
      table.status,
      table.startsAt,
    ),
    challengeUnique: uniqueIndex("challenge_requests_challenge_uq").on(
      table.challengeId,
    ),
    sideSizeCheck: check(
      "challenge_requests_side_size_check",
      sql`${table.sideSize} is null or ${table.sideSize} in (5, 6, 7)`,
    ),
    suggestionCheck: check(
      "challenge_requests_suggestion_check",
      sql`(${table.suggestedStartsAt} is null) = (${table.suggestedVenueId} is null)`,
    ),
  }),
);

export const challengeRequestRelations = relations(
  challengeRequests,
  ({ one }) => ({
    team: one(teams, {
      fields: [challengeRequests.teamId],
      references: [teams.id],
      relationName: "challengeRequestTeam",
    }),
    nudgeTeam: one(teams, {
      fields: [challengeRequests.nudgeTeamId],
      references: [teams.id],
      relationName: "challengeRequestNudgeTeam",
    }),
    requestedBy: one(user, {
      fields: [challengeRequests.requestedBy],
      references: [user.id],
      relationName: "challengeRequestRequestedBy",
    }),
    handledBy: one(user, {
      fields: [challengeRequests.handledBy],
      references: [user.id],
      relationName: "challengeRequestHandledBy",
    }),
    venue: one(venues, {
      fields: [challengeRequests.venueId],
      references: [venues.id],
      relationName: "challengeRequestVenue",
    }),
    suggestedVenue: one(venues, {
      fields: [challengeRequests.suggestedVenueId],
      references: [venues.id],
      relationName: "challengeRequestSuggestedVenue",
    }),
    challenge: one(challenges, {
      fields: [challengeRequests.challengeId],
      references: [challenges.id],
    }),
  }),
);
