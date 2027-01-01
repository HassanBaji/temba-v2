import type { DbClient, DbTx } from "@repo/db";
import type {
  GameFormatEnum,
  GameRegistrationModeEnum,
  GameSportEnum,
} from "@repo/db";
// Value import required for `typeof games.$inferSelect` / `typeof matches.$inferSelect` (type-only import fails TS2749).
// eslint-disable-next-line @typescript-eslint/consistent-type-imports
import { games, matches } from "@repo/db";

import type {
  HubGameFootball,
  HubGameSeries,
  MyTournament,
} from "@repo/domain/hub-game-row";
import type { LevelBand } from "@repo/domain/level-bands";
import type { Sport } from "@repo/domain/sport";
import type { GameRatingScope } from "@repo/domain/game-rating-scope";
import type { GameGenderTag } from "@repo/domain/game-gender-tag";
import type { MvpMode } from "@repo/domain/marks";

export type RegistrationStatus = "open" | "full" | "closed" | "cancelled";

export type MatchRow = typeof matches.$inferSelect;

export type HubListSideOccupant = {
  userId: string;
  name: string;
  image: string | null;
  isViewer: boolean;
  eitherSide?: boolean;
  levelBand?: LevelBand | null;
};

export type HubListSide = {
  sideIndex: number;
  left: HubListSideOccupant | null;
  right: HubListSideOccupant | null;
};

export type HubListTournamentTeam = {
  gameTeamId: string;
  sideIndex: number | null;
  poolIndex: number | null;
  isViewerTeam: boolean;
  left: HubListSideOccupant | null;
  right: HubListSideOccupant | null;
};

export type HubListTournamentKnockout = {
  /** Knockout rounds in the tree: planned before the draw is posted. */
  roundCount: number | null;
  /** The Knockout round now being played, e.g. `Semi-finals`. */
  currentRoundName: string | null;
  /** The Champion's name, once the Final is won or awarded as a Walkover. */
  champion: string | null;
};

export type HubListTournament = {
  /** Pool Rounds, or Knockout rounds on Knockout only: planned before the draw is posted, the posted count after. */
  roundCount: number | null;
  drawPosted: boolean;
  allowSoloRegister: boolean;
  /** Game teams with at least one occupant: the viewer's first, then by side. */
  teams: HubListTournamentTeam[];
  /** Every side 1..teamsAllowed, for the join sheet. */
  joinSides: HubListSide[];
  /**
   * An Americano, or an Alone-only Social before its teams are posted: the
   * players signed up, in sign-up order (ADR-0094, ADR-0096). Null on every
   * other tournament.
   */
  alonePlayers: HubListSideOccupant[] | null;
  /** Null on a Groups only tournament. */
  knockout: HubListTournamentKnockout | null;
};

export type HubListPoolMatchOutcome = "won" | "lost" | "draw" | "cancelled";

export type HubListPoolMatch = {
  /** The Pool identifier shown after "group", as the tournament detail labels it. */
  poolLabel: string;
  poolSize: number;
  /** Null until the viewer's Game team has played a Pool Match. */
  viewerPosition: number | null;
  lastResult: {
    roundNumber: number;
    outcome: HubListPoolMatchOutcome;
    viewerSets: { viewer: number; opponent: number }[];
  } | null;
};

export type HubListKnockoutMatch = {
  round: number;
  roundCount: number;
};

export type HubListFootball = HubGameFootball;

export type HubListMyTournament = MyTournament;

