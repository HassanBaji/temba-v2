import { notFound } from "next/navigation";

import { DashboardShell } from "~/components/dashboard-shell";

import { SocialCreatePreview } from "./preview-states";

export default function SocialCreateDesignPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  return (
    <DashboardShell
      title="Social create preview"
      hidePageHeader
      hideMobileTopBar
      hideNav
    >
      <SocialCreatePreview />
    </DashboardShell>
  );
}
