import { type Metadata } from "next";

import { AuditPage } from "~/components/admin/audit-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Audit log" };

export default async function Page() {
  await requireAdminPage();
  return <AuditPage />;
}
