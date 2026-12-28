import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SidebarProvider } from "~/components/ui/sidebar";

import { AppRail } from "./app-rail";

let pathname = "/dashboard";

vi.mock("~/lib/maidan-in-nav", () => ({ MAIDAN_IN_NAV: true }));
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/components/notifications/notification-bell", () => ({
  NotificationBell: () => null,
}));

const MARK = /<span data-slot="rail-mark"[^>]*>.*?<\/svg><\/span>/g;

/** The rail's links to the five sections, by label. */
function rail(path: string) {
  pathname = path;
  const html = renderToStaticMarkup(
    createElement(SidebarProvider, null, createElement(AppRail)),
  );
  const links = html.match(/<a [^>]*>.*?<\/a>/g) ?? [];
  const link = (title: string) => {
    const found = links.find((candidate) =>
      candidate.endsWith(`<span>${title}</span></a>`),
    );
    if (!found) throw new Error(`No ${title} in the rail`);
    return found;
  };
  return { html, link };
}

describe("AppRail", () => {
  it("draws Maidan's icon in an ink block, and no other item's", () => {
    const { html, link } = rail("/dashboard");
    const marks = html.match(MARK) ?? [];

    expect(marks).toHaveLength(1);
    expect(link("Maidan")).toContain(marks[0]);
    for (const token of ["bg-ink", "text-paper"]) {
      expect(marks[0]?.split(/[\s"]/)).toContain(token);
    }
    expect(marks[0]).not.toContain("control");
    expect(marks[0]).not.toContain("shadow");
  });

  it("draws the same block whichever item is active", () => {
    const onHome = rail("/dashboard").html.match(MARK);
    const onMaidan = rail("/dashboard/maidan/team").html.match(MARK);
    expect(onHome).toHaveLength(1);
    expect(onMaidan).toEqual(onHome);
  });

  it("shows Maidan active like any other item", () => {
    const active = (link: string) => ({
      current: link.includes('aria-current="page"'),
      state: /data-active="(true|false)"/.exec(link)?.[1],
      bar: link.includes("border-s-[3px]"),
    });
    const on = { current: true, state: "true", bar: true };
    const off = { current: false, state: "false", bar: false };

    const onMaidan = rail("/dashboard/maidan/play/versus");
    expect(active(onMaidan.link("Maidan"))).toEqual(on);
    expect(active(onMaidan.link("Games"))).toEqual(off);

    const onGames = rail("/dashboard/games");
    expect(active(onGames.link("Maidan"))).toEqual(off);
    expect(active(onGames.link("Games"))).toEqual(on);
  });
});
