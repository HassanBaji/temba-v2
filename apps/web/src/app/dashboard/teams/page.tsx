import { redirect } from "next/navigation";

import { MAIDAN_TEAM_HREF } from "~/lib/maidan-paths";

/**
 * Maidan › My team lists the viewer's Teams (ADR-0125). This path stays for
 * bookmarks and old links.
 */
export default function TeamsIndexPage() {
  redirect(MAIDAN_TEAM_HREF);
}
