import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BottomNavBar } from "./bottom-nav";

vi.mock("~/lib/maidan-in-nav", () => ({ MAIDAN_IN_NAV: true }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const TABS = ["Home", "Games", "Maidan", "Groups", "Profile"] as const;
const MARK = /<span data-slot="bottom-nav-mark"[^>]*>.*?<\/svg><\/span>/;
const ACTIVE_LINE = "before:bg-ink";

/** Each tab's link, by its label. */
function tabs(pathname: string): Record<(typeof TABS)[number], string> {
  const html = renderToStaticMarkup(createElement(BottomNavBar, { pathname }));
  const links = html.match(/<a [^>]*>.*?<\/a>/g) ?? [];
  expect(links).toHaveLength(TABS.length);
  return Object.fromEntries(
    TABS.map((title, index) => {
      expect(links[index]).toContain(`<span>${title}</span>`);
      return [title, links[index]];
    }),
  ) as Record<(typeof TABS)[number], string>;
}

function openingTag(link: string) {
  return link.slice(0, link.indexOf(">") + 1);
}

describe("BottomNavBar", () => {
  it("draws Home, Games, Maidan, Groups, Profile, Maidan in the middle", () => {
    const bar = tabs("/dashboard");
    expect(openingTag(bar.Maidan)).toContain('href="/dashboard/maidan"');
  });

  it("draws Maidan as an ink block with a paper icon, ringed in the bar's own colour", () => {
    const mark = MARK.exec(tabs("/dashboard").Maidan)?.[0] ?? "";
    for (const token of ["bg-ink", "text-paper", "border-paper"]) {
      expect(mark.split(/[\s"]/)).toContain(token);
    }
    expect(mark).toContain("size-[46px]");
    expect(mark).toContain("border-[3px]");
    expect(mark).toContain("rounded-xl");
    expect(mark).toContain("<svg");
    expect(mark).not.toContain("control");
    expect(mark).not.toContain("shadow");
  });

  it("marks no other tab", () => {
    const bar = tabs("/dashboard/maidan");
    for (const title of TABS) {
      expect(MARK.test(bar[title])).toBe(title === "Maidan");
    }
  });

  it("draws the same block whichever tab is active", () => {
    const onMaidan = MARK.exec(tabs("/dashboard/maidan").Maidan)?.[0];
    const onHome = MARK.exec(tabs("/dashboard").Maidan)?.[0];
    expect(onMaidan).toBeDefined();
    expect(onMaidan).toBe(onHome);
  });

  it("turns only the label ink and heavier on Maidan, with no line above", () => {
    const link = openingTag(tabs("/dashboard/maidan/play/versus").Maidan);
    expect(link).toContain('aria-current="page"');
    expect(link).toContain("text-ink");
    expect(link).toContain("font-semibold");
    expect(link).not.toContain(ACTIVE_LINE);
  });

  it("leaves the Maidan label muted like any inactive tab elsewhere", () => {
    const bar = tabs("/dashboard");
    const maidan = openingTag(bar.Maidan);
    expect(maidan).not.toContain("aria-current");
    for (const token of ["text-muted-foreground", "font-medium"]) {
      expect(maidan).toContain(token);
      expect(openingTag(bar.Games)).toContain(token);
    }
  });

  it("keeps the thin line above the active one of the other four", () => {
    const bar = tabs("/dashboard/games/g1");
    for (const title of TABS) {
      const link = openingTag(bar[title]);
      expect(link.includes(ACTIVE_LINE)).toBe(title === "Games");
      expect(link.includes('aria-current="page"')).toBe(title === "Games");
    }
  });

  it("gives every tab the same link box and focus ring", () => {
    const bar = tabs("/dashboard");
    for (const title of TABS) {
      const link = openingTag(bar[title]);
      expect(link).toContain("focus-visible:ring-[3px]");
      expect(link).toContain("justify-center");
      expect(link).toContain("gap-0.5");
    }
  });
});
