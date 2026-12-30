import { notFound } from "next/navigation";

import { DashboardShell } from "~/components/dashboard-shell";
import { getRequestMessages } from "~/lib/request-locale";

import { RequestsPreviews } from "./requests-previews";

export default async function RequestsDesignPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  const m = await getRequestMessages();

  return (
    <DashboardShell title={m.webChallengeRequest.previewTitle} width="wide">
      <RequestsPreviews />
    </DashboardShell>
  );
}
