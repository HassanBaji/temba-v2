import type { sportContext as source } from "../en/sport-context";
import { isolate } from "../../bidi";
import { plural } from "../../plural";

export const sportContext = {
  switched: (sport: string) => `انتقلت إلى ${sport}`,
  header: {
    switchSport: (sport: string) => `${sport}. تبديل الرياضة`,
  },
  sheet: {
    title: "رياضاتك",
    lead: "الرئيسية والمباريات والمجموعات والميدان تتبع الرياضة التي تختارها.",
    footer: "ملفك وأوسمتك وإشعاراتك ومدفوعاتك واحدة في الرياضتين.",
    groups: (n: number) =>
      plural("ar", n, {
        zero: "لا مجموعات بعد",
        one: "مجموعة واحدة",
        two: "مجموعتان",
        few: "{n} مجموعات",
        many: "{n} مجموعة",
        other: "{n} مجموعة",
      }),
    groupTier: "فئة المجموعة",
    ovr: "المستوى",
    level: (level: string) => `المستوى ${isolate(level)}`,
    active: "الحالية",
    rowSpoken: (parts: string[]) => parts.join("، "),
  },
  allGames: {
    football: "كل مباريات كرة القدم",
    padel: "كل مباريات البادل",
  },
  noGamesComingUp: {
    football: "لا مباريات كرة قدم قادمة.",
    padel: "لا مباريات بادل قادمة.",
  },
  noGamesPlayed: {
    football: "لم تلعب أي مباراة كرة قدم بعد.",
    padel: "لم تلعب أي مباراة بادل بعد.",
  },
  noGroups: {
    football: "لست في أي مجموعة كرة قدم بعد.",
    padel: "لست في أي مجموعة بادل بعد.",
  },
  noPublicGroups: {
    football: "لا مجموعات كرة قدم عامة للانضمام الآن.",
    padel: "لا مجموعات بادل عامة للانضمام الآن.",
  },
  noChallenges: {
    football: "لا تحديات كرة قدم مفتوحة الآن.",
    padel: "لا تحديات بادل مفتوحة الآن.",
  },
  noTeams: {
    football: "لست في أي فريق كرة قدم بعد.",
    padel: "لست في أي فريق بادل بعد.",
  },
  otherSportMayHave: {
    football: "قد يكون في البادل شيء. بدّل الرياضة من الأعلى.",
    padel: "قد يكون في كرة القدم شيء. بدّل الرياضة من الأعلى.",
  },
  hubs: {
    noPublicGames: {
      football: "لا مباريات كرة قدم عامة الآن.",
      padel: "لا مباريات بادل عامة الآن.",
    },
    noChallengesOfYours: {
      football: "لا تحديات كرة قدم لك بعد.",
      padel: "لا تحديات بادل لك بعد.",
    },
    filteredChallengesCopy: "جرّب مستوى أو منطقة أو يومًا آخر.",
  },
  groupTier: {
    title: "فئة المجموعة",
    points: "النقاط",
    tier: "الفئة",
    gamesOfFive: (played: number, total: number) =>
      `${isolate(String(played))} من ${isolate(String(total))} مباريات`,
    spoken: (group: string, points: string, tier: string) =>
      `${group}، ${isolate(points)} نقطة، ${tier}`,
  },
  who: {
    pitch: "الملعب",
    court: "ملعب البادل",
    openSeat: "متاح",
    net: "الشبكة",
  },
  home: {
    teamFilled: (filled: number, size: number) =>
      `${isolate(String(filled))} من ${isolate(String(size))}`,
    teamPlayers: (n: number) =>
      plural("ar", n, {
        one: "لاعب واحد",
        two: "لاعبان",
        few: "{n} لاعبين",
        many: "{n} لاعبًا",
        other: "{n} لاعب",
      }),
  },
  webHome: {
    previewTitle: "سياق الرياضة",
  },
  notificationSport: (sport: string) => `إشعار ${sport}`,
} satisfies typeof source;
