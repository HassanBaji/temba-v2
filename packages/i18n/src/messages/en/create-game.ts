import { plural } from "../../plural";

export const createGame = {
  court: {
    count: (n: number) =>
      plural("en", n, { one: "1 court", other: "{n} courts" }),
    pitchCount: (n: number) =>
      plural("en", n, { one: "1 pitch", other: "{n} pitches" }),
    venueCount: (n: number) =>
      n === 0
        ? "No courts on record"
        : plural("en", n, { one: "1 court", other: "{n} courts" }),
  },
  typeCards: {
    countsNote: "Both count toward your Level.",
    friendlyGame: {
      title: "Game",
      description: "One match on one court, for four players.",
      rating: "Counts for your rating",
    },
    friendlyTournament: {
      title: "Social",
      description: "Many matches in one session, in pairs or signing up alone.",
      rating: "Counts for your rating",
    },
  },
  steps: {
    where: "Where",
    when: "When",
    levelAndPrice: "Level and price",
    whereAndWhen: "Where and when",
    formatAndPlayers: "Format and players",
    entryAndReview: "Entry and review",
    sizeAndPrice: "Size and price",
  },
  openSeats: "4 open seats",
  tournamentFormat: "Format",
  knockout: "Knockout",
  knockoutOnly: "Knockout only",
  groupsThenKnockout: "Groups, then knockout",
  shapes: {
    groupsOnly: {
      title: "Groups only",
      description: "Everyone in a group meets once",
    },
    rounds: {
      title: "Rounds",
      description: "One table, as many rounds as you like",
    },
    knockoutOnly: {
      title: "Knockout only",
      description: "Lose once and you are done for the day",
    },
    groupsThenKnockout: {
      title: "Groups, then knockout",
      description: "The best in each group carry on",
    },
  },
  unevenGroups:
    "Groups are uneven. Some Game teams play one more Match than others.",
  matchMinutes: "Game length must be from 10 to 120 minutes, in steps of 5",
  validation: {
    pickGroup: "Pick a Group",
    pickVenue: "Pick a Venue",
    pickDay: "Pick a day",
    pickStartTime: "Pick a start time",
    pickFinishTime: "Pick a finish time",
    finishAfterStart: "Finish time must be at or after start time",
    nameTournament: "Name the Social",
    pickSideSize: "Pick a side size",
    playersAllowedBetween: (min: number, max: number) =>
      `Players allowed must be between ${min} and ${max}`,
    pickGroupsCount: "Pick a groups count",
    teamsBetween: (min: number, max: number) =>
      `Pick from ${min} to ${max} teams, in twos`,
    playersBetween: (min: number, max: number) =>
      `Pick from ${min} to ${max} players, in fours`,
  },
  venue: {
    courtsOptional: "The courts are worked out on the next step.",
    pitchOptional: "Pitch is optional.",
    courtOptional: "Court is optional.",
    skipCourts: "The courts are settled at the venue.",
    skipPitch: "Skip pitch.",
    skipCourt: "Skip Court.",
    lockedArchived: (skip: string) =>
      `This Group’s Venue is Soft-archived. You can still create this Game here. ${skip}`,
    lockedLinked: (optional: string) =>
      `Venue is this Group’s linked Venue and cannot be changed. ${optional}`,
    pick: (optional: string) => `Pick a Venue. ${optional}`,
    pickPartner: (optional: string) =>
      `Only partner Venues host public games. ${optional}`,
    cardMeta: (courts: string, city: string) => `${courts}, ${city}`,
  },
  price: {
    currency: "BD",
    fieldDescription:
      "Optional. Amounts are in BD. Up to three decimal places. Leave blank if unset. Zero means free. Temba does not collect payment.",
    negative: "Price per player cannot be negative",
    tooManyDecimals: "Use up to three decimal places",
    invalid: "Enter a valid amount",
    tooLarge: "Price per player is too large",
    free: "Free",
    amount: (major: string) => `${major} BD`,
    perPlayer: (amount: string) => `${amount} / player`,
    teamOfTwo: (amount: string) => `${amount} a Game team of two`,
  },
  mvp: {
    title: "MVP",
    decidedAfterGame: "Decided after the game",
    marks: "Marks",
    lockedNote:
      "The score is confirmed, so how the MVP is decided can’t change.",
  },
  genderTag: {
    title: "Who it’s for",
    men: "Men only",
    women: "Women only",
    mixed: "Mixed",
    help: "Shown as a tag only. It does not stop anyone from joining.",
  },
  joinSettings: {
    title: "Joining",
    approval: {
      label: "Require approval",
      help: "An organizer approves each player who asks to join. Anyone an organizer invites or adds is in straight away.",
    },
    hidden: {
      label: "Hide from the games list",
      help: "It won’t show in the group’s games. Players get in with an invite link, an invite from an organizer, or when an organizer adds them.",
    },
    review: {
      label: "Joining",
      approval: "Approval required",
      hidden: "Hidden",
      both: "Approval required, hidden",
    },
  },
  tournament: {
    defaultName: (day: string) => `Social, ${day}`,
    defaultNameNoDay: "Social",
    groups: (n: number) =>
      plural("en", n, { one: "1 group", other: "{n} groups" }),
    groupsThenKnockout: (groups: string) => `${groups}, then knockout`,
    knockoutMatches: (n: number) =>
      plural("en", n, {
        one: "1 knockout Match",
        other: "{n} knockout Matches",
      }),
    groupMatches: (n: number) =>
      plural("en", n, { one: "1 group Match", other: "{n} group Matches" }),
  },
  format: {
    friendlyGame: "Friendly game",
    rankedGame: "Ranked game",
    americano: "Americano",
    friendlyTournament: "Social",
  },
  side: {
    letter: (n: number): string | undefined =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[n - 1],
    team: (label: string) => `Team ${label}`,
    gameTeam: "Game team",
  },
  share: {
    open: "Open",
    team: (n: number) => `👕 Team ${n}`,
    left: (name: string) => `- Left: ${name}`,
    right: (name: string) => `- Right: ${name}`,
    join: "🔗 Join:",
    players: "👕 Players",
    keepers: "🧤 Keepers",
    level: (range: string) => `📊 Level: ${range}`,
    waitlist: "⏳ Waiting list",
  },
  openGraph: {
    genericTitle: "Temba - the future of competitive sports",
    genericDescription: "Temba - the future of competitive sport",
    dayTimeSitting: (day: string, timeWindow: string, occupied: number) =>
      `${day}, ${timeWindow}, ${occupied}/4 sitting`,
    dayTime: (day: string, timeWindow: string) => `${day}, ${timeWindow}`,
    withLevelRange: (description: string, range: string) =>
      `${description}, ${range}`,
    atVenue: (venue: string, details: string) => `${venue} · ${details}`,
  },
  image: {
    help: "Optional. JPEG, PNG, or WebP, at most 2 MB.",
    groupCreatedWithoutImage: "Group created without an image",
    imageType: "Image must be a JPEG, PNG, or WebP image",
    imageTooLarge: "Image must be at most 2 MB",
    logoType: "Logo must be a JPEG, PNG, or WebP image",
    logoTooLarge: "Logo must be at most 2 MB",
  },
  rosterNoSeats: "This Game has no seats; register as yourself",
  sideSize: (n: number) => `${n}-a-side`,
  edit: {
    title: "Edit game",
    saveChanges: "Save changes",
    changes: "Changes",
    noChanges: "None yet",
    changesSaved: "Changes saved",
    nameHint:
      "Shown on the game and at the top of the invite. Empty uses the day and time.",
    nameHintSocial: "Shown on the Social and at the top of the invite.",
    whenHint:
      "Today or later, 30-minute steps. For today only upcoming times are listed.",
    playersAndPriceHint:
      "Dropping players below the number joined moves the latest joiners to the waiting list and lets them know. They get a spot back if someone leaves. Price changes apply to players who join from now on.",
    everyoneKeepsSpot: "Everyone who joined keeps their spot.",
    venueLocked: (place: string) => `${place}. Venue can't change.`,
    venueLockedNoPlace: "Venue can't change.",
    place: {
      title: "Where",
      venue: "Venue",
      venueHint: "A new Venue clears the Court. Pick one there.",
      venueHintSocial:
        "A new Venue clears the Courts. Pick them below. The Venue locks once the draw is posted.",
      clubVenue: "This Club Group plays at its own Venue.",
    },
    court: {
      title: "Court",
      none: "No Court",
      loading: "Loading Courts…",
      hint: "Courts at this Venue only.",
    },
    pitch: {
      title: "Pitch",
      none: "No Pitch",
      loading: "Loading Pitches…",
      hint: "Pitches at this Venue only.",
    },
    windowIncomplete: "Pick a day, a start time and a finish time",
    change: {
      name: "name",
      dayMoved: "day moved",
      timeChanged: "time changed",
      venue: "venue moved",
      court: "court changed",
      pitch: "pitch changed",
      players: "players",
      aside: "a-side",
      price: "price",
      levelRange: "level range",
      genderTag: "who it’s for",
      approval: "approval",
      hidden: "visibility",
      rounds: "rounds",
      teams: "teams",
      courts: "courts",
      matchLength: "match length",
      seasonUnlinked: "season unlinked",
      seasonLinked: "season linked",
      seasonChanged: "season changed",
      seriesAdded: "series added",
      seriesRemoved: "series removed",
      seriesChanged: "series changed",
      mvp: "MVP",
    },
    listSeparator: ", ",
    seasonNeedsFix: "Season needs a fix.",
    withSeasonFix: (sentence: string) => `${sentence}. Season needs a fix.`,
    joined: (n: number) => `${n} joined`,
    footballNote: (side: string, onPitch: number) =>
      `${side}, ${onPitch} on the pitch`,
    footballNoteWithSubs: (side: string, onPitch: number, subs: number) =>
      plural("en", subs, {
        one: `${side}, ${onPitch} on the pitch, 1 sub`,
        other: `${side}, ${onPitch} on the pitch, {n} subs`,
      }),
    capWait: (moving: number, joined: number) =>
      `${moving} of the ${joined} joined move to the waiting list, latest to join first.`,
    teamsCapWait: (moving: number, joined: number) =>
      plural("en", moving, {
        one: `1 of the ${joined} teams that joined moves to the waiting list, latest to join first.`,
        other: `{n} of the ${joined} teams that joined move to the waiting list, latest to join first.`,
      }),
    teams: {
      title: "Teams",
      label: "Teams",
      fewer: "Fewer teams",
      more: "More teams",
      hint: "Dropping teams below the number joined moves the latest teams to join to the waiting list and lets their players know. Teams lock once the draw is posted.",
      kingCourts: (courts: number) =>
        plural("en", courts, {
          one: "Two teams a court, 1 court",
          other: "Two teams a court, {n} courts",
        }),
      partnerOnlyHint:
        "This Social takes pairs only and has no waiting list, so teams can't drop below the number joined.",
    },
    players: {
      title: "Players",
      label: "Players",
      fewer: "Fewer players",
      more: "More players",
      hint: (min: number, max: number) =>
        `${min} to ${max} players, in fours, never fewer than have joined. Players lock once the Rounds are made.`,
    },
    matchLength: {
      label: "Minutes",
    },
    courts: {
      loading: "Loading Courts…",
      none: "This Venue has no Courts for this sport.",
    },
  },
  season: {
    none: "No season",
    friendly: "Friendly",
    noneNote: "Result won't count in any standing.",
    linkRowTitle: "Link to a season",
    sectionFriendlyNote:
      "Without a season the game is a friendly. It still updates levels, just not a standing.",
    pickerLockNote:
      "Only a confirmed final score counts in the standing. You can unlink until the score is confirmed.",
    countsLine: "Counts in the standing",
    needsFixTag: "Needs a fix",
    lockedNote: "The score is confirmed, so the season can't change.",
    keepFriendly: "Keep as a friendly",
    unlink: "Unlink season",
    change: "Change",
    badge: {
      upcoming: "UPCOMING",
      active: "ACTIVE",
      closed: "CLOSED",
    },
    closedAndLocked: "Closed and locked.",
    fallsInside: (day: string) => `${day} falls inside this window.`,
    startsAfter: "Starts after the game day.",
    endedBefore: "Ended before the game day.",
    rowNote: (groupName: string, openCount: number, day: string) =>
      openCount === 0
        ? `${groupName} has no season open for ${day}.`
        : plural("en", openCount, {
            one: `${groupName} has 1 season open for ${day}.`,
            other: `${groupName} has {n} seasons open for ${day}.`,
          }),
    pickerSubtitle: (groupName: string, day: string) =>
      `${groupName}. The game day, ${day}, decides which seasons fit.`,
    link: (name: string) => `Link ${name}`,
    linkedNote: (name: string) =>
      `Players see “${name}” on the game and in the invite. Unlink any time before the score is confirmed.`,
    starts: (edge: string) => `starts ${edge}`,
    ends: (edge: string) => `ends ${edge}`,
    outsideCovered: (day: string, linked: string, replacement: string) =>
      `${day} is outside ${linked}. ${replacement} covers that day.`,
    outsideNone: (day: string, linked: string) =>
      `${day} is outside ${linked}. No season covers that day.`,
    keepForward: (edge: string, linked: string) =>
      `Or move the day forward to ${edge} or later to keep ${linked}.`,
    keepBack: (edge: string, linked: string) =>
      `Or move the day back to ${edge} or earlier to keep ${linked}.`,
    moveTo: (name: string) => `Move to ${name}`,
    notInGroup: "Pick a season of this Game's Group",
    closed: "That season is closed",
    scoreConfirmed: "The score is confirmed, so the season can't change",
    noGroup: "Only a Group Game can link to a season",
    outsideDay: (day: string, name: string) => `${day} is outside ${name}`,
  },
};
