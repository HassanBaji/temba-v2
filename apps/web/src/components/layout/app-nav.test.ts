import { messagesFor } from "@repo/i18n/messages";
import { describe, expect, it, vi } from "vitest";

import { appNavItems, isNavItemActive, type AppNavItem } from "./app-nav";

vi.mock("~/lib/maidan-in-nav", () => ({ MAIDAN_IN_NAV: true }));

const items = appNavItems(messagesFor("en"));

function item(slot: AppNavItem["slot"]): AppNavItem {
  const found = items.find((candidate) => candidate.slot === slot);
  if (!found) throw new Error(`No ${slot} tab`);
  return found;
}

describe("appNavItems", () => {
  it("orders the tabs Home, Games, Maidan, Groups, Profile", () => {
    expect(items.map((tab) => tab.title)).toEqual([
      "Home",
      "Games",
      "Maidan",
      "Groups",
      "Profile",
    ]);
    expect(items.map((tab) => tab.slot)).toEqual([
      "home",
      "games",
      "maidan",
      "groups",
      "you",
    ]);
  });

  it("names the middle tab in Arabic too", () => {
    expect(appNavItems(messagesFor("ar"))[2]?.title).toBe("الميدان");
  });

  it("marks Maidan, the middle tab, and no other", () => {
    expect(items.filter((tab) => tab.marked).map((tab) => tab.slot)).toEqual([
      "maidan",
    ]);
    expect(items[2]).toBe(item("maidan"));
  });

  it("opens the Maidan hub", () => {
    expect(item("maidan").href).toBe("/dashboard/maidan");
  });
});

describe("isNavItemActive", () => {
  it.each([
    "/dashboard/maidan",
    "/dashboard/maidan/team",
    "/dashboard/maidan/play",
    "/dashboard/maidan/play/versus",
    "/dashboard/maidan/requests/new",
    "/dashboard/maidan/challenges/c1",
  ])("lights Maidan on %s", (pathname) => {
    expect(isNavItemActive(pathname, item("maidan"))).toBe(true);
    expect(items.filter((tab) => isNavItemActive(pathname, tab))).toHaveLength(
      1,
    );
  });

  it.each(["/dashboard", "/dashboard/games", "/dashboard/maidans"])(
    "leaves Maidan unlit on %s",
    (pathname) => {
      expect(isNavItemActive(pathname, item("maidan"))).toBe(false);
    },
  );

  it.each(["/dashboard/teams/t1", "/dashboard/teams/new", "/dashboard/teams"])(
    "lights Maidan on %s: Teams live in Maidan",
    (pathname) => {
      expect(items.filter((tab) => isNavItemActive(pathname, tab))).toEqual([
        item("maidan"),
      ]);
    },
  );

  it("leaves Maidan unlit on a path that only starts like Teams", () => {
    expect(isNavItemActive("/dashboard/teamsheet", item("maidan"))).toBe(false);
  });

  it("lights Home on the dashboard itself only", () => {
    expect(isNavItemActive("/dashboard", item("home"))).toBe(true);
    expect(isNavItemActive("/dashboard/maidan", item("home"))).toBe(false);
  });
});
