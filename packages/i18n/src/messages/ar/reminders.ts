import type { reminders as source } from "../en/reminders";
import { isolate } from "../../bidi";
import { plural } from "../../plural";

export const reminders = {
  title: "التذكيرات",
  waiting: (n: number) =>
    plural("ar", n, {
      one: "تذكير واحد بانتظارك",
      two: "تذكيران بانتظارك",
      few: "{n} تذكيرات بانتظارك",
      many: "{n} تذكيرًا بانتظارك",
      other: "{n} تذكير بانتظارك",
    }),
  seeAll: (n: number) =>
    plural("ar", n, {
      one: "عرض التذكير",
      two: "عرض التذكيرين",
      few: "عرض كل التذكيرات ({n})",
      many: "عرض كل التذكيرات ({n})",
      other: "عرض كل التذكيرات ({n})",
    }),
  more: (n: number) =>
    plural("ar", n, {
      one: "تذكير آخر",
      two: "تذكيران آخران",
      few: "{n} تذكيرات أخرى",
      many: "{n} تذكيرًا آخر",
      other: "{n} تذكير آخر",
    }),
  addScore: "أضف النتيجة",
  notPlayed: "لم تُلعب",
  stillWaiting: "ما زال بانتظارك",
  addScoreSpoken: (game: string) => `أضف النتيجة، ${game}`,
  notPlayedSpoken: (game: string) => `سجّل أنها لم تُلعب، ${game}`,
  whenAndWhere: (when: string, venue: string) => `${when} في ${isolate(venue)}`,
  match: (yours: string, theirs: string) => `${yours} ضد ${theirs}`,
  you: "أنت",
  pair: (first: string, second: string) => `${first} و${second}`,
  andMore: (first: string, more: number) =>
    plural("ar", more, {
      one: `${first} وواحد آخر`,
      two: `${first} واثنان آخران`,
      few: `${first} و{n} آخرون`,
      many: `${first} و{n} آخرون`,
      other: `${first} و{n} آخرون`,
    }),
  footnote:
    "أحدث مباراة أولًا. يبقى التذكير حتى تُضاف النتيجة أو تُسجَّل المباراة أنها لم تُلعب.",
  nothingWaiting: "لا شيء بالانتظار",
  nothingWaitingNote: "تظهر هنا المباريات التي ما زالت تحتاج إلى نتيجة.",
  loadFailed: "تعذّر تحميل التذكيرات",
  markFailed: "تعذّر الحفظ. حاول مرة أخرى.",
  age: {
    now: "الآن",
    minutes: (n: number) => `${n} د`,
    hours: (n: number) => `${n} س`,
    days: (n: number) => `${n} ي`,
  },
  home: {
    endedNow: "انتهت للتو",
    endedMinutesAgo: (n: number) =>
      plural("ar", n, {
        one: "انتهت قبل دقيقة",
        two: "انتهت قبل دقيقتين",
        few: "انتهت قبل {n} دقائق",
        many: "انتهت قبل {n} دقيقة",
        other: "انتهت قبل {n} دقيقة",
      }),
    endedHoursAgo: (n: number) =>
      plural("ar", n, {
        one: "انتهت قبل ساعة",
        two: "انتهت قبل ساعتين",
        few: "انتهت قبل {n} ساعات",
        many: "انتهت قبل {n} ساعة",
        other: "انتهت قبل {n} ساعة",
      }),
    untilTomorrow: (clock: string) =>
      `على الرئيسية حتى غدًا، ${isolate(clock)}. بعدها تنتظر في التذكيرات.`,
    untilToday: (clock: string) =>
      `على الرئيسية حتى ${isolate(clock)} اليوم. بعدها تنتظر في التذكيرات.`,
    oneMoreHour: "على الرئيسية لساعة أخرى. بعدها تنتظر في التذكيرات.",
    moreMinutes: (n: number) =>
      plural("ar", n, {
        one: "على الرئيسية لدقيقة أخرى. بعدها تنتظر في التذكيرات.",
        two: "على الرئيسية لدقيقتين أخريين. بعدها تنتظر في التذكيرات.",
        few: "على الرئيسية لـ{n} دقائق أخرى. بعدها تنتظر في التذكيرات.",
        many: "على الرئيسية لـ{n} دقيقة أخرى. بعدها تنتظر في التذكيرات.",
        other: "على الرئيسية لـ{n} دقيقة أخرى. بعدها تنتظر في التذكيرات.",
      }),
    confirmTitle: "النتيجة أُضيفت",
    confirmBody:
      "أكّدها، أو صحّحها إن كان فيها خطأ. تتغيّر المستويات بعد تأكيدها.",
    confirmAction: "راجع النتيجة",
  },
  errors: {
    notEnded: "لم تنتهِ المباراة بعد",
    hasScore: "لهذه المباراة نتيجة بالفعل",
    noScoreKept: "هذه المباراة لا تُسجَّل لها نتيجة",
    playersOrOrganizer: "هذا متاح للاعبيها أو للمنظّم فقط",
  },
} satisfies typeof source;
