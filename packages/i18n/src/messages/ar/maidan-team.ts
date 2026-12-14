import { isolate } from "../../bidi";
import { plural } from "../../plural";
import type { maidanTeam as source } from "../en/maidan-team";

export const maidanTeam = {
  title: { football: "فريقي", padel: "ثنائيّي" },
  lead: {
    captain: "أنت القائد",
    organizer: "أنت من منظّمي هذا الفريق",
    member: "أنت ضمن قائمة الفريق",
    pair: (partner: string) => `أنت و${isolate(partner)}`,
    waiting: "بانتظار شريكك",
  },
  lastFive: "آخر خمس مباريات",
  buttons: {
    request: "اطلب تحديًا",
    addPlayer: "أضف لاعبًا",
    invitePartner: "ادعُ شريكك",
    joinGame: "انضم إلى مباراة",
  },
  roster: {
    all: (n: number) =>
      plural("ar", n, {
        one: "اللاعب الوحيد",
        two: "اللاعبان كلاهما",
        few: "كل اللاعبين الـ{n}",
        many: "كل اللاعبين الـ{n}",
        other: "كل اللاعبين الـ{n}",
      }),
    open: { football: "افتح صفحة الفريق", padel: "افتح صفحة الثنائي" },
  },
  others: { football: "فرق أخرى", padel: "ثنائيات أخرى" },
  invites: "الدعوات",
  create: {
    football: "أنشئ فريقًا",
    padel: "أنشئ ثنائيًا",
    another: { football: "أنشئ فريقًا آخر", padel: "ابدأ ثنائيًا آخر" },
  },
  empty: {
    football: {
      title: "لا فريق بعد",
      line: "أنشئ فريقًا، أو اطلب من قائد أن يضيفك. الدعوات تظهر هنا.",
    },
    padel: {
      title: "لا ثنائي بعد",
      line: "أنشئ ثنائيًا وأضف شريكك. الدعوات تظهر هنا.",
    },
  },
} satisfies typeof source;
