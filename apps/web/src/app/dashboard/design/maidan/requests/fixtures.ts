import type { PostedAcceptInput } from "@repo/domain/challenge-accept";
import type {
  ChallengeCardInput,
  ChallengePostedTerms,
} from "@repo/domain/challenge-card";
import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import {
  initialRequestForm,
  type RequestFormOptions,
  type RequestFormState,
  type RequestFormTeam,
} from "@repo/domain/challenge-request-form";

import type { OperatorVenues } from "~/components/challenge-requests/operator-queue-model";
import type {
  ChallengeDetailGame,
  ChallengeDetailInput,
} from "~/components/challenges/challenge-detail-view";

/** A Thursday morning in Bahrain, as the Maidan preview's: every date here is read from it. */
export const REQUESTS_PREVIEW_NOW = new Date("2026-12-10T06:00:00.000Z");

const ARAD = { id: "venue-arad", name: "Arad Fort Pitch", city: "Arad" };
const GALALI = {
  id: "venue-galali",
  name: "Galali Soccer Complex",
  city: null,
};
const SEEF_PADEL = { id: "venue-seef", name: "Seef Padel", city: "Seef" };
const AMWAJ_PADEL = { id: "venue-amwaj", name: "Amwaj Courts", city: "Amwaj" };

const GOOZ = { id: "team-gooz", displayName: "Gooz FC" };
const OLD_BOYS = { id: "team-old-boys", displayName: "Arad Old Boys" };
const SEEF_DUO = { id: "team-seef", displayName: "Seef Duo" };
const LIONS = { id: "team-lions", displayName: "Karbabad Lions" };
const BUDAIYA = { id: "team-budaiya", displayName: "Budaiya United" };

/** A start in Bahrain, three hours ahead of UTC all year. */
function bahrain(day: string, time: string) {
  return new Date(`${day}T${time}:00+03:00`);
}

function request(
  id: string,
  asked: ChallengeRequestRowInput["asked"],
  patch: Partial<ChallengeRequestRowInput> &
    Pick<ChallengeRequestRowInput, "state" | "createdAt">,
): ChallengeRequestRowInput {
  return {
    id,
    sport: "football",
    team: GOOZ,
    requestedBy: { id: "user-hh", name: "Hassan Haji" },
    sideSize: 6,
    levelMinTenths: null,
    levelMaxTenths: null,
    durationMinutes: 60,
    note: null,
    asked,
    suggestion: null,
    terms: asked,
    declineReason: null,
    rematchTeam: null,
    challenge: null,
    updatedAt: patch.createdAt,
    ...patch,
  };
}

const suggestedStart = bahrain("2026-12-12", "19:00");

/** Temba moved Friday's 9:00 PM to Saturday at 7:00 PM, and waits for the Team's answer. */
const suggested = request(
  "request-suggested",
  { venue: ARAD, startsAt: bahrain("2026-12-11", "21:00") },
  {
    state: "suggested",
    sideSize: 7,
    suggestion: { venue: ARAD, startsAt: suggestedStart, accepted: false },
    terms: { venue: ARAD, startsAt: suggestedStart },
    createdAt: bahrain("2026-12-08", "10:00"),
    updatedAt: bahrain("2026-12-09", "16:00"),
  },
);

const withTemba = request(
  "request-with-temba",
  { venue: GALALI, startsAt: bahrain("2026-12-15", "20:00") },
  {
    state: "requested",
    note: "Friendly game, we bring bibs and a ball.",
    createdAt: bahrain("2026-12-09", "18:30"),
  },
);

const booking = request(
  "request-booking",
  { venue: ARAD, startsAt: bahrain("2026-12-17", "21:00") },
  {
    state: "booking",
    sideSize: 7,
    rematchTeam: LIONS,
    createdAt: bahrain("2026-12-07", "12:00"),
    updatedAt: bahrain("2026-12-08", "09:00"),
  },
);

const onBoard = request(
  "request-on-board",
  { venue: GALALI, startsAt: bahrain("2026-12-18", "20:30") },
  {
    state: "posted",
    team: OLD_BOYS,
    sideSize: 5,
    challenge: {
      id: "challenge-on-board",
      state: "open",
      gameId: null,
      pricePerPlayerFils: 1500,
      court: { id: "court-galali-a", name: "Pitch A" },
      opponent: null,
    },
    createdAt: bahrain("2026-12-04", "11:00"),
    updatedAt: bahrain("2026-12-06", "15:00"),
  },
);

