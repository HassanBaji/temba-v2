import { isolate } from "../../bidi";
import { plural } from "../../plural";
import type { socialCreate as source } from "../en/social-create";

const teams = (n: number) =>
  plural("ar", n, {
    zero: "لا فرق",
    one: "فريق واحد",
    two: "فريقان",
    few: "{n} فرق",
    many: "{n} فريقًا",
    other: "{n} فريق",
  });
const players = (n: number) =>
  plural("ar", n, {
    zero: "لا لاعبين",
    one: "لاعب واحد",
    two: "لاعبان",
    few: "{n} لاعبين",
    many: "{n} لاعبًا",
    other: "{n} لاعب",
  });
const courts = (n: number) =>
  plural("ar", n, {
    zero: "لا ملاعب",
    one: "ملعب واحد",
    two: "ملعبان",
    few: "{n} ملاعب",
    many: "{n} ملعبًا",
    other: "{n} ملعب",
  });
const matches = (n: number) =>
  plural("ar", n, {
    zero: "لا مباريات",
    one: "مباراة واحدة",
    two: "مباراتان",
    few: "{n} مباريات",
    many: "{n} مباراة",
    other: "{n} مباراة",
  });
const rounds = (n: number) =>
  plural("ar", n, {
    zero: "لا جولات",
    one: "جولة واحدة",
    two: "جولتان",
    few: "{n} جولات",
    many: "{n} جولة",
    other: "{n} جولة",
  });
const teamsUnit = (n: number) =>
  plural("ar", n, {
    zero: "فرق",
    one: "فريق",
    two: "فريقان",
    few: "فرق",
    many: "فريقًا",
    other: "فريق",
  });
const playersUnit = (n: number) =>
  plural("ar", n, {
    zero: "لاعبين",
    one: "لاعب",
    two: "لاعبان",
    few: "لاعبين",
    many: "لاعبًا",
    other: "لاعب",
  });
const courtsUnit = (n: number) =>
  plural("ar", n, {
    zero: "ملاعب",
    one: "ملعب",
    two: "ملعبان",
    few: "ملاعب",
    many: "ملعبًا",
    other: "ملعب",
  });
const roundsUnit = (n: number) =>
  plural("ar", n, {
    zero: "جولات",
    one: "جولة",
    two: "جولتان",
    few: "جولات",
    many: "جولة",
    other: "جولة",
  });

