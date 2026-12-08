import { plural } from "../../plural";

export const publicGames = {
  header: {
    groupTitle: "Group game",
    publicTitle: "Public game",
    membersOnly: "For the members of one of your groups.",
    shownInPublic: "For your group, and shown in Public too.",
    noGroup: "No group. Anyone on Temba can find it in Public.",
    inGroup: (group: string) => `In ${group}.`,
    inGroupAtVenue: (group: string, venue: string) =>
      `In ${group}, at ${venue}.`,
  },
  who: {
    title: "Who it is for",
    withGroup: "With a group",
    withGroupNote: "Members, or open it up",
    noGroup: "No group",
    noGroupNote: "Anyone on Temba",
  },
  facts: {
    label: "What this choice means",
    whoCanJoin: "Who can join",
    shownIn: "Shown in",
    countsToward: "Counts toward",
    members: "Members of the group",
    membersAndJoiners: "Members, and anyone who joins",
    insideRange: "Anyone inside the range you set",
    groupOnly: "The group only",
    groupAndPublic: "The group and Public",
    public: "Public",
    groupStanding: "That group’s standing",
    publicRatingAtVerified: "Public rating, at verified venues",
    publicRating: "Public rating",
    nothing: "Nothing, it is a friendly",
  },
  show: {
    title: "Show it in Public too",
    note: "Anyone can find it. They join the group to take a seat.",
  },
  newPlayers: {
    title: "New players",
    ask: "Ask me first",
    open: "Join straight away",
  },
  group: {
    fromGroup: "From the group",
    members: (n: number) =>
      plural("en", n, { one: "1 member", other: "{n} members" }),
    venueGroup: (members: string) => `${members}, the venue’s own group`,
    lockedA11y: (name: string, meta: string) =>
      `${name}, ${meta}. Set by the group you started from.`,
  },
  venue: {
    setByGroup: "Set by the group",
    belongsToVenue:
      "This group belongs to the venue, so its games are played here.",
    verified: (city: string) =>
      `Verified venue, ${city}. Counts toward public rating`,
    friendly: (city: string) => `${city}. A friendly here`,
    verifiedLocked: (city: string) => `Verified venue, ${city}`,
    anyVenueNote:
      "Any venue works. At a verified venue the result is confirmed, so the game counts toward the public rating.",
    noVerifiedNote: (sport: string) =>
      `Any venue works. There is no verified venue for ${sport} yet, so a public ${sport} game is a friendly for now.`,
    allCount: (n: number) =>
      plural("en", n, { one: "All 1 venue", other: "All {n} venues" }),
    noneForSport: (sport: string) => `No venue offers ${sport} yet.`,
  },
  range: {
    title: "Rating range",
    helper:
      "Players outside the range, or with no rating yet, ask to join and you decide.",
    needed:
      "A game with no group needs a range, since anyone can take a seat. The rest is optional.",
    pick: "Set a rating range, from and to",
  },
  review: {
    openTo: "Open to",
    anyoneRated: (range: string) => `Anyone on Temba, rated ${range}`,
    anyone: "Anyone on Temba",
    members: "Members of the group",
    membersAndJoiners: "Members, and anyone who joins",
    venueVerified: (venue: string) => `${venue}, verified`,
  },
  card: {
    publicGame: "Public game",
    joinGroupToPlay: "Join the group to play",
    organizerApproves: "Organizer approves",
    joinStraightAway: "Join straight away",
    rated: (range: string) => `Rated ${range}`,
    anyRating: "Any rating",
    friendly: "Friendly",
    countsPublicRating: "Counts toward public rating",
    originA11y: (origin: string) => `From ${origin}`,
  },
  door: {
    note: "This is the group’s game. Taking a seat makes you a member, so you see its next games and its standing.",
    joinAndPlay: "Join the group and play",
    joinOnly: "Just join the group",
    approves: (name: string) =>
      `${name} approves new players. Your seat is held until then.`,
    approvesNoName:
      "An organizer approves new players. Your seat is held until then.",
    straightAway: "You join the group and take a seat at once.",
    fullStraightAway:
      "The game is full. You join the group and go on the waitlist.",
    requestSentHeld: "Request sent. A seat is held for you.",
    requestSent: "Request sent.",
    asked: (name: string) =>
      `${name} has been asked. You will get a notification either way.`,
    askedNoName:
      "The organizers have been asked. You will get a notification either way.",
    withdraw: "Withdraw the request",
    withdrawing: "Withdrawing…",
    joining: "Joining…",
    blocked: "You can’t join this group.",
    openGroup: (name: string) => `Open ${name}`,
    ratingAny: "Any, the group balances teams",
    toast: {
      seated: "You joined the group and took a seat.",
      waitlisted:
        "You joined the group. The game is full, so you’re on the waitlist.",
      joined: "You joined the group.",
      joinedNoSeat: "You joined the group. Take a seat when you’re ready.",
      requested: "Request sent.",
      withdrawn: "Request withdrawn.",
    },
  },
  requests: {
    fromPublic: "From Public",
    newCount: (n: number) =>
      plural("en", n, { one: "1 new", other: "{n} new" }),
    joinAndPlay: "Wants to join the group and play this game.",
    joinAndPlayOn: (day: string) => `Wants to join the group and play ${day}.`,
    joinOnly: "Wants to join the group only.",
    rated: (level: string) => `Rated ${level}`,
    noRating: "No rating yet",
    approveNote:
      "Approving makes the player a member and gives them the seat that is held.",
  },
  settings: {
    shownIn: "Shown in",
    newPlayers: "New players",
    seatsHeld: "Seats held",
  },
  errors: {
    operatorOnly: "Only Temba staff can create a public game for now",
    needsRange: "A public game needs a rating range, from and to",
    venueSport: "This Venue does not offer that sport",
    verifiedGroupOnly: "Only a Verified Group can show a Game in Public",
    hiddenNotPublic: "A Game shown in Public cannot be hidden",
    joinGroupToPlay: "Join the group to take a seat on this Game",
    notShownInPublic: "This Game is not shown in Public",
  },
};