const becameGame = request(
  "request-game",
  { venue: ARAD, startsAt: bahrain("2026-12-13", "20:00") },
  {
    state: "posted",
    sideSize: 7,
    challenge: {
      id: "challenge-game",
      state: "confirmed",
      gameId: "game-gooz-lions",
      pricePerPlayerFils: 1500,
      court: { id: "court-arad-2", name: "Pitch 2" },
      opponent: LIONS,
    },
    createdAt: bahrain("2026-12-01", "09:00"),
    updatedAt: bahrain("2026-12-09", "20:00"),
  },
);

const declined = request(
  "request-declined",
  { venue: ARAD, startsAt: bahrain("2026-12-05", "20:00") },
  {
    state: "declined",
    declineReason: "The pitch is closed that evening.",
    createdAt: bahrain("2026-12-02", "13:00"),
    updatedAt: bahrain("2026-12-03", "10:00"),
  },
);

const withdrawn = request(
  "request-withdrawn",
  { venue: GALALI, startsAt: bahrain("2026-12-04", "19:30") },
  {
    state: "withdrawn",
    createdAt: bahrain("2026-11-29", "17:00"),
    updatedAt: bahrain("2026-11-30", "08:00"),
  },
);

const padelAsked = request(
  "request-padel",
  { venue: SEEF_PADEL, startsAt: bahrain("2026-12-14", "19:30") },
  {
    state: "requested",
    sport: "padel",
    team: SEEF_DUO,
    sideSize: null,
    levelMinTenths: 30,
    levelMaxTenths: 40,
    durationMinutes: 90,
    createdAt: bahrain("2026-12-10", "08:00"),
  },
);

const padelBooking = request(
  "request-padel-booking",
  { venue: AMWAJ_PADEL, startsAt: bahrain("2026-12-16", "20:00") },
  {
    state: "booking",
    sport: "padel",
    team: SEEF_DUO,
    sideSize: null,
    durationMinutes: 90,
    createdAt: bahrain("2026-12-08", "21:00"),
    updatedAt: bahrain("2026-12-09", "11:00"),
  },
);

const acceptedStart = bahrain("2026-12-17", "20:00");

/** The Team took Temba's new time and Venue: the queue still says what it first asked for. */
const bookingMoved = request(
  "request-booking-moved",
  { venue: GALALI, startsAt: bahrain("2026-12-16", "21:00") },
  {
    state: "booking",
    team: BUDAIYA,
    requestedBy: { id: "user-am", name: "Ali Mansoor" },
    suggestion: { venue: ARAD, startsAt: acceptedStart, accepted: true },
    terms: { venue: ARAD, startsAt: acceptedStart },
    createdAt: bahrain("2026-12-06", "14:00"),
    updatedAt: bahrain("2026-12-09", "19:00"),
  },
);

/** Design 3c: one new time to answer, one with Temba, one booking, one on the board, three that are over. */
export const footballRequests: ChallengeRequestRowInput[] = [
  suggested,
  withTemba,
  booking,
  onBoard,
  becameGame,
  declined,
  withdrawn,
];

export const padelRequests: ChallengeRequestRowInput[] = [
  padelAsked,
  padelBooking,
];

/** The Operator's queue: both sports, at least one request in every section. */
export const operatorRequests: ChallengeRequestRowInput[] = [
  withTemba,
  padelAsked,
  suggested,
  booking,
  bookingMoved,
  onBoard,
  becameGame,
  declined,
  withdrawn,
];

export const operatorVenues: OperatorVenues = {
  football: [
    {
      ...ARAD,
      courts: [
        { id: "court-arad-1", name: "Pitch 1" },
        { id: "court-arad-2", name: "Pitch 2" },
      ],
    },
    { ...GALALI, courts: [{ id: "court-galali-a", name: "Pitch A" }] },
  ],
  padel: [
    {
      ...SEEF_PADEL,
      courts: [
        { id: "court-seef-1", name: "Court 1" },
        { id: "court-seef-2", name: "Court 2" },
      ],
    },
    { ...AMWAJ_PADEL, courts: [] },
  ],
};

/** The requests the three Operator dialogs answer. */
export const suggestRequest = withTemba;
export const postRequest = booking;
export const declineRequest = padelAsked;

const goozTeam: RequestFormTeam = {
  id: GOOZ.id,
  displayName: GOOZ.displayName,
  sport: "football",
  rosterCount: 14,
  teamLevel: { tenths: 32, level: "3.2", band: "C", ovr: 68 },
  members: [
    { name: "Hassan Haji", isViewer: true },
    { name: "Yousif Kadhem" },
    { name: "Ali Mansoor" },
  ],
  playedTeams: [],
  liveCount: 3,
  canRequest: false,
};

