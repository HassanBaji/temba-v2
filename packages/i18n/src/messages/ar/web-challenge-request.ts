import type { webChallengeRequest as source } from "../en/web-challenge-request";

export const webChallengeRequest = {
  loadingA11y: "جارٍ تحميل طلباتك",
  form: {
    moreDays: "أيام أخرى",
  },
  previewTitle: "معاينة الطلبات",
  preview: {
    requests:
      "الطلبات: وقت جديد بانتظار ردّك، وطلب لدى تمبا، وآخر قيد الحجز، وآخر على اللوحة، وآخر صار مباراة، وطلبان مغلقان",
    requestsDark: "الطلبات نفسها في الوضع الداكن",
    requestsPadel: "الطلبات: بادل، طلب لدى تمبا وآخر قيد الحجز",
    requestsEmpty: "الطلبات: لا طلبات بعد",
    requestsNoTeam: "الطلبات: لا فريق تطلب له",
    requestsLoading: "الطلبات: جارٍ التحميل",
    form: "نموذج الطلب: كرة القدم، أُرسل وفيه نواقص",
    formPadel: "نموذج الطلب: بادل، ثنائي واحد",
    review: "نموذج الطلب: مراجعة مباراة إعادة",
    formNoTeams: "نموذج الطلب: لا فريق يمكنه الطلب",
    cardPosted: "بطاقة اللوحة: تحدٍّ نشرته تمبا",
    cardPreference: "بطاقة اللوحة: تحدٍّ من فريق يستقبل العروض",
    detail: "صفحة التحدي: نشرته تمبا، ولفريق يمكنه القبول",
    detailDark: "الصفحة نفسها في الوضع الداكن",
    detailBlocked: "صفحة التحدي: الفريق غير مؤهل",
    detailNoTeam: "صفحة التحدي: لا فريق في هذه الرياضة",
    detailOwner: "صفحة التحدي: الفريق الذي طلبه",
    detailAccepted: "صفحة التحدي: قُبل وصار مباراة",
    acceptOne: "القبول: فريق واحد يمكنه القبول",
    acceptPick: "القبول: فريقان يمكنهما القبول",
    acceptBlocked: "القبول: الفريق غير مؤهل",
    acceptNoTeam: "القبول: لا فريق في هذه الرياضة",
    queue: "قائمة المشغّل: طلب في كل قسم",
    suggest: "المشغّل: اقتراح وقت آخر",
    post: "المشغّل: النشر على اللوحة",
    decline: "المشغّل: الرفض",
  },
} satisfies typeof source;
