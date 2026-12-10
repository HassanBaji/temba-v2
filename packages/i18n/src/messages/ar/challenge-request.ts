import type { challengeRequest as source } from "../en/challenge-request";

export const challengeRequest = {
  errors: {
    notFound: "هذا الطلب لم يعد موجودًا",
    closed: "هذا الطلب مغلق",
    noSuggestion: "لا يوجد وقت جديد للرد عليه",
    movedOn: "تغيّرت حالة هذا الطلب. حدّث الصفحة وحاول من جديد.",
    startTooSoon: "اختر موعدًا بعد يوم على الأقل لتتمكن تمبا من الحجز",
    startTooFar: (days: number) => `اختر موعدًا خلال ${days} يومًا`,
    capReached: (cap: number) =>
      `يمكن للفريق أن يكون له ${cap} طلبات مفتوحة. اسحب أحدها أولًا.`,
    sameTerms: "هذا هو الوقت والملعب المسجّلان في الطلب",
    postTooSoon: "اختر موعدًا بعد أكثر من ساعة",
    teamGone: "الفريق لم يعد موجودًا",
    reasonTooLong: (max: number) => `اجعل السبب في حدود ${max} حرفًا`,
  },
} satisfies typeof source;
