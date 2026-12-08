import type { PublicGameDoor } from "./game-audience";
import {
  friendlyGameCanMintInvite,
  friendlyGameCtaFamily,
  friendlyGameFooterCanLeaveGame,
  friendlyGameOverflowItems,
  vacantJoinSeats,
  type FriendlyGameCtaFamily,
  type FriendlyGameCtaPhase,
  type FriendlyGameOverflowItem,
} from "./friendly-game-cta";
import { viewerSidePartnerName } from "./friendly-game-partner";
import type { LowerBandImpact, ProveItImpact } from "./game-rating-impact";
import type { ScoreEntry } from "./score-review";
import type { GameRatingScope } from "./game-rating-scope";
import type { LevelBand } from "./level-bands";
import type { MemberNicknameData } from "./member-nickname";
import type { RatingWindowMode, RatingWindowState } from "./performance-rating";

export type FriendlyGameDetailsSeat = {
  userId: string;
  name: string;
  /** The Member nickname on a private Group Game, when the viewer may see it. */
  nickname?: MemberNicknameData | null;
  image: string | null;
  levelBand: LevelBand | null;
  unclaimed?: boolean;
  guest?: boolean;
  phoneMasked?: string | null;
  /** E.164, sent only to a Group approver for a current member (ADR-0078). */
  phoneNumber?: string | null;
  /** The viewer may fix this Unclaimed player's name here. */
  canRename?: boolean;
  /** Joined without picking a Position. */
  eitherSide?: boolean;
};

export type FriendlyGameDetailsSide = {
  sideIndex: number;
  gameTeamId: string | null;
  left: FriendlyGameDetailsSeat | null;
  right: FriendlyGameDetailsSeat | null;
};

export type FriendlyGameDetailsSet = {
  id: string;
  slot1GamesWon: number | null;
  slot2GamesWon: number | null;
};

export type FriendlyGameDetailsMatch = {
  id: string;
  startTime: Date | null;
  durationInMinutes: number | null;
  courtName: string | null;
  status: string | null;
  stoodUnconfirmed?: boolean;
  /** The Verifier who stamped the score (ADR-0072). */
  stamp?: { verifierName: string } | null;
  /** The viewer is a Verifier of the Venue who may stamp it now. */
  canStamp?: boolean;
  /** The viewer is a seated player who may dispute the counted result. */
  canDispute?: boolean;
  /** The Match dispute waiting on an Operator. */
  openDispute?: { raisedByViewer: boolean } | null;
  slot1GameTeamId: string | null;
  slot2GameTeamId: string | null;
  canScoreSets: boolean;
  outcome: {
    slot1SetWins: number;
    slot2SetWins: number;
    result: "slot1" | "slot2" | "draw" | "none";
  };
  sets: FriendlyGameDetailsSet[];
};

export type FriendlyGameDetailsConfirmation = {
  confirmedUserIds: string[];
  requiredUserIds: string[];
  viewerHasConfirmed: boolean;
  sideConfirmedUserIds?: string[];
  scoreEntry?: ScoreEntry | null;
  confirmedAt: Date | null;
  organizerSides?: { slot: 1 | 2; confirmed: boolean }[];
  confirmedByOrganizer?: boolean;
  scoreStood?: boolean;
  viewerConfirmsAsOrganizer?: boolean;
};

export type FriendlyGameDetailsRatingImpact = {
  levelChange: number;
  newLevel: number;
  muBefore: number;
  muAfter: number;
  newLevelBand: LevelBand;
  isProvisional: boolean;
  ratedMatchesRemainingToConfirm: number | null;
  proveIt?: ProveItImpact | null;
  lowerBand?: LowerBandImpact | null;
  heldAt?: LevelBand | null;
};

export type FriendlyGameDetailsLevelRangeRequest = {
  status: string;
};

export type FriendlyGameDetailsBooking = {
  id: string;
  courtName: string;
  startsAt: Date;
  endsAt: Date;
  heldByViewer: boolean;
};

