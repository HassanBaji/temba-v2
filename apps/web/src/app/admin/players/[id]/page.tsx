import { type Metadata } from "next";

import { PlayerPage } from "~/components/admin/player-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Player" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  return <PlayerPage id={(await params).id} />;
}