export type HubListRow = {
  id: string;
  name: string | null;
  /** False when `name` is the window label the Game was created with. */
  hasCustomName?: boolean;
  format: GameFormatEnum | string;
  registrationMode: GameRegistrationModeEnum | string;
  sport: GameSportEnum | string | null;
  /** Null or omitted on a Game with no Gender tag. */
  genderTag?: string | null;
  /** Null or omitted on a Game that is no Edition of a Series. */
  series?: HubGameSeries | null;
  isPublic: boolean;
  /** On a Group's Game shown in Public: a new player asks the Group first (ADR-0122). */
  newPlayersAsk?: boolean;
  rated: boolean;
  ratingScope: GameRatingScope;
  groupId: string | null;
  groupName: string | null;
  startTime: Date;
  windowStart: Date | null;
  windowEnd: Date | null;
  venue: { id: string; name: string; city: string } | null;
  pricePerPlayerFils: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  registeredUserCount: number;
  playersAllowed: number | null;
  registeredTeamCount: number;
  teamsAllowed: number | null;
  registrationStatus: RegistrationStatus;
  isRegistered: boolean;
  isSeated: boolean;
  isWaitlisted: boolean;
  canRegister: boolean;
  canWaitlist: boolean;
  sides: HubListSide[];
  poolCount: number | null;
  tournamentShape: string | null;
  /** Null unless the Game is a drawn tournament. */
  tournament: HubListTournament | null;
  /** Set when My Games / Home expand a posted Pool or Knockout Match into its own row. */
  matchId: string | null;
  roundNumber: number | null;
  roundCount: number | null;
  courtName: string | null;
  /** Only on expanded Pool Match rows. */
  poolMatch: HubListPoolMatch | null;
  /** Only on expanded Knockout Match rows, which carry no Round number. */
  knockoutMatch: HubListKnockoutMatch | null;
  /** The viewer's Game team, group place and Rounds on a posted Groups only tournament. */
  myTournament?: HubListMyTournament | null;
  /** Only on football Games. */
  football?: HubListFootball | null;
  /** A Challenge Game: sides set by the Challenge, nobody joins. */
  challenge?: boolean;
  /** Organizers approve who joins (ADR-0121). */
  requiresApproval?: boolean;
  /** A Hidden Game: listed only for its Organizers and the players on it. */
  isHidden?: boolean;
  /** Joining sends a Game join request instead of taking the seat. */
  viewerNeedsApproval?: boolean;
  /** The viewer's Game join request still waits on the Organizers. */
  joinRequestPending?: boolean;
};

export type GameCreateGroupKind = "club" | "loose" | "none";

export type GameCreateVenueContext = {
  locked: boolean;
  groupKind: GameCreateGroupKind;
  linkedVenueId: string | null;
};

export type GameCreateVenueOption = {
  id: string;
  name: string;
  city: string;
  country: string;
  archivedAt: Date | null;
  /** A partner Venue hosts Public Games (ADR-0071). */
  isPartner: boolean;
  /** Venue sports: the sports the Venue is listed under (ADR-0124). */
  sports: Sport[];
  courts: { id: string; name: string; sport: Sport }[];
};

export type CreateFriendlyDb = DbClient | DbTx;

export type CreateFriendlyGameInput = {
  createdBy: string;
  name?: string | null;
  hasCustomName?: boolean;
  /** Null only for a Booking Game or a Public Game. */
  groupId: string | null;
  /** A Public Game (ADR-0071), or a Verified Group's Game shown in Public (ADR-0122). Omitted = private. */
  isPublic?: boolean;
  /** Shown in Public: false lets a new player join the Group straight away. Omitted = they ask first. */
  newPlayersAsk?: boolean;
  venueId: string;
  courtId?: string | null;
  windowStart: Date;
  windowEnd: Date;
  /** Moves the Temba Level. Omitted = rated. */
  rated?: boolean;
  /** Moves the Group Level (ADR-0053). Omitted = not group rated. */
  groupRated?: boolean;
  /** Null / omitted = unset. 0 = free. Positive = fils per User occupying a seat. */
  pricePerPlayerFils?: number | null;
  /** Null / omitted = that bound unset. 0 = Level 0.0. */
  levelMinTenths?: number | null;
  levelMaxTenths?: number | null;
  /** How the MVP is decided. Omitted = players vote. */
  mvpMode?: MvpMode;
  /** Omitted or null = no Gender tag. */
  genderTag?: GameGenderTag | null;
  /** Organizers approve who joins (ADR-0121). Omitted = off. */
  requiresApproval?: boolean;
  /** A Hidden Game (ADR-0121). Omitted = listed. */
  isHidden?: boolean;
  /** Only with a price above zero. Omitted = not tracked. */
  trackPayments?: boolean;
};

export type CreateFootballGameInput = {
  createdBy: string;
  name?: string | null;
  hasCustomName?: boolean;
  /** Null only for a Booking Game or a Public Game. */
  groupId: string | null;
  /** A Public Game (ADR-0071), or a Verified Group's Game shown in Public (ADR-0122). Omitted = private. */
  isPublic?: boolean;
  /** Shown in Public: false lets a new player join the Group straight away. Omitted = they ask first. */
  newPlayersAsk?: boolean;
  venueId: string;
  courtId?: string | null;
  windowStart: Date;
  windowEnd: Date;
  pricePerPlayerFils?: number | null;
  sideSize: number;
  playersAllowed: number;
  /** How the MVP is decided. Omitted = players vote. */
  mvpMode?: MvpMode;
  /** Omitted or null = no Gender tag. */
  genderTag?: GameGenderTag | null;
  /** Organizers approve who joins (ADR-0121). Omitted = off. */
  requiresApproval?: boolean;
  /** A Hidden Game (ADR-0121). Omitted = listed. */
  isHidden?: boolean;
  /** From `ratingFlagsAtCreate`. Omitted = moves nothing. */
  rated?: boolean;
  groupRated?: boolean;
  /** Only on a Game that counts for Temba Level (ADR-0069). */
  levelMinTenths?: number | null;
  levelMaxTenths?: number | null;
  /** Only with a price above zero. Omitted = not tracked. */
  trackPayments?: boolean;
  keepersPlayFree?: boolean;
};

