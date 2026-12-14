import type { Locale } from "@repo/i18n/locale";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import {
  SectionHead,
  SectionPage,
  type SectionPageProps,
} from "./section-page";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/team",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

function page(
  props: Partial<Omit<SectionPageProps, "children">> = {},
  locale: Locale = "en",
) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(SectionPage, {
        section: "team",
        sport: "football",
        title: "Gooz FC",
        pictureLabel: "A team",
        ...props,
        children: createElement(
          Fragment,
          null,
          createElement("p", { id: "first" }, "one"),
          createElement("p", { id: "second" }, "two"),
        ),
      }),
    }),
  );
}

function backLink(html: string) {
  return /<a [^>]*data-slot="maidan-back-link"[^>]*>.*?<\/a>/.exec(html)?.[0];
}

describe("SectionPage", () => {
  it("leads back to the hub unless told where else", () => {
    const link = backLink(page());
    expect(link).toContain('href="/dashboard/maidan"');
    expect(link).toContain('aria-label="Back to Maidan"');
    expect(link).toMatch(/Maidan<\/a>$/);
  });

  it("names another page it leads back to", () => {
    const link = backLink(
      page({ backHref: "/dashboard/maidan/play", backLabel: "Play" }),
    );
    expect(link).toContain('href="/dashboard/maidan/play"');
    expect(link).toContain('aria-label="Back to Play"');
    expect(link).toMatch(/Play<\/a>$/);
  });

  it("flips the back arrow where the page reads right to left", () => {
    expect(backLink(page())).toContain("rtl:-scale-x-100");
    expect(backLink(page({}, "ar"))).toContain(
      'aria-label="العودة إلى الميدان"',
    );
  });

  it("draws the section's picture and says what it shows", () => {
    const html = page({
      section: "play",
      sport: "padel",
      pictureLabel: "Two pairs",
    });
    const picture = /<svg data-slot="maidan-picture"[^>]*>/.exec(html)?.[0];
    expect(picture).toContain('role="img"');
    expect(picture).toContain('aria-label="Two pairs"');
    expect(picture).toContain("h-28");
    expect(picture).toContain("md:@[36rem]:h-40");
  });

  it("carries the page's one h1, then the lead, then the page's blocks in order", () => {
    const html = page({ lead: "You are the captain" });
    expect(html.match(/<h1/g)).toHaveLength(1);
    const order = [
      'data-slot="maidan-back-link"',
      'data-slot="maidan-picture"',
      ">Gooz FC</h1>",
      ">You are the captain</p>",
      '<p id="first">',
      '<p id="second">',
    ].map((part) => html.indexOf(part));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("draws no lead when there is none", () => {
    for (const lead of [undefined, null, ""]) {
      const html = page({ lead });
      expect(html).toMatch(/<\/h1><div/);
    }
  });
});

describe("SectionHead", () => {
  function head(props: Parameters<typeof SectionHead>[0]) {
    return renderToStaticMarkup(createElement(SectionHead, props));
  }

  it("is a second-level heading with its count across from it", () => {
    const html = head({ title: "Squad", count: "14 of 20", id: "squad" });
    expect(html).toMatch(/<h2 id="squad"[^>]*>Squad<\/h2>/);
    expect(html).toMatch(/<p [^>]*>14 of 20<\/p>/);
  });

  it("shows a count of zero and leaves a missing one out", () => {
    expect(head({ title: "Open", count: 0 })).toMatch(/<p [^>]*>0<\/p>/);
    expect(head({ title: "Open" })).not.toContain("<p");
    expect(head({ title: "Open", count: null })).not.toContain("<p");
  });
});
