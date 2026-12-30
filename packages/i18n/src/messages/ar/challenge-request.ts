import { isolate } from "../../bidi";
import { plural } from "../../plural";
import type { challengeRequest as source } from "../en/challenge-request";

export const challengeRequest = {
  errors: {
    notFound: "هذا الطلب لم يعد موجودًا",
    closed: "هذا الطلب مغلق",
    noSuggestion: "لا يوجد وقت جديد للرد عليه",
    movedOn: "تغيّرت حالة هذا الطلب. حدّث الصفحة وحاول من جديد.",
    startTooSoon: "اختر موعدًا بعد يوم على الأقل ليتمكن تمبا من الحجز",
    startTooFar: (days: number) => `اختر موعدًا خلال ${days} يومًا`,
    capReached: (cap: number) =>
      `يمكن للفريق أن يكون له ${cap} طلبات مفتوحة. اسحب أحدها أولًا.`,
    sameTerms: "هذا هو الوقت والملعب المسجّلان في الطلب",
    postTooSoon: "اختر موعدًا بعد أكثر من ساعة",
    teamGone: "الفريق لم يعد موجودًا",
    reasonTooLong: (max: number) => `اجعل السبب في حدود ${max} حرفًا`,
  },
  page: {
    title: "الطلبات",
    lead: {
      football: "اطلب وقتًا ومكانًا. تمبا يحجز الملعب ثم ينشر التحدي.",
      padel: "اطلب وقتًا ومكانًا. تمبا يحجز الملعب ثم ينشر التحدي.",
    },
    request: "اطلب تحديًا",
    openTitle: "مفتوحة",
    earlierTitle: "السابقة",
    emptyTitle: "لا طلبات بعد",
    emptyCopy: "اطلب تحديًا وتابعه هنا حتى يُنشر.",
    errorTitle: "تعذّر تحميل طلباتك",
  },
  card: {
    suggests: (when: string) => `تمبا يقترح ${when}`,
    suggestsLine: (venue: string, asked: string) =>
      `في ${isolate(venue)}. طلبتم ${isolate(asked)}.`,
    partSeparator: "، ",
    venue: (name: string) => isolate(name),
    forTeam: (team: string) => `لـ ${isolate(team)}`,
    asked: {
      today: "اليوم",
      yesterday: "أمس",
      daysAgo: (n: number) =>
        plural("ar", n, {
          one: "قبل يوم",
          two: "قبل يومين",
          few: "قبل {n} أيام",
          many: "قبل {n} يومًا",
          other: "قبل {n} يوم",
        }),
    },
    steps: {
      requested: "طُلب",
      booking: "قيد الحجز",
      posted: "نُشر",
    },
    stepStatus: {
      done: "تم",
      current: "الآن",
      todo: "ليس بعد",
    },
    stepA11y: (label: string, status: string) => `${label}، ${status}`,
    footnote: {
      requested: {
        football: "لدى تمبا. تراه الفرق الأخرى بعد حجز الملعب ونشر التحدي.",
        padel: "لدى تمبا. تراه الثنائيات الأخرى بعد حجز الملعب ونشر التحدي.",
      },
      booking: {
        football: "تمبا يحجز الملعب. بعدها يظهر على اللوحة.",
        padel: "تمبا يحجز الملعب. بعدها يظهر على اللوحة.",
      },
      onBoard: {
        football: "على اللوحة. أول فريق يقبله يلعب ضدكم.",
        padel: "على اللوحة. أول ثنائي يقبله يلعب ضدكما.",
      },
      game: (team: string) => `صارت مباراة: تلعبون ضد ${isolate(team)}.`,
      gameUnnamed: "صارت مباراة.",
    },
    closed: {
      declined: "لم يتمكن تمبا من حجزه.",
      declinedBecause: (reason: string) =>
        `لم يتمكن تمبا من حجزه. ${isolate(reason)}`,
      withdrawn: "سحبتم الطلب.",
      suggestionDeclined: "رفضتم الوقت الجديد.",
      expired: "انتهى وقته قبل أن يُنشر.",
      notAccepted: {
        football: "لم يقبله أي فريق.",
        padel: "لم يقبله أي ثنائي.",
      },
      challengeWithdrawn: "سحبتم التحدي.",
    },
    actions: {
      accept_suggestion: "اقبل الوقت الجديد",
      decline_suggestion: "ارفض",
      withdraw: "اسحب الطلب",
    },
    menuA11y: (title: string) => `المزيد لطلب ${isolate(title)}`,
    openChallenge: "افتح التحدي",
    viewGame: "عرض المباراة",
    withdrawConfirm: {
      title: "تسحب هذا الطلب؟",
      description: "يتوقف تمبا عن العمل عليه. يمكنك الطلب من جديد في أي وقت.",
      confirm: "اسحب",
    },
    declineConfirm: {
      title: "ترفض الوقت الجديد؟",
      description:
        "الوقت الذي طلبته لم يعد متاحًا، لذا ينتهي الطلب. يمكنك الطلب من جديد.",
      confirm: "ارفض",
    },
    toasts: {
      accepted: "قُبل الوقت الجديد",
      declined: "رُفض الوقت الجديد",
      withdrawn: "سُحب الطلب",
    },
  },
  form: {
    title: "اطلب تحديًا",
    lead: {
      football:
        "اختر وقتًا ومكانًا. تمبا يحجز الملعب ثم ينشر التحدي للفرق الأخرى.",
      padel:
        "اختر وقتًا ومكانًا. تمبا يحجز الملعب ثم ينشر التحدي للثنائيات الأخرى.",
    },
    team: { football: "الفريق", padel: "الثنائي" },
    format: "الصيغة",
    venue: "الملعب",
    day: "اليوم",
    time: "البداية",
    level: "المستوى المطلوب",
    note: "سطر عنكم",
    noteShown: "يظهر على البطاقة",
    review: "مراجعة",
    edit: "تعديل",
    submit: "أرسل إلى تمبا",
    sent: "أُرسل إلى تمبا",
    pickTeam: { football: "اختر فريقًا", padel: "اختر ثنائيًا" },
    pickWhen: "اختر يومًا ووقتًا",
    liveCount: (n: number, cap: number) => `${n} من ${cap} طلبات مفتوحة`,
    capNotice: {
      football: (n: number) =>
        plural("ar", n, {
          one: "لهذا الفريق طلب واحد مفتوح. اسحبه لتطلب من جديد.",
          two: "لهذا الفريق طلبان مفتوحان. اسحب أحدهما لتطلب من جديد.",
          few: "لهذا الفريق {n} طلبات مفتوحة. اسحب أحدها لتطلب من جديد.",
          many: "لهذا الفريق {n} طلبًا مفتوحًا. اسحب أحدها لتطلب من جديد.",
          other: "لهذا الفريق {n} طلب مفتوح. اسحب أحدها لتطلب من جديد.",
        }),
      padel: (n: number) =>
        plural("ar", n, {
          one: "لهذا الثنائي طلب واحد مفتوح. اسحبه لتطلب من جديد.",
          two: "لهذا الثنائي طلبان مفتوحان. اسحب أحدهما لتطلب من جديد.",
          few: "لهذا الثنائي {n} طلبات مفتوحة. اسحب أحدها لتطلب من جديد.",
          many: "لهذا الثنائي {n} طلبًا مفتوحًا. اسحب أحدها لتطلب من جديد.",
          other: "لهذا الثنائي {n} طلب مفتوح. اسحب أحدها لتطلب من جديد.",
        }),
    },
    noTeamsTitle: "لا يمكن لأي من فرقك الطلب الآن",
    noTeamsCopy:
      "ثنائي البادل يحتاج إلى اللاعبَين، وفريق كرة القدم إلى خمسة في القائمة.",
    errorTitle: "تعذّر تحميل فرقك",
    rows: {
      team: { football: "الفريق", padel: "الثنائي" },
      format: "الصيغة",
      venue: "الملعب",
      when: "الموعد",
      level: "المستوى المطلوب",
      note: "سطركم",
      rematch: "مباراة إعادة",
      next: "التالي",
    },
    whenValue: (start: string, duration: string) => `${start}، ${duration}`,
    rematchValue: (team: string) =>
      `يصل تنبيه إلى ${isolate(team)} حين يُنشر على اللوحة`,
    next: {
      football:
        "يوافق تمبا أو يقترح وقتًا آخر، ثم يحجز الملعب وينشر التحدي. أول فريق يقبله يلعب ضدكم.",
      padel:
        "يوافق تمبا أو يقترح وقتًا آخر، ثم يحجز الملعب وينشر التحدي. أول ثنائي يقبله يلعب ضدكما.",
    },
    rematchAfter: " بعد نشره، ويبقى التحدي على اللوحة.",
  },
  operator: {
    title: "طلبات التحدي",
    lead: "تطلب الفرق وقتًا ومكانًا. وافق، واحجز الملعب، ثم انشر التحدي.",
    empty: "لا طلبات بالانتظار.",
    errorTitle: "تعذّر تحميل الطلبات",
    sections: {
      new: "جديدة",
      waiting: "بانتظار الفريق",
      booking: "قيد الحجز",
      posted: "منشورة",
      closed: "مغلقة",
    },
    venueIn: (place: string, city: string) => `${place}، ${isolate(city)}`,
    askedBy: (name: string) => `طلبه ${isolate(name)}`,
    rematch: (team: string) => `مباراة إعادة مع ${isolate(team)}`,
    askedFor: (when: string, venue: string) =>
      `طُلب ${when} في ${isolate(venue)}`,
    status: {
      requested: "وافق، أو اقترح وقتًا آخر، أو انشر.",
      suggested: "لم يردّ الفريق على الوقت الجديد بعد.",
      suggestionAccepted:
        "قبل الفريق الوقت الجديد. احجز الملعب ثم انشر التحدي.",
      booking: "تمت الموافقة. احجز الملعب ثم انشر التحدي.",
      onBoard: "على اللوحة. لم يقبله أي فريق بعد.",
      game: (team: string) => `قبله ${isolate(team)}. صارت مباراة.`,
      gameUnnamed: "قبله فريق. صارت مباراة.",
      notAccepted: "لم يقبله أي فريق. ألغِ حجز الملعب.",
      challengeWithdrawn: "سحب الفريق التحدي. ألغِ حجز الملعب.",
      declined: "مرفوض.",
      declinedBecause: (reason: string) => `مرفوض. ${isolate(reason)}`,
      withdrawn: "سحبه الفريق.",
      suggestionDeclined: "رفض الفريق الوقت الجديد.",
      expired: "انتهى وقته قبل أن يُنشر.",
    },
    actions: {
      agree: "وافق",
      suggest: "اقترح وقتًا آخر",
      post: "انشر",
      decline: "ارفض",
    },
    suggest: {
      title: "اقترح وقتًا آخر",
      description: "يقبله الفريق أو يرفضه.",
      day: "اليوم",
      time: "البداية",
      venue: "الملعب",
      submit: "أرسل إلى الفريق",
    },
    post: {
      title: "انشر على اللوحة",
      description: "تراه الفرق الأخرى، وأول من يقبله يلعب.",
      court: "الملعب الفرعي",
      noCourt: "لا ملعب فرعي بعد",
      price: "السعر للفرد",
      priceHint: "اختياري. تراه الفرق قبل أن تقبل.",
      pricePlaceholder: "1.500",
      submit: "انشر على اللوحة",
    },
    decline: {
      title: "ترفض هذا الطلب؟",
      reason: "لماذا؟ يرى الفريق هذا.",
      submit: "ارفض الطلب",
    },
    toasts: {
      agreed: "تمت الموافقة. أُبلغ الفريق.",
      suggested: "أُرسل الوقت الجديد إلى الفريق",
      posted: "نُشر على اللوحة",
      declined: "رُفض الطلب",
    },
    openChallenge: "افتح التحدي",
    viewGame: "عرض المباراة",
  },
} satisfies typeof source;
