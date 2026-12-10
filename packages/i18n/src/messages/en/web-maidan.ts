/** Maidan copy only the web App shows. */
export const webMaidan = {
  description: "Games posted by Temba: challenge a team or join on your own",
  /** The dev-only preview of the pictures, the marked tab and the screens. */
  previewTitle: "Maidan preview",
  /** The headings of the dev-only preview's screens, each drawn from fixtures. */
  preview: {
    hubFootball: "Hub: football, a team, a suggested time to answer",
    hubFootballDark: "The same hub in dark",
    hubPadel: "Hub: padel, a pair",
    hubNoTeam: "Hub: no team yet",
    hubOperator: "Hub: an Operator, requests waiting for Temba",
    actions: "The Actions list",
    teamFootball: "My team: football",
    teamPadel: "My pair: padel",
    teamNone: "My team: no team yet, one invite",
    playFootball: "Play: football",
    playPadel: "Play: padel",
  },
  /** A back link's name for a screen reader: `page` is the page it opens. */
  backTo: (page: string) => `Back to ${page}`,
};
