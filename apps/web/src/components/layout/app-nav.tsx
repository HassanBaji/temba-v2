import { CircleUser, House, Swords, Users } from "lucide-react";

import type { Messages } from "@repo/i18n/messages";
import { MAIDAN_IN_NAV } from "~/lib/maidan-in-nav";
import { MAIDAN_HREF } from "~/lib/maidan-paths";
import { Field } from "../ui/icons/field";

export type AppNavSlot = "home" | "games" | "maidan" | "groups" | "you";

export type AppNavItem = {
  title: string;
  href: string;
  icon: React.ReactNode;
  match: "exact" | "prefix";
  slot: AppNavSlot;
  /** Drawn as a solid block on every page, whichever item is active (ADR-0126). */
  marked?: boolean;
  /** Other parts of the site that belong to this item: a page under one lights it too. */
  alsoUnder?: readonly string[];
};

export function appNavItems(m: Messages): AppNavItem[] {
  const items: AppNavItem[] = [
    {
      title: m.common.home,
      href: "/dashboard",
      icon: <House className="size-[21px]" aria-hidden="true" />,
      match: "exact",
      slot: "home",
    },
    {
      title: m.common.games,
      href: "/dashboard/games",
      icon: (
        <Field
          className="size-[21px]"
          width={21}
          height={21}
          aria-hidden="true"
        />
      ),
      match: "prefix",
      slot: "games",
    },
    {
      title: m.common.maidan,
      href: MAIDAN_HREF,
      icon: <Swords className="size-[21px]" aria-hidden="true" />,
      match: "prefix",
      slot: "maidan",
      marked: true,
      alsoUnder: ["/dashboard/teams"],
    },
    {
      title: m.common.groups,
      href: "/dashboard/groups",
      icon: <Users className="size-[21px]" aria-hidden="true" />,
      match: "prefix",
      slot: "groups",
    },
    {
      title: m.common.profile,
      href: "/dashboard/you",
      icon: <CircleUser className="size-[21px]" aria-hidden="true" />,
      match: "prefix",
      slot: "you",
    },
  ];
  return items.filter((item) => item.slot !== "maidan" || MAIDAN_IN_NAV);
}

export function isNavItemActive(pathname: string, item: AppNavItem) {
  if (item.match === "exact") {
    return pathname === item.href;
  }
  return [item.href, ...(item.alsoUnder ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}
