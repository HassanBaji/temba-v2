import { type Metadata } from "next";

import { VenuePage } from "~/components/admin/venue-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Venue" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  return <VenuePage id={(await params).id} />;
}
