import { type Metadata } from "next";

import { GamePage } from "~/components/admin/game-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Game" };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  return <GamePage id={(await params).id} />;
}