export type FriendlyGameDetails = {
  id: string;
  name: string | null;
  hasCustomName?: boolean;
  format: string;
  registrationMode: string;
  sport: string | null;
  groupId: string | null;
  groupName: string | null;
  venue: {
    name: string;
    city: string | null;
  } | null;
  windowStart: Date | null;
  windowEnd: Date | null;
  pricePerPlayerFils: number | null;
  /** Payments are tracked only with a price above zero. */
  trackPayments: boolean;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  genderTag?: string | null;
  playersAllowed: number | null;
  cancelledAt: Date | null;
  registrationClosedAt: Date | null;
  isOrganizer: boolean;
  viewerUserId: string;
  isRegistered: boolean;
  isSeated: boolean;
  isWaitlisted: boolean;
  waitlistPlace: number | null;
  registrationStatus: string;
  canRegister: boolean;
  canWaitlist: boolean;
  canMove: boolean;
  canLeave: boolean;
  registeredUserCount: number;
  viewerLevelTenths: number | null;
  canRequestLevelRange: boolean;
  levelRangeRequest: FriendlyGameDetailsLevelRangeRequest | null;
  /** Organizers approve who joins (ADR-0121). */
  requiresApproval?: boolean;
  /** A Hidden Game: listed only for its Organizers and the players on it. */
  isHidden?: boolean;
  /** Joining sends a Game join request instead of taking the seat. */
  viewerNeedsApproval?: boolean;
  /** The Group door of a Group's Game shown in Public, for a viewer who is not a member (ADR-0122). */
  publicDoor?: PublicGameDoor | null;
  /** On a Group's Game shown in Public: a new player asks the Group first (ADR-0122). */
  newPlayersAsk?: boolean;
  /** The viewer's own Game join request, while it waits or after a decline. */
  joinRequest?: { id: string; status: string } | null;
  matches: FriendlyGameDetailsMatch[];
  sides: FriendlyGameDetailsSide[];
  phase: FriendlyGameCtaPhase | null;
  matchResultConfirmation: FriendlyGameDetailsConfirmation | null;
  rated: boolean;
  ratingScope?: GameRatingScope;
  isPublic?: boolean;
  confirmWindow?: {
    closesAt: Date;
    viewerMayConfirm: boolean;
    counts?: boolean;
  } | null;
  booking?: FriendlyGameDetailsBooking | null;
  ratingImpact: FriendlyGameDetailsRatingImpact | null;
  /** The Match's Rating window and whether the viewer may rate on it (ADR-0095). */
  ratingWindow?: {
    matchId: string;
    mode: RatingWindowMode;
    state: RatingWindowState;
    closesAt: Date;
    viewerMayRate: boolean;
    countsForLevel: boolean;
    sport: "padel" | "football";
  } | null;
  canReportWrongScore: { eligible: boolean; reason?: string } | null;
};

export type FriendlyGameDetailsPlan<
  Match extends FriendlyGameDetailsMatch = FriendlyGameDetailsMatch,
> = {
  firstMatch: Match | undefined;
  canScoreSets: boolean;
  viewerGameTeamId: string | null;
  partnerBesideName: string | null;
  winningGameTeamId: string | null;
  canMintInvite: boolean;
  ctaFamily: FriendlyGameCtaFamily;
  overflowItems: FriendlyGameOverflowItem[];
  canLeaveGame: boolean;
};

/** Whether the viewer may fix the name of the Unclaimed player in this seat. */
export function seatedPlayerCanRename(
  sides: readonly FriendlyGameDetailsSide[],
  userId: string,
) {
  return sides.some((side) =>
    [side.left, side.right].some(
      (seat) => seat?.userId === userId && seat.canRename === true,
    ),
  );
}

export function friendlyGameDetailsPlan<Game extends FriendlyGameDetails>(
  game: Game,
): FriendlyGameDetailsPlan<Game["matches"][number]> {
  const firstMatch = game.matches[0];
  const canScoreSets = game.matches.some((match) => match.canScoreSets);
  const viewerGameTeamId =
    game.sides.find(
      (side) =>
        side.left?.userId === game.viewerUserId ||
        side.right?.userId === game.viewerUserId,
    )?.gameTeamId ?? null;
  const winningGameTeamId =
    game.phase === "final" && firstMatch
      ? firstMatch.outcome.result === "slot1"
        ? firstMatch.slot1GameTeamId
        : firstMatch.outcome.result === "slot2"
          ? firstMatch.slot2GameTeamId
          : null
      : null;
  const canMintInvite = friendlyGameCanMintInvite(game);

  return {
    firstMatch,
    canScoreSets,
    viewerGameTeamId,
    partnerBesideName: viewerSidePartnerName({
      viewerUserId: game.viewerUserId,
      sides: game.sides,
    }),
    winningGameTeamId,
    canMintInvite,
    ctaFamily: friendlyGameCtaFamily({
      cancelled: Boolean(game.cancelledAt),
      phase: game.phase,
      canScoreSets,
      canWaitlist: game.canWaitlist,
      isWaitlisted: game.isWaitlisted,
      waitlistPlace: game.waitlistPlace,
      canRegister: game.canRegister,
      isSeated: game.isSeated,
      isRegistered: game.isRegistered,
      canMintInvite,
      vacantSeatCount: vacantJoinSeats(game.sides).length,
      ratingImpact: game.ratingImpact,
    }),
    overflowItems: friendlyGameOverflowItems({
      isOrganizer: game.isOrganizer,
      cancelled: Boolean(game.cancelledAt),
      registrationClosed: Boolean(game.registrationClosedAt),
      canMintInvite,
      isWaitlisted: game.isWaitlisted,
    }),
    canLeaveGame: friendlyGameFooterCanLeaveGame({
      isSeated: game.isSeated,
      isRegistered: game.isRegistered,
      canLeave: game.canLeave,
      isWaitlisted: game.isWaitlisted,
    }),
  };
}
