"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { DashboardRouteLoading } from "~/components/layout/dashboard-route-loading";
import { MAIDAN_VERSUS_HREF } from "~/lib/maidan-paths";

/** The hub is not built yet: until it is, Maidan opens on Versus. */
export default function MaidanPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(MAIDAN_VERSUS_HREF);
  }, [router]);

  return <DashboardRouteLoading />;
}
