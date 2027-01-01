import { type Metadata } from "next";

import { TeamsPage } from "~/components/admin/teams-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Teams" };

export default async function Page() {
  await requireAdminPage();
  return <TeamsPage />;
}
