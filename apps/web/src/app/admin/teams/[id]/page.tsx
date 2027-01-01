import { type Metadata } from "next";

import { TeamPage } from "~/components/admin/team-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Team" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  return <TeamPage id={(await params).id} />;
}
