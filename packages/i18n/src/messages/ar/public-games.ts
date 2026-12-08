import { isolate } from "../../bidi";
import { plural } from "../../plural";
import type { publicGames as source } from "../en/public-games";

export const publicGames = {
  header: {
    groupTitle: "مباراة مجموعة",
    publicTitle: "مباراة عامة",
    membersOnly: "لأعضاء إحدى مجموعاتك.",
    shownInPublic: "لمجموعتك، وتظهر في العامة أيضًا.",
    noGroup: "بلا مجموعة. يجدها كل من على Temba في العامة.",
    inGroup: (group: string) => `في ${isolate(group)}.`,
    inGroupAtVenue: (group: string, venue: string) =>
      `في ${isolate(group)}، في ${isolate(venue)}.`,
  },
  who: {
    title: "لمن هذه المباراة",
    withGroup: "مع مجموعة",
    withGroupNote: "للأعضاء، أو افتحها للجميع",
    noGroup: "بلا مجموعة",
    noGroupNote: "كل من على Temba",
  },
  facts: {
    label: "ماذا يعني هذا الاختيار",
    whoCanJoin: "من يمكنه الانضمام",
    shownIn: "تظهر في",
    countsToward: "تُحتسب في",
    members: "أعضاء المجموعة",
    membersAndJoiners: "الأعضاء، وكل من ينضم",
    insideRange: "كل من يقع ضمن النطاق الذي تحدده",
    groupOnly: "المجموعة فقط",
    groupAndPublic: "المجموعة والعامة",
    public: "العامة",
    groupStanding: "ترتيب تلك المجموعة",
    publicRatingAtVerified: "التقييم العام، في النوادي الموثّقة",
    publicRating: "التقييم العام",
    nothing: "لا شيء، فهي ودية",
  },
  show: {
    title: "أظهرها في العامة أيضًا",
    note: "يجدها أي شخص. ينضم إلى المجموعة ليأخذ مكانًا.",
  },
  newPlayers: {
    title: "اللاعبون الجدد",
    ask: "اسألني أولًا",
    open: "ينضمون مباشرة",
  },
  group: {
    fromGroup: "من المجموعة",
    members: (n: number) =>
      plural("ar", n, {
        zero: "0 أعضاء",
        one: "عضو واحد",
        two: "عضوان",
        few: "{n} أعضاء",
        many: "{n} عضوًا",
        other: "{n} عضو",
      }),
    venueGroup: (members: string) => `${members}، مجموعة النادي نفسه`,
    lockedA11y: (name: string, meta: string) =>
      `${isolate(name)}، ${meta}. محددة من المجموعة التي بدأت منها.`,
  },
  venue: {
    setByGroup: "تحدده المجموعة",
    belongsToVenue: "هذه المجموعة تابعة للنادي، لذا تُلعب مبارياتها هنا.",
    verified: (city: string) =>
      `نادٍ موثّق، ${isolate(city)}. تُحتسب في التقييم العام`,
    friendly: (city: string) => `${isolate(city)}. ودية هنا`,
    verifiedLocked: (city: string) => `نادٍ موثّق، ${isolate(city)}`,
    anyVenueNote:
      "أي نادٍ يصلح. في النادي الموثّق تُؤكَّد النتيجة، فتُحتسب المباراة في التقييم العام.",
    noVerifiedNote: (sport: string) =>
      `أي نادٍ يصلح. لا يوجد نادٍ موثّق لـ${sport} بعد، لذا مباراة ${sport} العامة ودية حاليًا.`,
    allCount: (n: number) =>
      plural("ar", n, {
        zero: "لا نوادٍ",
        one: "النادي الوحيد",
        two: "كلا الناديين",
        few: "كل النوادي ({n})",
        many: "كل النوادي ({n})",
        other: "كل النوادي ({n})",
      }),
    noneForSport: (sport: string) => `لا نادٍ يوفّر ${sport} بعد.`,
  },
  range: {
    title: "نطاق التقييم",
    helper: "من هم خارج النطاق، أو بلا تقييم بعد، يطلبون الانضمام وأنت تقرر.",
    needed:
      "المباراة بلا مجموعة تحتاج إلى نطاق، لأن أي شخص يستطيع أخذ مكان. الباقي اختياري.",
    pick: "حدد نطاق التقييم، من وإلى",
  },
  review: {
    openTo: "مفتوحة لـ",
    anyoneRated: (range: string) => `كل من على Temba، بتقييم ${isolate(range)}`,
    anyone: "كل من على Temba",
    members: "أعضاء المجموعة",
    membersAndJoiners: "الأعضاء، وكل من ينضم",
    venueVerified: (venue: string) => `${isolate(venue)}، موثّق`,
  },
  card: {
    publicGame: "مباراة عامة",
    joinGroupToPlay: "انضم إلى المجموعة لتلعب",
    organizerApproves: "بموافقة المنظّم",
    joinStraightAway: "انضمام مباشر",
    rated: (range: string) => `التقييم ${isolate(range)}`,
    anyRating: "أي تقييم",
    friendly: "ودية",
    countsPublicRating: "تُحتسب في التقييم العام",
    originA11y: (origin: string) => `من ${isolate(origin)}`,
  },
  door: {
    note: "هذه مباراة المجموعة. أخذ مكان فيها يجعلك عضوًا، فترى مبارياتها القادمة وترتيبها.",
    joinAndPlay: "انضم إلى المجموعة والعب",
    joinOnly: "انضم إلى المجموعة فقط",
    approves: (name: string) =>
      `${isolate(name)} يوافق على اللاعبين الجدد. يُحفظ مكانك حتى ذلك الحين.`,
    approvesNoName:
      "أحد المنظّمين يوافق على اللاعبين الجدد. يُحفظ مكانك حتى ذلك الحين.",
    straightAway: "تنضم إلى المجموعة وتأخذ مكانًا فورًا.",
    fullStraightAway:
      "المباراة ممتلئة. تنضم إلى المجموعة وتدخل قائمة الانتظار.",
    requestSentHeld: "أُرسل الطلب. مكانك محفوظ.",
    requestSent: "أُرسل الطلب.",
    asked: (name: string) =>
      `تم إبلاغ ${isolate(name)}. سيصلك إشعار في الحالتين.`,
    askedNoName: "تم إبلاغ المنظّمين. سيصلك إشعار في الحالتين.",
    withdraw: "سحب الطلب",
    withdrawing: "جارٍ السحب…",
    joining: "جارٍ الانضمام…",
    blocked: "لا يمكنك الانضمام إلى هذه المجموعة.",
    openGroup: (name: string) => `افتح ${isolate(name)}`,
    ratingAny: "أي تقييم، والمجموعة توازن الفرق",
    toast: {
      seated: "انضممت إلى المجموعة وأخذت مكانًا.",
      waitlisted:
        "انضممت إلى المجموعة. المباراة ممتلئة، فأنت في قائمة الانتظار.",
      joined: "انضممت إلى المجموعة.",
      joinedNoSeat: "انضممت إلى المجموعة. خذ مكانًا متى شئت.",
      requested: "أُرسل الطلب.",
      withdrawn: "سُحب الطلب.",
    },
  },
  requests: {
    fromPublic: "من العامة",
    newCount: (n: number) =>
      plural("ar", n, {
        zero: "لا جديد",
        one: "طلب جديد",
        two: "طلبان جديدان",
        few: "{n} جديدة",
        many: "{n} جديدًا",
        other: "{n} جديد",
      }),
    joinAndPlay: "يريد الانضمام إلى المجموعة واللعب في هذه المباراة.",
    joinAndPlayOn: (day: string) => `يريد الانضمام إلى المجموعة واللعب ${day}.`,
    joinOnly: "يريد الانضمام إلى المجموعة فقط.",
    rated: (level: string) => `التقييم ${isolate(level)}`,
    noRating: "بلا تقييم بعد",
    approveNote: "الموافقة تجعل اللاعب عضوًا وتمنحه المكان المحفوظ.",
  },
  settings: {
    shownIn: "تظهر في",
    newPlayers: "اللاعبون الجدد",
    seatsHeld: "أماكن محفوظة",
  },
  errors: {
    operatorOnly: "إنشاء المباريات العامة متاح لفريق Temba فقط حاليًا",
    needsRange: "المباراة العامة تحتاج إلى نطاق تقييم، من وإلى",
    venueSport: "هذا النادي لا يوفّر تلك الرياضة",
    verifiedGroupOnly: "المجموعة الموثّقة وحدها تُظهر مباراة في العامة",
    hiddenNotPublic: "المباراة الظاهرة في العامة لا يمكن إخفاؤها",
    joinGroupToPlay: "انضم إلى المجموعة لتأخذ مكانًا في هذه المباراة",
    notShownInPublic: "هذه المباراة لا تظهر في العامة",
  },
} satisfies typeof source;