const oldBoysTeam: RequestFormTeam = {
  id: OLD_BOYS.id,
  displayName: OLD_BOYS.displayName,
  sport: "football",
  rosterCount: 9,
  teamLevel: { tenths: 29, level: "2.9", band: "C-", ovr: 64 },
  members: [
    { name: "Hassan Haji", isViewer: true },
    { name: "Jassim Rashed" },
    { name: "Sayed Mahdi" },
  ],
  playedTeams: [
    {
      id: LIONS.id,
      displayName: LIONS.displayName,
      teamLevel: { tenths: 30 },
      lastGame: { sideSize: 7, venueId: ARAD.id },
    },
    {
      id: BUDAIYA.id,
      displayName: BUDAIYA.displayName,
      teamLevel: { tenths: 27 },
      lastGame: { sideSize: 6, venueId: GALALI.id },
    },
  ],
  liveCount: 1,
  canRequest: true,
};

const seefDuoTeam: RequestFormTeam = {
  id: SEEF_DUO.id,
  displayName: SEEF_DUO.displayName,
  sport: "padel",
  rosterCount: 2,
  teamLevel: { tenths: 34, level: "3.4", band: "C" },
  members: [{ name: "Hassan Haji", isViewer: true }, { name: "Khalid Janahi" }],
  playedTeams: [],
  liveCount: 0,
  canRequest: true,
};

/** What the request form opens on: Gooz FC holds its three requests, so only Arad Old Boys may ask. */
export const formOptions: RequestFormOptions = {
  teams: [goozTeam, oldBoysTeam, seefDuoTeam],
  venues: { football: [ARAD, GALALI], padel: [SEEF_PADEL, AMWAJ_PADEL] },
  defaultDurationMinutes: { padel: 90, football: 60 },
  liveCap: 3,
  minLeadHours: 24,
  maxDaysAhead: 30,
};

/** Arad Old Boys picked from a link, and nothing else yet: the send attempt finds three problems. */
export const footballForm: RequestFormState = initialRequestForm(formOptions, {
  sport: "football",
  teamId: OLD_BOYS.id,
});

export const padelForm: RequestFormState = initialRequestForm(formOptions, {
  sport: "padel",
});

/** A Rematch with Karbabad Lions, ready to send. */
export const rematchForm: RequestFormState = {
  ...initialRequestForm(formOptions, {
    sport: "football",
    teamId: OLD_BOYS.id,
    rematchTeamId: LIONS.id,
  }),
  date: "2026-12-18",
  time: 20 * 60 + 30,
  note: "Same pitch as last time. Loser buys the karak.",
};

const boardMembers = [
  "Ali Mansoor",
  "Hussain Abbas",
  "Noor Salman",
  "Omar Aziz",
  "Faisal Buali",
  "Talal Yusuf",
  "Ebrahim Saleh",
].map((name) => ({ name }));

const postedTerms: ChallengePostedTerms = {
  venue: ARAD,
  court: { id: "court-arad-2", name: "Pitch 2" },
  startsAt: bahrain("2026-12-11", "21:00"),
  pricePerPlayerFils: 1500,
};

/** A Challenge Temba posted: its start, place, Format and price are set, and Accept makes it a Game. */
export const postedCard: ChallengeCardInput = {
  id: "challenge-posted",
  sport: "football",
  sideSize: 7,
  levelMinTenths: null,
  levelMaxTenths: null,
  days: [],
  timings: [],
  exactSlots: [],
  venues: [],
  note: "We press high and play to the whistle.",
  proposalCount: 0,
  expiresAt: bahrain("2026-12-11", "20:00"),
  team: {
    displayName: BUDAIYA.displayName,
    rosterCount: 12,
    teamLevel: { level: "3.4", band: "C", ovr: 72 },
    members: boardMembers,
  },
  viewer: { ineligibleReason: null },
  posted: postedTerms,
};

/** A Challenge a Team posted itself before requests: what it prefers, and Proposals. */
export const preferenceCard: ChallengeCardInput = {
  id: "challenge-preference",
  sport: "football",
  sideSize: 6,
  levelMinTenths: null,
  levelMaxTenths: null,
  days: ["tue", "thu"],
  timings: ["evening"],
  exactSlots: [bahrain("2026-12-12", "19:00")],
  venues: [{ name: ARAD.name }, { name: GALALI.name }],
  note: "Looking for a steady weekly game.",
  proposalCount: 2,
  expiresAt: bahrain("2026-12-15", "09:00"),
  team: {
    displayName: LIONS.displayName,
    rosterCount: 11,
    teamLevel: { level: "3.0", band: "C", ovr: 66 },
    members: boardMembers.slice(0, 6),
  },
  viewer: { ineligibleReason: null },
};

