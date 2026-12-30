import type { mobileMaidan as source } from "../en/mobile-maidan";

export const mobileMaidan = {
  loadingA11y: "جارٍ تحميل الميدان",
  backTo: (page: string) => `العودة إلى ${page}`,
} satisfies typeof source;
