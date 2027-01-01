import { type Metadata } from "next";

import { PlayersPage } from "~/components/admin/players-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Players" };

export default async function Page() {
  await requireAdminPage();
  return <PlayersPage />;
}
