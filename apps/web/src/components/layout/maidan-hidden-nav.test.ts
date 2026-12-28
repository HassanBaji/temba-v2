import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "~/components/ui/sidebar";

import { appNavItems } from "./app-nav";
import { AppRail } from "./app-rail";
import { BottomNavBar } from "./bottom-nav";

vi.mock("~/lib/maidan-in-nav", () => ({ MAIDAN_IN_NAV: false }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/components/notifications/notification-bell", () => ({
  NotificationBell: () => null,
}));

describe("the nav with Maidan hidden", () => {
  it("keeps Home, Games, Groups, Profile in order, none marked", () => {
    const items = appNavItems(messagesFor("en"));
    expect(items.map((item) => item.slot)).toEqual([
      "home",
      "games",
      "groups",
      "you",
    ]);
    expect(items.some((item) => item.marked)).toBe(false);
  });

  it("draws four equal columns in the bottom bar and no Maidan", () => {
    const html = renderToStaticMarkup(
      createElement(BottomNavBar, { pathname: "/dashboard" }),
    );
    expect(html).toContain("repeat(4, minmax(0, 1fr))");
    expect(html).not.toContain("/dashboard/maidan");
    expect(html).not.toContain("bottom-nav-mark");
  });

  it("draws no Maidan in the rail", () => {
    const html = renderToStaticMarkup(
      createElement(SidebarProvider, null, createElement(AppRail)),
    );
    expect(html).toContain('href="/dashboard/groups"');
    expect(html).not.toContain("/dashboard/maidan");
    expect(html).not.toContain("rail-mark");
  });
});
