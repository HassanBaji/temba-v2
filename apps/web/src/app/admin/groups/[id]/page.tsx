import { type Metadata } from "next";

import { GroupPage } from "~/components/admin/group-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Group" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  return <GroupPage id={(await params).id} />;
}
