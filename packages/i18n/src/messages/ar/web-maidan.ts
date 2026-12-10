import type { webMaidan as source } from "../en/web-maidan";

export const webMaidan = {
  description: "مباريات ينشرها تمبا: تحدَّ فريقًا أو انضم بمفردك",
  previewTitle: "معاينة الميدان",
  preview: {
    hubFootball: "الميدان: كرة القدم، فريق، ووقت مقترح بانتظار ردّك",
    hubFootballDark: "الميدان نفسه في الوضع الداكن",
    hubPadel: "الميدان: بادل، ثنائي",
    hubNoTeam: "الميدان: لا فريق بعد",
    hubOperator: "الميدان: مشغّل، وطلبات بانتظار تمبا",
    actions: "قائمة الإجراءات",
    teamFootball: "فريقي: كرة القدم",
    teamPadel: "ثنائيّي: بادل",
    teamNone: "فريقي: لا فريق بعد، ودعوة واحدة",
    playFootball: "اللعب: كرة القدم",
    playPadel: "اللعب: بادل",
  },
  backTo: (page: string) => `العودة إلى ${page}`,
} satisfies typeof source;