export type CreateFriendlyGameResult = {
  game: typeof games.$inferSelect;
  matchId: string;
};

export type CreateGameInput = {
  createdBy: string;
  name?: string;
  customName?: string;
  /** Omitted only for a Public Game (ADR-0071). */
  groupId?: string;
  isPublic: boolean;
  /** Shown in Public: false lets a new player join the Group straight away. Omitted = they ask first. */
  newPlayersAsk?: boolean;
  /** A Public Game's sport. Omitted = padel. */
  sport?: Sport;
  /** False makes the Game Unrated (ADR-0053). Omitted = rated. */
  rated?: boolean;
  format: "friendly_game" | "americano" | "friendly_tournament";
  registrationMode: "individual" | "team_only";
  playersAllowed?: number;
  teamsAllowed?: number;
  sideSize?: number;
  windowStart: Date;
  windowEnd: Date;
  venueId: string;
  courtId?: string | null;
  courtIds?: string[];
  pricePerPlayerFils?: number | null;
  levelMinTenths?: number | null;
  levelMaxTenths?: number | null;
  /** Friendly game only. Omitted = players vote. */
  mvpMode?: MvpMode;
  /** Omitted or null = no Gender tag. */
  genderTag?: GameGenderTag | null;
  /** Organizers approve who joins (ADR-0121). Omitted = off. */
  requiresApproval?: boolean;
  /** A Hidden Game (ADR-0121). Omitted = listed. */
  isHidden?: boolean;
  /** Only with a price above zero. */
  trackPayments?: boolean;
  /** Football only, with tracking. */
  keepersPlayFree?: boolean;
  /** One of the Group's running Series. */
  seriesId?: string;
};

export type SeatPosition = "left" | "right";

/** A Position, or `either` for a User who joins a Game team without picking one. */
export type SeatChoice = SeatPosition | "either";

export type SeatOccupant = {
  userId: string;
  name: string;
  image: string | null;
  /** Chose Either side rather than a Position. */
  eitherSide: boolean;
  /** The Organizer who set this Game team's sides, if one did. */
  sideSetByUserId: string | null;
};

export type GameSide = {
  sideIndex: number;
  gameTeamId: string | null;
  left: SeatOccupant | null;
  right: SeatOccupant | null;
};

export type VacatedSeat = {
  sideIndex: number;
  position: SeatPosition;
};

export type AdmitDb = DbClient | DbTx;

export type AdmitDoor = "register" | "promote" | "organizer_add";

export type AdmitParty =
  | {
      kind: "user";
      userId: string;
      seat?: { sideIndex: number; position: SeatChoice };
    }
  | {
      kind: "pair";
      userIds: readonly [string, string];
      sideIndex: number;
      callerPosition: SeatPosition;
    }
  | { kind: "team"; teamId: string };

export type AdmitReason =
  | "full"
  | "registration_closed"
  | "join_frozen"
  | "already_on_game"
  | "seat_required"
  | "no_vacant_side"
  | "team_not_found"
  | "team_incomplete"
  | "team_already_on_game"
  | "level_range"
  | "cancelled";

export type AdmitPlacement =
  | {
      kind: "user";
      userId: string;
      sideIndex?: number;
      position?: SeatPosition;
    }
  | {
      kind: "pair";
      userIds: readonly [string, string];
      sideIndex: number;
    }
  | { kind: "team"; teamId: string; sideIndex: number };

export type AdmitResult =
  | { ok: true; placement: AdmitPlacement }
  | { ok: false; reason: AdmitReason };

export type TournamentMatchInput = {
  startTime: Date | null;
  endTime: Date | null;
  durationInMinutes: number | null;
  courtId: string | null;
  slot1GameTeamId: string | null;
  slot2GameTeamId: string | null;
};

export type MatchUpdateInput = {
  startTime?: Date | null;
  endTime?: Date | null;
  durationInMinutes?: number | null;
  courtId?: string | null;
  slot1GameTeamId?: string | null;
  slot2GameTeamId?: string | null;
};
