import { type Metadata } from "next";

import { GroupsPage } from "~/components/admin/groups-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Groups" };

export default async function Page() {
  await requireAdminPage();
  return <GroupsPage />;
}
