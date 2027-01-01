import { type Metadata } from "next";

import { OverviewPage } from "~/components/admin/overview-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Overview" };

export default async function Page() {
  await requireAdminPage();
  return <OverviewPage />;
}
