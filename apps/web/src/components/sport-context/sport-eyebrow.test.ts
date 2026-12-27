import type { Locale } from "@repo/i18n/locale";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import { SportEyebrow } from "./sport-eyebrow";

const context = vi.hoisted(() => ({ sport: "football", canSwitch: true }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("./sport-context-provider", () => ({
  useSportContext: () => context,
}));
vi.mock("./sport-sheet", () => ({ SportSheet: () => null }));

function render(locale: Locale = "en") {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(SportEyebrow),
    }),
  );
}

describe("SportEyebrow", () => {
  beforeEach(() => {
    context.sport = "football";
    context.canSwitch = true;
  });

  it("is a button that opens the sheet for a player with two sports", () => {
    const html = render();
    expect(html).toMatch(/^<button[^>]*aria-haspopup="dialog"/);
    expect(html).toContain('aria-label="Football. Switch sport"');
  });

  it("names the sport in Arabic", () => {
    context.sport = "padel";
    expect(render("ar")).toContain("تبديل الرياضة");
  });

  it("is a plain line for a player with one sport", () => {
    context.canSwitch = false;
    const html = render();
    expect(html).toContain("Football");
    expect(html).not.toContain("<button");
  });
});
