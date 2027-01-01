import { type Metadata } from "next";

import { SocialsPage } from "~/components/admin/socials-page";
import { requireAdminPage } from "~/lib/admin/require-admin-page";

export const metadata: Metadata = { title: "Socials" };

export default async function Page() {
  await requireAdminPage();
  return <SocialsPage />;
}
