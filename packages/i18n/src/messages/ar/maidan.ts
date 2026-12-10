import { isolate } from "../../bidi";
import { plural } from "../../plural";
import type { maidan as source } from "../en/maidan";

const VERSUS = "فيرسس";
const RUSH = "راش";

const gamesOpen = (n: number) =>
  plural("ar", n, {
    one: "مباراة واحدة مفتوحة",
    two: "مباراتان مفتوحتان",
    few: "{n} مباريات مفتوحة",
    many: "{n} مباراة مفتوحة",
    other: "{n} مباراة مفتوحة",
  });

export const maidan = {
  title: "الميدان",
  titleArabic: "الميدان",
  backA11y: "العودة إلى الميدان",
  hub: {
    sectionsTitle: "الأقسام",
    sectionsHint: "اضغط للفتح",
    actionsTitle: "الإجراءات",
    sheetTitle: "ماذا تريد أن تفعل؟",
    loading: "جارٍ تحميل الميدان",
    errorTitle: "تعذّر تحميل الميدان",
  },
  needsYou: {
    suggestionTitle: "اقترحت تمبا وقتًا جديدًا",
    suggestionLine: (when: string) => `${when}، لطلبك`,
    suggestionLineFor: (when: string, team: string) =>
      `${when}، لطلب ${isolate(team)}`,
    answer: "أجب",
    operatorTitle: (n: number) =>
      plural("ar", n, {
        one: "طلب واحد بانتظار تمبا",
        two: "طلبان بانتظار تمبا",
        few: "{n} طلبات بانتظار تمبا",
        many: "{n} طلبًا بانتظار تمبا",
        other: "{n} طلب بانتظار تمبا",
      }),
    operatorLine: "وافق، أو اقترح وقتًا آخر، أو انشر",
    open: "افتح",
  },
  sections: {
    team: {
      title: { football: "فريقي", padel: "ثنائيّي" },
      squad: (n: number) =>
        plural("ar", n, {
          zero: "لا أحد في القائمة",
          one: "لاعب واحد في القائمة",
          two: "لاعبان في القائمة",
          few: "{n} لاعبين في القائمة",
          many: "{n} لاعبًا في القائمة",
          other: "{n} لاعب في القائمة",
        }),
      withPartner: (name: string) => `مع ${isolate(name)}`,
      waitingPartner: "بانتظار شريكك",
      noneTitle: { football: "لا فريق بعد", padel: "لا ثنائي بعد" },
      noneLine: "أنشئ واحدًا أو انضم إلى واحد",
      invited: (n: number) =>
        plural("ar", n, {
          one: "دعوة واحدة بانتظار ردّك",
          two: "دعوتان بانتظار ردّك",
          few: "{n} دعوات بانتظار ردّك",
          many: "{n} دعوة بانتظار ردّك",
          other: "{n} دعوة بانتظار ردّك",
        }),
      picture: { football: "فريق", padel: "ثنائي" },
    },
    play: {
      title: "اللعب",
      modes: (n: number) =>
        plural("ar", n, {
          one: "طور لعب واحد",
          two: "طورا لعب",
          few: "{n} أطوار لعب",
          many: "{n} طور لعب",
          other: "{n} طور لعب",
        }),
      open: (n: number) => (n === 0 ? "لا شيء مفتوح بعد" : gamesOpen(n)),
      rushOpen: `${RUSH} مفتوح لك`,
      picture: {
        football: "فريقان في ملعب كرة قدم",
        padel: "ثنائيان في ملعب بادل",
      },
    },
    requests: {
      title: "الطلبات",
      open: (n: number) =>
        n === 0
          ? "لا طلبات مفتوحة"
          : plural("ar", n, {
              one: "طلب واحد مفتوح",
              two: "طلبان مفتوحان",
              few: "{n} طلبات مفتوحة",
              many: "{n} طلبًا مفتوحًا",
              other: "{n} طلب مفتوح",
            }),
      needsAnswer: (n: number) =>
        plural("ar", n, {
          one: "طلب واحد بانتظار ردّك",
          two: "طلبان بانتظار ردّك",
          few: "{n} طلبات بانتظار ردّك",
          many: "{n} طلبًا بانتظار ردّك",
          other: "{n} طلب بانتظار ردّك",
        }),
      ask: "اطلب وقتًا ومكانًا",
      cannotAsk: {
        football: "أضف لاعبين لتطلب",
        padel: "أضف شريكك لتطلب",
      },
      picture: "تاريخ ومكان",
    },
  },
  actions: {
    join: {
      title: "انضم إلى مباراة",
      line: (n: number) =>
        n === 0 ? "لا شيء مفتوح الآن" : `${gamesOpen(n)} في ${VERSUS} و${RUSH}`,
    },
    rush: {
      title: `خذ مقعدًا في ${RUSH}`,
      line: (when: string, seats: string) => `${when}، ${seats}`,
      seatsLeft: (n: number) =>
        n === 0
          ? "مكتملة"
          : plural("ar", n, {
              one: "بقي مقعد واحد",
              two: "بقي مقعدان",
              few: "بقيت {n} مقاعد",
              many: "بقي {n} مقعدًا",
              other: "بقي {n} مقعد",
            }),
    },
    request: {
      title: "اطلب تحديًا",
      line: "اختر وقتًا ومكانًا، وتمبا تحجز",
    },
    addPlayer: {
      title: "أضف لاعبًا",
      line: (team: string, count: number, max: number) =>
        `في ${isolate(team)} ${count} من ${max}`,
    },
    anotherPair: {
      title: "ابدأ ثنائيًا آخر",
      line: "العب مع شريك مختلف",
    },
    create: {
      title: { football: "أنشئ فريقًا", padel: "أنشئ ثنائيًا" },
      line: {
        football: "سمِّه وأضف اللاعبين برقم الهاتف",
        padel: "سمِّه وأضف شريكك برقم الهاتف",
      },
    },
  },
  play: {
    title: "اللعب",
    lead: "كل أطوار اللعب في الميدان. وتُضاف هنا أطوار أخرى.",
    join: "انضم إلى مباراة",
    request: "اطلب تحديًا",
    modesTitle: "الأطوار",
    footnote: "لكل طور صفحته، وفيها المباريات التي نشرتها تمبا.",
  },
  modes: {
    versus: {
      title: VERSUS,
      tagline: { football: "فريق ضد فريق", padel: "ثنائي ضد ثنائي" },
      open: (n: number) =>
        n === 0
          ? "لا شيء مفتوح بعد"
          : plural("ar", n, {
              one: "تحدٍّ واحد مفتوح",
              two: "تحديان مفتوحان",
              few: "{n} تحديات مفتوحة",
              many: "{n} تحديًا مفتوحًا",
              other: "{n} تحدٍّ مفتوح",
            }),
      picture: {
        football: "فريقان متقابلان في ملعب",
        padel: "ثنائيان متقابلان في ملعب",
      },
    },
    rush: {
      title: RUSH,
      tagline: {
        football: "انضم بمفردك",
        padel: "انضم وحدك واحصل على شريك",
      },
      open: (n: number) => (n === 0 ? "لا شيء مفتوح بعد" : gamesOpen(n)),
      picture: {
        football: "لاعبون فرادى يملؤون مقاعد مباراة واحدة",
        padel: "لاعبون فرادى يملؤون ملعبًا",
      },
    },
  },
  versus: {
    title: VERSUS,
    lead: {
      football: "فريق ضد فريق. تمبا تنشر التحدي، وأول فريق يقبله يلعب.",
      padel: "ثنائي ضد ثنائي. تمبا تنشر التحدي، وأول ثنائي يقبله يلعب.",
    },
    segmentsLabel: `أقسام ${VERSUS}`,
    footnote: {
      football:
        "المقاعد المظلّلة هي المنافس الذي لم يُعثر عليه بعد. أول فريق يقبل يلعب.",
      padel:
        "المقاعد المظلّلة هي المنافس الذي لم يُعثر عليه بعد. أول ثنائي يقبل يلعب.",
    },
    emptyTitle: "لا شيء على اللوحة بعد",
    emptyCopy: {
      football: "تنشر تمبا تحديًا هنا بعد أن يطلبه فريق ويُحجز الملعب.",
      padel: "تنشر تمبا تحديًا هنا بعد أن يطلبه ثنائي ويُحجز الملعب.",
    },
  },
  rush: {
    title: RUSH,
    lead: {
      football: "انضم بمفردك. تمبا تنشر المباراة، وأنت تأخذ مقعدًا.",
      padel: "انضم وحدك واحصل على شريك. تمبا تنشر المباراة، وأنت تأخذ مقعدًا.",
    },
    emptyTitle: `لا مباريات ${RUSH} بعد`,
    emptyCopy: "تمبا تنشرها هنا.",
    errorTitle: `تعذّر تحميل مباريات ${RUSH}`,
  },
} satisfies typeof source;
