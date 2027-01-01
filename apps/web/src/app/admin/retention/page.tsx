import { type Metadata } from "next";

import { RetentionPage } from "~/components/admin/retention-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Retention" };

export default async function Page() {
  await requireAdminPage();
  return <RetentionPage />;
}
