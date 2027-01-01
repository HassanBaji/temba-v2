import { type Metadata } from "next";

import { VenuesPage } from "~/components/admin/venues-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Venues" };

export default async function Page() {
  await requireAdminPage();
  return <VenuesPage />;
}
