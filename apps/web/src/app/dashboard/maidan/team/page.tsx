"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { DashboardRouteLoading } from "~/components/layout/dashboard-route-loading";
import { MAIDAN_VERSUS_HREF } from "~/lib/maidan-paths";
import { challengesTabQuery } from "@repo/domain/challenges-tab";

/** My team is not built yet: until it is, it opens the Teams segment of Versus. */
export default function MaidanTeamPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(`${MAIDAN_VERSUS_HREF}${challengesTabQuery("teams")}`);
  }, [router]);

  return <DashboardRouteLoading />;
}
