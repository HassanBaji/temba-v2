import { type Metadata } from "next";

import { GamesPage } from "~/components/admin/games-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Games" };

export default async function Page() {
  await requireAdminPage();
  return <GamesPage />;
}
