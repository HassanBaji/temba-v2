import { notFound } from "next/navigation";

import { DashboardShell } from "~/components/dashboard-shell";
import { getRequestMessages } from "~/lib/request-locale";

import { MaidanPreviews } from "./maidan-previews";

export default async function MaidanDesignPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  const m = await getRequestMessages();

  return (
    <DashboardShell title={m.webMaidan.previewTitle} width="wide">
      <MaidanPreviews />
    </DashboardShell>
  );
}
