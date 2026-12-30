import { notFound } from "next/navigation";

import { DashboardShell } from "~/components/dashboard-shell";
import { getRequestMessages } from "~/lib/request-locale";

import { SportContextPreviews } from "./sport-context-previews";

export default async function SportContextDesignPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  const m = await getRequestMessages();

  return (
    <DashboardShell title={m.sportContext.webHome.previewTitle} width="wide">
      <SportContextPreviews />
    </DashboardShell>
  );
}
