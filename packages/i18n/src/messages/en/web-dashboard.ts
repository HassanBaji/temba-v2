import { plural } from "../../plural";

export const webDashboard = {
  backToHome: "Back to Home",
  backToGroup: "Back to Group",
  creating: "Creating…",
  meta: {
    player: "Player",
    venues: "Venues",
  },
  error: {
    title: "Error",
    pageTitle: "This page could not be loaded",
    message: "Try again, or use the navigation to open another page.",
  },
  notFound: {
    title: "Not found",
    description: "This page does not exist or is no longer available.",
  },
  home: {
    upNext: "Up next",
    yourSport: "Your sport",
    recentForm: "Recent form",
  },
  games: {
    errorTitle: "Games could not be loaded",
    loadMore: "Load more",
    scoreConfirmedToast: "Score confirmed",
    createAction: "Create Game",
    tabs: {
      upcoming: "Upcoming",
      public: "Public",
      played: "Played",
    },
  },
  game: {
    title: "Game",
    errorTitle: "Game could not be loaded",
    actionsLabel: "Game actions",
    invite: "Invite",
    shareGame: "Share Game",
    addPlayerTo: (side: string, position: string) =>
      `Add a player to ${side} ${position}`,
    cancelledHeading: "This Game is cancelled",
    friendlyGameHeading: "Friendly Game",
    tabs: {
      overview: "Overview",
      players: "Players",
      results: "Results",
    },
    toast: {
      matchUpdated: "Match updated",
      setSaved: "Set saved",
      matchCompleted: "Match completed",
      resultConfirmed: "Result confirmed",
      scoreReopened: "Score reopened",
      inviteLinkCopied: "Invite link copied",
      linkCopied: "Link copied",
    },
    cancelTitle: (name: string) => `Cancel ${name}?`,
    leaveTitle: (name: string) => `Leave ${name}?`,
    cancelMatchTitle: "Cancel Match?",
    leaveWaitlistTitle: "Leave waitlist?",
    markAsNotPlayedTitle: "Mark as not played?",
    reportWrongScoreTitle: "Report a wrong score?",
    kickPlayerTitle: "Kick player?",
    completeMatchTitle: "Complete Match and update ratings?",
  },
  createGame: {
    stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
    gameType: "Game type",
    cannotCreateInGroup: "You cannot create a Game in that Group.",
    gameCreatedToast: "Game created",
    tournamentCreatedToast: "Social created",
    createTournament: "Create Social",
    createGameAction: "Create Game",
    pickGroupFirst: "Pick a Group first. Venue rules depend on the Group.",
    noGroups: {
      title: "Games are created inside a Group",
      description: "Create a Group first, then you can create a Game.",
      action: "Create Group",
    },
    hero: {
      titleLead: "What are you",
      titleTrail: "setting up?",
      groupSubline:
        "Start with the Group. Venues, levels and prices follow from it.",
    },
    discard: {
      title: "Discard this Game?",
      description: "Your choices so far will be lost.",
      confirm: "Discard",
    },
    allGroups: (n: number) =>
      plural("en", n, { one: "All 1 group", other: "All {n} groups" }),
    searchGroups: "Search groups",
    noGroupsMatch: "No groups match.",
    loadingVenues: "Loading Venues",
    allVenues: (n: number) =>
      plural("en", n, { one: "All 1 venue", other: "All {n} venues" }),
    searchVenues: "Search venues",
    noVenuesMatch: "No venues match.",
    noLiveVenues: "No live Venues. Create is not available.",
    court: "Court",
    pitch: "Pitch",
    settleAtVenue: {
      court: "Leave on None to settle the court at the venue.",
      pitch: "Leave on None to settle the pitch at the venue.",
    },
    day: "Day",
    laterDate: "Later date",
    startTime: "Start time",
    noUpcomingTimes: "No upcoming times for this day.",
    duration: "Duration",
    finish: "Finish",
    finishTime: "Finish time",
    pickStartFirst: "Pick a start time first.",
    minutes: (n: number) => `${n} min`,
    setFinish: "Set",
    endsAt: (clock: string) => `Ends ${clock}`,
    windowCopy:
      "Day, start time, and finish time are required. Pick today or a later day. Times are in 30-minute intervals; for today, only upcoming times are listed.",
    name: "Name",
    namePlaceholder: {
      padel: "Thursday smash",
      football: "Friday five-a-side",
    },
    nameCopy: "Shown on the Game and at the top of the invite message.",
    sideSize: "Side size",
    aSide: "a side",
    smallerSide: "Smaller side",
    largerSide: "Larger side",
    playersAllowed: "Players allowed",
    playersUnit: "players",
    fewerPlayers: "Fewer players",
    morePlayers: "More players",
    playersAllowedCopy:
      "At least two full sides. Anyone past that is a substitute.",
    groups: "Groups",
    groupUnit: (n: number) =>
      plural("en", n, { one: "group", other: "groups" }),
    fewerGroups: "Fewer groups",
    moreGroups: "More groups",
    fewerTeamsThrough: "Fewer teams through",
    moreTeamsThrough: "More teams through",
    levelRange: "Level range",
    minimumLevel: "Minimum Level",
    maximumLevel: "Maximum Level",
    minimum: "Minimum",
    maximum: "Maximum",
    openBound: "Open",
    openToAnyone: "Open to anyone",
    anyone: "Anyone",
    setLevelRange: "Set a Level range",
    pricePerPlayer: "Price per player",
    seats: "Seats",
  },
  group: {
    errorTitle: "Group could not be loaded",
    theVenue: "the Venue",
    urlCopied: "Group URL copied",
    edit: {
      ownerOnly: {
        title: "Only the owner can edit this Group",
        message: "Ask the Group owner to change its settings.",
      },
    },
  },
  groups: {
    errorTitle: "Groups could not be loaded",
    publicErrorTitle: "Public Groups could not be loaded",
    filterBySport: "Filter by sport",
    nextGame: "Next Game",
    start: {
      title: "Start a group",
      description:
        "Choose padel or football, invite players, and Temba keeps the standing and history.",
    },
    tabs: {
      mine: "Mine",
      public: "Public",
    },
  },
  setLevel: {
    title: "Set Level",
    backToMembers: "Back to Members",
    cannotSet: {
      title: "Level can't be set",
      description:
        "This person isn't a member whose Level you can set in this Group.",
    },
  },
  seasons: {
    title: "Seasons",
    errorTitle: "Seasons could not be loaded",
    empty: "No seasons yet. The standing counts every game ever played.",
    newSeason: "New season",
    scoring: "Scoring",
    pointsPerGame: "Points per game",
    winDrawLoss: "Win, draw, loss",
    close: {
      ends: "Ends",
      leader: "Leader",
      leaderValue: (name: string, points: number) => `${name}, ${points} pts`,
      nobodyRanked: "Nobody ranked yet",
      levels: "Levels",
      unchanged: "Unchanged",
      confirm: "Close season and lock standing",
      keepOpen: "Keep it open",
    },
    new: {
      title: "New season",
      backToSeasons: "Back to Seasons",
      name: "Name",
      nameRequired: "Give the season a name.",
      starts: "Starts",
      ends: "Ends",
      preview: "Preview",
      create: (name: string) => `Create ${name}`,
      seasonWord: "season",
      ownerOnly: "Only the Group owner can open a season",
    },
  },
  invites: {
    description: "Invites sent to you. Accept one to join.",
    acceptInviteTo: (title: string) => `Accept the invite to ${title}`,
    accepting: "Accepting…",
  },
  notifications: {
    unread: "Unread",
    errorTitle: "Notifications could not be loaded",
    empty: {
      title: "No notifications yet",
      description:
        "When someone joins a Group or Game you run, it shows up here.",
    },
    marking: "Marking…",
    markAllRead: "Mark all as read",
  },
  operator: {
    groups: {
      title: "Verify Groups",
      description:
        "Only a Verified Group's Games count for the Temba rating, and only it can open a Game to anyone with the link. Removing verification leaves existing Games unchanged.",
      verifiedToast: "Group verified",
      unverifiedToast: "Verification removed",
      searchLabel: "Search Groups",
      searchPlaceholder: "Search by Group name",
      empty: {
        title: "No Groups found",
        tryOther: "Try a different name.",
        none: "Groups will show up here once they are created.",
      },
      linkedTo: (venue: string) => `Linked to ${venue}`,
      looseGroup: "Loose Group",
      verified: "Verified",
      verifiedByVenue: (venue: string) => `Verified by Venue link: ${venue}`,
      removeVerification: "Remove verification",
      verify: "Verify",
      removeConfirm: {
        title: (name: string) => `Remove verification from ${name}?`,
        description:
          "Existing Games keep their rating and public settings. New Games in this Group will not count for Temba Level and will be private.",
      },
    },
    levels: {
      title: "Player Levels",
      description:
        "Set any player's Level by hand. A Level you set counts as confirmed, and every set is recorded with your name.",
      unclaimedPlayer: "Unclaimed player",
      ratedMatches: (n: number) =>
        plural("en", n, {
          one: "{n} Rated Match",
          other: "{n} Rated Matches",
        }),
      playerFallback: "Player",
      setToast: (name: string, level: string) => `${name} set to ${level}`,
      placed: (band: string) => `Placed in ${band}`,
      searchLabel: "Search players",
      searchPlaceholder: "Name, phone or email",
      errorTitle: "Players could not be loaded",
      empty: {
        title: "No players found",
        tryOther: "Try a different name, phone or email.",
        none: "Players will show up here once they sign up.",
      },
      sheetTitle: (sport: string) => `Set ${sport} Level`,
      sheetDescription:
        "Recorded with your name. A mistake is corrected by setting it again.",
    },
  },
  player: {
    lastTenGames: "Last 10 games",
  },
  team: {
    backToTeams: "Back to Teams",
    actionsLabel: "Team actions",
    allTeams: "All Teams",
    invitePartner: "Invite partner",
  },
  venue: {
    title: "Venue",
    errorTitle: "Venue could not be loaded",
    courtFallback: "Court",
    location: (city: string, country: string) => `${city}, ${country}`,
    softArchiveAction: "Soft-archive",
    unarchiveAction: "Unarchive",
    softArchivedBadge: "Soft-archived",
    partner: {
      title: "Partner venue",
      description:
        "A partner Venue hosts Public Games, which count for Temba Level.",
      badge: "Partner",
      archivedNote: "Unarchive this Venue to make it a partner.",
      onToast: "Marked as a partner Venue",
      offToast: "No longer a partner Venue",
    },
    sports: {
      title: "Sports",
      description:
        "The sports this Venue is listed under. Players see it only when they pick a Venue for one of them.",
      updatedToast: "Venue sports updated",
    },
    logoReadError: "Logo could not be read",
    unarchiving: "Unarchiving…",
    toast: {
      updated: "Venue updated",
      courtAdded: "Court added",
      courtRenamed: "Court renamed",
      courtSportUpdated: "Court sport updated",
      courtDeleted: "Court deleted",
      logoSaved: "Logo saved",
      logoCleared: "Logo cleared",
      archived: "Venue Soft-archived",
      unarchived: "Venue unarchived",
    },
    archivedBanner: {
      heading: "This Venue is Soft-archived",
      body: "It is hidden from Venue pickers and cannot send Group link requests. You can still edit fields, Courts, and logo. Unarchive to restore it. Linked Groups stay linked.",
    },
    linkedGroups: {
      title: "Linked Groups",
      description:
        "Club Groups with a live Venue link to this Venue. They hold Verified Games here.",
      empty: "No Groups are linked to this Venue.",
      loadError: "Groups could not be loaded",
      meta: (sport: string | null, members: number, isPrivate: boolean) =>
        [
          sport,
          plural("en", members, {
            one: "1 member",
            other: "{n} members",
          }),
          isPrivate ? "Private" : null,
        ]
          .filter(Boolean)
          .join(" · "),
      searchLabel: "Link a Group",
      searchPlaceholder: "Search Loose Groups by name",
      searchHint:
        "Type two or more letters. The Group links at once, without a request to its creator.",
      searching: "Searching…",
      noResults:
        "No Loose Groups match. A Group linked to another Venue must be unlinked first.",
      archivedNote: "Unarchive this Venue to link Groups.",
      link: "Link",
      linkNamed: (group: string) => `Link ${group}`,
      linkConfirm: {
        title: (group: string, venue: string) => `Link ${group} to ${venue}?`,
        description: (group: string) =>
          `${group} becomes a Club Group of this Venue now, without asking its creator. It becomes a Verified Group and its new Games are held here. Its other pending link requests lapse.`,
        confirmLabel: "Link Group",
      },
      linkedToast: (group: string) => `${group} linked`,
      unlink: "Unlink",
      unlinkNamed: (group: string) => `Unlink ${group}`,
      unlinkConfirm: {
        title: (group: string) => `Unlink ${group}?`,
        description: (group: string) =>
          `${group} becomes a Loose Group again. New Games will not count for Temba Level, unless an Operator has verified it. Past Games and members stay as they are.`,
        confirmLabel: "Unlink Group",
      },
      unlinkedToast: (group: string) => `${group} unlinked`,
    },
    details: {
      title: "Details",
      description:
        "Edit name, city, country, and optional coordinates. Courts are named playing surfaces on this Venue.",
    },
    logo: {
      title: "Logo",
      upload: "Upload logo",
      clear: "Clear logo",
    },
    courts: {
      title: "Courts",
      description: "Each Court on this Venue needs its own name.",
      nameLabel: "Court name",
      add: "Add Court",
      adding: "Adding…",
      empty: "No Courts yet. This Venue can stay empty.",
      courtSport: (court: string) => `${court} sport`,
      renameCourt: (court: string) => `Rename ${court}`,
      renaming: "Renaming…",
      rename: "Rename",
      deleteCourt: (court: string) => `Delete ${court}`,
    },
    deleteCourtConfirm: {
      title: (court: string) => `Delete ${court}?`,
      confirmLabel: "Delete Court",
    },
    clearLogoConfirm: {
      title: (venue: string) => `Clear logo for ${venue}?`,
      description: "The current logo will be removed.",
    },
    archiveConfirm: {
      title: (venue: string) => `Soft-archive ${venue}?`,
      description:
        "It is hidden from Venue pickers and cannot send Group link requests. Linked Groups stay linked.",
      confirmLabel: "Soft-archive Venue",
    },
  },
  venues: {
    description: "Every Venue, including Soft-archived ones.",
    errorTitle: "Venues could not be loaded",
    liveCount: (n: number) =>
      plural("en", n, { one: "1 venue", other: "{n} venues" }),
    createAction: "Create Venue",
    empty: {
      title: "No Venues yet",
      description: "Create a Venue to start the catalog.",
    },
    new: {
      createdToast: "Venue created",
      description:
        "A physical site starts with no Courts. Name, city, and country are required.",
      name: "Name",
      city: "City",
      country: "Country",
      latitude: "Latitude",
      latitudeHelp: "Optional. Between −90 and 90.",
      longitude: "Longitude",
      longitudeHelp: "Optional. Between −180 and 180.",
      sports: "Sports",
      sportsHelp: "Players see this Venue only when they pick one for these.",
    },
  },
  settings: {
    backToProfile: "Back to Profile",
    playing: "Playing",
    people: "People",
    invitesSubtitle: "Lookup invites addressed to you",
    pendingInvites: (n: number) =>
      plural("en", n, {
        one: "{n} pending invite",
        other: "{n} pending invites",
      }),
    about: "About",
    terms: "Terms and Conditions",
    termsSubtitle: "What you agree to by using Temba",
    operatorTools: "Operator tools",
    venuesSubtitle: "Venue and Court catalogue",
  },
};
