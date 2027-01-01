import { type Metadata } from "next";

import { ActivityPage } from "~/components/admin/activity-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Activity" };

export default async function Page() {
  await requireAdminPage();
  return <ActivityPage />;
}