export const socialCreate = {
  type: {
    hint: "اضغط على خيار لتنتقل إلى الخطوة 2. كلاهما يُحتسب في مستواك.",
  },
  where: {
    subtitle: "المكان والوقت. بعدها النظام واللاعبون.",
    finishHint:
      "المدة التي تحجز فيها الملاعب. الخطوة التالية تخبرك بما يكفيه هذا الوقت.",
  },
  size: {
    teamsTitle: "الفرق",
    playersTitle: "اللاعبون",
    teamsUnit,
    playersUnit,
    fewerTeams: "فرق أقل",
    moreTeams: "فرق أكثر",
    fewerPlayers: "لاعبون أقل",
    morePlayers: "لاعبون أكثر",
    headerTeams: (teamCount: number, courtCount: number) =>
      `${teamsUnit(teamCount)}، ${courts(courtCount)}`,
    headerPlayers: (playerCount: number, courtCount: number) =>
      `${playersUnit(playerCount)}، ${courts(courtCount)}`,
  },
  courts: {
    count: courts,
    fromTeams: (n: number) => `من ${teams(n)}`,
    fromPlayers: (n: number) => `من ${players(n)}`,
    twoTeamsACourt: "فريقان في كل ملعب.",
    fourPlayersACourt: "أربعة لاعبين في كل ملعب.",
    nobodyWaits: "لا أحد ينتظر.",
    teamsWait: (n: number) =>
      plural("ar", n, {
        one: "فريق واحد ينتظر في كل جولة.",
        two: "فريقان ينتظران في كل جولة.",
        few: "{n} فرق تنتظر في كل جولة.",
        many: "{n} فريقًا ينتظر في كل جولة.",
        other: "{n} فريق ينتظر في كل جولة.",
      }),
    playersWait: (n: number) =>
      plural("ar", n, {
        one: "لاعب واحد ينتظر في كل جولة.",
        two: "لاعبان ينتظران في كل جولة.",
        few: "{n} لاعبين ينتظرون في كل جولة.",
        many: "{n} لاعبًا ينتظرون في كل جولة.",
        other: "{n} لاعب ينتظرون في كل جولة.",
      }),
    venueHasNone: "لا ملاعب مسجّلة لهذا النادي، فتُحدَّد هناك.",
    allVenueHas: (n: number) =>
      plural("ar", n, {
        one: "الملعب الوحيد في النادي.",
        two: "ملعبا النادي كلاهما.",
        few: "كل ملاعب النادي الـ{n}.",
        many: "كل ملاعب النادي الـ{n}.",
        other: "كل ملاعب النادي الـ{n}.",
      }),
    name: "سمِّ الملاعب",
    optional: "اختياري",
    namedOf: (named: number, total: number) => `${named} من ${total}`,
    namedNote: (named: number, total: number) =>
      `سُمّي ${named} من ${total}. الباقي يُحدَّد في النادي.`,
    allNamedNote: "كل الملاعب مسمّاة.",
    nameHint: (total: number) =>
      plural("ar", total, {
        one: "اختر الملعب، أو اتركه ليُحدَّد في النادي.",
        two: "اختر حتى ملعبين، أو اتركهما ليُحدَّدا في النادي.",
        few: "اختر حتى {n} ملاعب، أو اتركها لتُحدَّد في النادي.",
        many: "اختر حتى {n} ملعبًا، أو اتركها لتُحدَّد في النادي.",
        other: "اختر حتى {n} ملعب، أو اتركها لتُحدَّد في النادي.",
      }),
    reviewWorkedOut: (n: number) => `${n}، محسوبة تلقائيًا`,
    reviewNamed: (n: number, named: number) => `${n}، منها ${named} مسمّاة`,
    tooMany: (n: number) =>
      plural("ar", n, {
        one: "سمِّ ملعبًا واحدًا على الأكثر",
        two: "سمِّ ملعبين على الأكثر",
        few: "سمِّ {n} ملاعب على الأكثر",
        many: "سمِّ {n} ملعبًا على الأكثر",
        other: "سمِّ {n} ملعب على الأكثر",
      }),
  },
  gameLength: {
    title: "مدة المباراة",
    optional: "اختياري",
    notSet: "غير محددة",
    minutes: (n: number) => `${n} د`,
    unit: "دقيقة",
    shorter: "مباراة أقصر",
    longer: "مباراة أطول",
    hint: "أي مدة من 10 إلى 120 دقيقة، بخطوات من 5. تخبرك فقط بما يكفيه الوقت قبل الانتهاء.",
    boardHint:
      "أي مدة من 10 إلى 120 دقيقة، بخطوات من 5. تعدّ اللوحة المباشرة كل جولة تنازليًا منها.",
  },
  duration: (hours: number, minutes: number) =>
    hours === 0
      ? `${minutes} د`
      : minutes === 0
        ? `${hours} س`
        : `${hours} س ${minutes} د`,
  summary: {
    matchesInRounds: (matchCount: number, roundCount: number) =>
      `${matches(matchCount)} في ${rounds(roundCount)}`,
    matchesARound: (n: number) =>
      plural("ar", n, {
        one: "مباراة واحدة في كل جولة",
        two: "مباراتان في كل جولة",
        few: "{n} مباريات في كل جولة",
        many: "{n} مباراة في كل جولة",
        other: "{n} مباراة في كل جولة",
      }),
    groupsThenKnockout: (poolMatches: number, knockoutMatches: number) =>
      `${matches(poolMatches)} في المجموعات، ثم ${knockoutMatches} في خروج المغلوب`,
    king: (courtCount: number) => `${courts(courtCount)}، والفائز يصعد`,
    groupsOnly: "كل فريقين في المجموعة يلتقيان مرة. جدول لكل مجموعة.",
    oneGroup: "كل فريقين يلتقيان مرة. جدول واحد.",
    rounds: "جدول واحد. أضف جولات ما دمتم تلعبون.",
    knockoutOnly: "من يخسر مرة ينتهي يومه.",
    groupsThenKnockoutLine: "الأفضل في كل مجموعة يكملون.",
    kingLine: (finish: string) =>
      `يستمر حتى انتهائك عند ${isolate(finish)}. لا تُسجَّل نتائج.`,
    americano: (roundMax: number) =>
      `شريك جديد في كل جولة. ${rounds(roundMax)} تجعل كل لاعب يلعب مع الجميع.`,
    fits: (length: string, play: string, done: string, finish: string) =>
      `بمباراة مدتها ${isolate(length)}، نحو ${isolate(play)} من اللعب. ينتهي قرابة ${isolate(done)}، قبل انتهائك عند ${isolate(finish)}.`,
    endsAtFinish: (length: string, play: string, finish: string) =>
      `بمباراة مدتها ${isolate(length)}، نحو ${isolate(play)} من اللعب. ينتهي مع انتهائك عند ${isolate(finish)}.`,
    runsPast: (
      length: string,
      play: string,
      done: string,
      over: string,
      finish: string,
    ) =>
      `بمباراة مدتها ${isolate(length)}، نحو ${isolate(play)} من اللعب. ينتهي قرابة ${isolate(done)}، بعد انتهائك عند ${isolate(finish)} بـ${isolate(over)}.`,
    roundsFit: (length: string, roundCount: number, finish: string) =>
      plural("ar", roundCount, {
        one: `بمباراة مدتها ${isolate(length)}، تكفي جولة واحدة قبل انتهائك عند ${isolate(finish)}.`,
        two: `بمباراة مدتها ${isolate(length)}، تكفي جولتان قبل انتهائك عند ${isolate(finish)}.`,
        few: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولات قبل انتهائك عند ${isolate(finish)}.`,
        many: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولة قبل انتهائك عند ${isolate(finish)}.`,
        other: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولة قبل انتهائك عند ${isolate(finish)}.`,
      }),
    noRoundFits: (length: string, finish: string) =>
      `بمباراة مدتها ${isolate(length)}، لا تكفي جولة واحدة قبل انتهائك عند ${isolate(finish)}.`,
  },
  entry: {
    title: "الاشتراك",
    allOptional: "كلها اختيارية",
    hint: "كل صف يُفتح في مكانه. اتركها ويبقى السوشيال مفتوحًا ومجانيًا.",
    whoCanEnter: "من يمكنه المشاركة",
    price: "السعر للاعب",
    payments: "المدفوعات",
    whoItsFor: "لمن هو",
    whoCanTakeASeat: "من يمكنه أخذ مكان",
    howPeopleJoin: "كيف ينضم اللاعبون",
    rating: "التصنيف",
    series: "السلسلة",
    anyone: "الجميع",
    notSet: "غير محدد",
    free: "مجاني",
    notTracked: "غير متابَعة",
    tracked: "متابَعة",
    paymentsNeedPrice: "حدّد السعر للاعب أولًا، ثم يمكنك متابعة من دفع.",
    anyoneWithLink: "أي شخص لديه الرابط",
    noSeries: "لا شيء",
    levelRange: (min: string, max: string) =>
      `من ${isolate(min)} إلى ${isolate(max)}`,
    levelFrom: (min: string) => `${isolate(min)} فما فوق`,
    levelUpTo: (max: string) => `حتى ${isolate(max)}`,
  },
  review: {
    title: "المراجعة",
    group: "المجموعة",
    venue: "النادي",
    when: "الموعد",
    format: "النظام",
    teams: "الفرق",
    players: "اللاعبون",
    courts: "الملاعب",
    gameLength: "مدة المباراة",
    play: "اللعب",
    inPairs: (n: number) => `${n}، أزواجًا`,
    alone: (n: number) => `${n}، يسجّل كل لاعب وحده`,
    whenValue: (day: string, start: string, finish: string) =>
      `${isolate(day)}، من ${isolate(start)} إلى ${isolate(finish)}`,
    groupsValue: (format: string, groupCount: number) =>
      `${format}، ${plural("ar", groupCount, {
        one: "مجموعة واحدة",
        two: "مجموعتان",
        few: "{n} مجموعات",
        many: "{n} مجموعة",
        other: "{n} مجموعة",
      })}`,
    playMatches: (matchCount: number) => matches(matchCount),
    playEstimate: (matchCount: number, play: string, done: string) =>
      `${matches(matchCount)}، نحو ${isolate(play)}، ينتهي قرابة ${isolate(done)}`,
    playOpen: "حتى تنهيه",
  },
  matchCourt: {
    numbered: (n: number) => `ملعب ${n}`,
    onTheDay: "يُحدَّد الملعب يوم اللعب",
    nextFree: "أول ملعب يفرغ",
  },
  played: {
    estimate: (play: string, length: string, done: string) =>
      `نحو ${isolate(play)} من اللعب بمباراة مدتها ${isolate(length)}، ينتهي قرابة ${isolate(done)}.`,
    roundsFit: (length: string, roundCount: number) =>
      plural("ar", roundCount, {
        one: `بمباراة مدتها ${isolate(length)}، تكفي جولة واحدة.`,
        two: `بمباراة مدتها ${isolate(length)}، تكفي جولتان.`,
        few: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولات.`,
        many: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولة.`,
        other: `بمباراة مدتها ${isolate(length)}، تكفي {n} جولة.`,
      }),
    noClock: "الجولات تتوالى واحدة بعد الأخرى، بلا أوقات محددة.",
    window: (start: string, finish: string) =>
      `من ${isolate(start)} حتى ${isolate(finish)}`,
    teams: teamsUnit,
    players: playersUnit,
    courts: courtsUnit,
    rounds: roundsUnit,
    roundMatches: matches,
    nextRounds: "الجولات التالية",
  },
} satisfies typeof source;
