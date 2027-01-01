import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

import { user } from "./user";
import { groups } from "./groups";
import { groupSeasons } from "./group-seasons";
import { groupSeries } from "./group-series";
import { venues } from "./venues";
import { gamePlayers } from "./game-players";
import { gameTeams } from "./game-teams";
import { gameCourts } from "./game-courts";
import { matches } from "./matches";
import { gameWaitlist } from "./game-waitlist";
import { gameMemberInvites } from "./game-member-invites";
import { gameInviteLinks } from "./game-invite-links";
import { gameLevelRangeRequests } from "./game-level-range-requests";
import { gameJoinRequests } from "./game-join-requests";
import { gameMvpVotes } from "./marks";
import { gamePayments } from "./game-payments";
import { challenges } from "./challenges";
import {
  gameFormats,
  gameRegistrationModes,
  gameSports,
  footballTeamsMethods,
  gameGenderTags,
  mvpDecidedBys,
  mvpModes,
  tournamentShapes,
  GameFormatEnum,
  GameRegistrationModeEnum,
  GameSportEnum,
} from "./game-enums";

export const games = pgTable(
  "games",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }),
    hasCustomName: boolean("has_custom_name").notNull().default(false),
    format: gameFormats("format")
      .notNull()
      .default(GameFormatEnum.FRIENDLY_GAME),
    registrationMode: gameRegistrationModes("registration_mode")
      .notNull()
      .default(GameRegistrationModeEnum.INDIVIDUAL),
    groupId: uuid("group_id").references(() => groups.id, {
      onDelete: "restrict",
    }),
    seasonId: uuid("season_id").references(() => groupSeasons.id, {
      onDelete: "set null",
    }),
    seriesId: uuid("series_id").references(() => groupSeries.id, {
      onDelete: "set null",
    }),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venues.id, { onDelete: "restrict" }),
    isPublic: boolean("is_public").notNull().default(false),
    /** On a Group's Game shown in Public: a new player asks the Group first, or joins it straight away (ADR-0122). */
    newPlayersAsk: boolean("new_players_ask").notNull().default(true),
    /** Organizers approve who joins: Register and the Invite link send a Game join request (ADR-0121). */
    requiresApproval: boolean("requires_approval").notNull().default(false),
    /** A Hidden Game: left off the Game lists, and joined only through an Invite door or an Organizer's add (ADR-0121). */
    isHidden: boolean("is_hidden").notNull().default(false),
    rated: boolean("rated").notNull().default(true),
    /** Moves the Group Level (ADR-0053). `rated` alone says whether it moves the Temba Level. */
    groupRated: boolean("group_rated").notNull().default(false),
    windowStart: timestamp("window_start"),
    windowEnd: timestamp("window_end"),
    playersAllowed: integer("players_allowed"),
    teamsAllowed: integer("teams_allowed"),
    poolCount: integer("pool_count"),
    tournamentShape: tournamentShapes("tournament_shape"),
    qualifiersPerPool: integer("qualifiers_per_pool"),
    /** A Social's Game length. Optional: it only runs the Live board's Round clock (ADR-0117). */
    matchMinutes: integer("match_minutes"),
    /** A Social's Court count, worked out from its size at create (ADR-0117). */
    courtCount: integer("court_count"),
    roundCount: integer("round_count"),
    drawPostedAt: timestamp("draw_posted_at"),
    /** King of the court: when the Organizer first posted the final order. */
    finalOrderPostedAt: timestamp("final_order_posted_at"),
    allowSoloRegister: boolean("allow_solo_register").notNull().default(true),
    /** Alone only: everyone signs up alone and the Organizer makes the teams (ADR-0096). */
    organizerMakesTeams: boolean("organizer_makes_teams")
      .notNull()
      .default(false),
    /** Alone only: when the Organizer last posted the teams. */
    teamsPostedAt: timestamp("teams_posted_at"),
    legacyPricePerPlayerCents: integer("price_per_player_cents"),
    pricePerPlayerFils: integer("price_per_player_fils"),
    /** Payments are tracked only while the Game also has a price. */
    trackPayments: boolean("track_payments").notNull().default(false),
    /** Football only: whoever holds a keeper spot owes nothing. */
    keepersPlayFree: boolean("keepers_play_free").notNull().default(false),
    levelMinTenths: integer("level_min_tenths"),
    levelMaxTenths: integer("level_max_tenths"),
    /** A label for who the Game is meant for. It gates no join. */
    genderTag: gameGenderTags("gender_tag"),
    sport: gameSports("sport").notNull().default(GameSportEnum.PADEL),
    sideSize: integer("side_size"),
    footballTeamsMethod: footballTeamsMethods("football_teams_method"),
    /** How the MVP is decided. A new Friendly game writes `vote`; every other format stays `none`. */
    mvpMode: mvpModes("mvp_mode").notNull().default("none"),
    /** The MVP, or the Organizer's current pick before the question settles. */
    mvpUserId: uuid("mvp_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    mvpDecidedBy: mvpDecidedBys("mvp_decided_by"),
    mvpDecidedAt: timestamp("mvp_decided_at"),
    /** The MVP question is final, with or without an MVP, and its Notification is sent. */
    mvpSettledAt: timestamp("mvp_settled_at"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    cancelledAt: timestamp("cancelled_at"),
    /** Played without a score: an Admin closed an ended Game nobody has the score of (ADR-0130). A score entered later wins. */
    playedWithoutScoreAt: timestamp("played_without_score_at"),
    registrationClosedAt: timestamp("registration_closed_at"),
    /** Set on a Challenge Game: the confirmed Challenge it came from. */
    challengeId: uuid("challenge_id").references(
      (): AnyPgColumn => challenges.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    seasonIdx: index("games_season_id_idx").on(table.seasonId),
    seriesWindowIdx: index("games_series_id_window_start_idx").on(
      table.seriesId,
      table.windowStart,
    ),
    groupWindowIdx: index("games_group_id_window_start_idx").on(
      table.groupId,
      table.windowStart,
    ),
    createdByIdx: index("games_created_by_idx").on(table.createdBy),
    windowStartIdx: index("games_window_start_idx").on(table.windowStart),
    createdAtIdx: index("games_created_at_idx").on(table.createdAt),
    cancelledAtIdx: index("games_cancelled_at_idx")
      .on(table.cancelledAt)
      .where(sql`${table.cancelledAt} is not null`),
    venueIdx: index("games_venue_id_idx").on(table.venueId),
    challengeIdx: index("games_challenge_id_idx").on(table.challengeId),
    sideSizeCheck: check(
      "games_side_size_check",
      sql`${table.sideSize} is null or ${table.sideSize} in (5, 6, 7, 8, 9, 11)`,
    ),
    footballSideSizeCheck: check(
      "games_football_side_size_check",
      sql`${table.sport} <> 'football' or ${table.sideSize} is not null`,
    ),
  }),
);

export const gameRelations = relations(games, ({ one, many }) => ({
  createdBy: one(user, { fields: [games.createdBy], references: [user.id] }),
  mvp: one(user, { fields: [games.mvpUserId], references: [user.id] }),
  group: one(groups, { fields: [games.groupId], references: [groups.id] }),
  season: one(groupSeasons, {
    fields: [games.seasonId],
    references: [groupSeasons.id],
  }),
  series: one(groupSeries, {
    fields: [games.seriesId],
    references: [groupSeries.id],
  }),
  venue: one(venues, { fields: [games.venueId], references: [venues.id] }),
  gameCourts: many(gameCourts),
  matches: many(matches),
  players: many(gamePlayers),
  teams: many(gameTeams),
  waitlist: many(gameWaitlist),
  memberInvites: many(gameMemberInvites),
  inviteLinks: many(gameInviteLinks),
  levelRangeRequests: many(gameLevelRangeRequests),
  joinRequests: many(gameJoinRequests),
  mvpVotes: many(gameMvpVotes),
  payments: many(gamePayments),
}));
