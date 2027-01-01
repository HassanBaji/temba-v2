import { type Metadata } from "next";
import type { ReactNode } from "react";

import { AdminProvider } from "~/components/admin/admin-context";
import { AdminShell } from "~/components/admin/admin-shell";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = {
  title: { template: "%s · Temba admin", default: "Temba admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdminPage();
  return (
    <AdminProvider admin={admin}>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