function acceptInput(viewer: PostedAcceptInput["viewer"]): PostedAcceptInput {
  return {
    sport: "football",
    sideSize: 7,
    team: { displayName: BUDAIYA.displayName },
    posted: postedTerms,
    viewer,
  };
}

export const acceptOneTeam = acceptInput({
  eligibleTeams: [GOOZ],
  ineligibleReason: null,
});

export const acceptTwoTeams = acceptInput({
  eligibleTeams: [GOOZ, OLD_BOYS],
  ineligibleReason: null,
});

/** The viewer's Roster cannot field a seven: no Team may accept, and the sheet says why. */
export const acceptBlocked = acceptInput({
  eligibleTeams: [],
  ineligibleReason: "roster_short",
});

export const acceptNoTeam = acceptInput({
  eligibleTeams: [],
  ineligibleReason: "no_team",
});

function face(
  team: { id: string; displayName: string },
  ovr: number,
  members: readonly (readonly [name: string, isViewer?: boolean])[],
): ChallengeDetailInput["teamFaces"][number] {
  return {
    id: team.id,
    displayName: team.displayName,
    sport: "football",
    rosterCount: 12,
    teamLevel: { band: "C", ovr },
    members: members.map(([name, isViewer = false]) => ({ name, isViewer })),
  };
}

const budaiyaFace = face(BUDAIYA, 72, [["Ali Mansoor"], ["Hussain Abbas"]]);
const goozFace = face(GOOZ, 68, [["Hassan Haji", true], ["Yousif Ali"]]);

/** The posted Challenge on its own page, read by the captain of a Team that may accept. */
export const postedDetail: ChallengeDetailInput = {
  ...postedCard,
  state: "open",
  createdAt: bahrain("2026-12-08", "10:00"),
  postedBy: { name: "Ali Mansoor" },
  team: {
    ...postedCard.team,
    id: BUDAIYA.id,
    teamLevel: { level: "3.4", band: "C", ovr: 72 },
    record: { wins: 6, draws: 1, losses: 3 },
  },
  teamFaces: [budaiyaFace, goozFace],
  viewer: {
    eligibleTeams: [GOOZ],
    ineligibleReason: null,
    actsForPoster: false,
  },
  viewerEligibleTeams: [GOOZ],
  viewerProposals: [],
  proposalQueue: [],
  viewerCanDecide: false,
  viewerCanWithdraw: false,
};

function unableToAccept(
  ineligibleReason: ChallengeDetailInput["viewer"]["ineligibleReason"],
): ChallengeDetailInput {
  return {
    ...postedDetail,
    viewer: { eligibleTeams: [], ineligibleReason, actsForPoster: false },
    viewerEligibleTeams: [],
  };
}

/** The viewer's Roster cannot field a seven: Accept is there, held, under why. */
export const postedDetailBlocked = unableToAccept("roster_short");

export const postedDetailNoTeam = unableToAccept("no_team");

/** The Team that asked for it: it reads that it is on the board, and may withdraw it. */
export const postedDetailOwner: ChallengeDetailInput = {
  ...postedDetail,
  teamFaces: [face(BUDAIYA, 72, [["Ali Mansoor", true], ["Hussain Abbas"]])],
  viewer: { eligibleTeams: [], ineligibleReason: "own", actsForPoster: true },
  viewerEligibleTeams: [],
  viewerCanWithdraw: true,
};

/** Gooz FC accepted it an hour ago: the Challenge is settled, and the Game is tomorrow. */
export const acceptedDetail: ChallengeDetailInput = {
  ...postedDetail,
  state: "confirmed",
};

export const acceptedGame: ChallengeDetailGame = {
  id: "game-budaiya-gooz",
  sport: "football",
  startsAt: postedTerms.startsAt,
  endsAt: bahrain("2026-12-11", "22:00"),
  cancelled: false,
  venue: postedTerms.venue,
  court: postedTerms.court,
  pricePerPlayerFils: postedTerms.pricePerPlayerFils,
  proposedBy: { name: "Hassan Haji", isViewer: true, teamId: GOOZ.id },
  confirmedBy: { name: null },
  confirmedAt: bahrain("2026-12-10", "08:00"),
  posted: { requestedBy: { name: "Ali Mansoor", isViewer: false } },
  sides: [
    { teamId: BUDAIYA.id, displayName: BUDAIYA.displayName },
    { teamId: GOOZ.id, displayName: GOOZ.displayName },
  ],
};
