import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { colors, darkColors, type ColorRole } from "@repo/design-tokens";
import {
  maidanModePictures,
  maidanSectionColours,
  maidanSectionPictures,
  type MaidanModeKey,
  type MaidanPictureSport,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MaidanPicture } from "./maidan-picture";
import { ModePicture } from "./mode-picture";
import { roleVariable } from "./picture-frame";
import { SectionSquare } from "./section-square";

const SECTIONS = Object.keys(maidanSectionPictures) as MaidanSectionKey[];
const SPORTS: MaidanPictureSport[] = ["football", "padel"];
const MODES = Object.keys(maidanModePictures) as MaidanModeKey[];
const PICTURES = SECTIONS.flatMap((section) =>
  SPORTS.map((sport): [MaidanSectionKey, MaidanPictureSport] => [
    section,
    sport,
  ]),
);
const HEX = /#[0-9a-f]{6}\b/gi;

function picture(
  section: MaidanSectionKey,
  sport: MaidanPictureSport,
  label?: string,
) {
  return renderToStaticMarkup(
    createElement(MaidanPicture, { section, sport, label }),
  );
}

function modePicture(mode: MaidanModeKey) {
  return renderToStaticMarkup(createElement(ModePicture, { mode }));
}

function shapes(html: string) {
  return html.match(/<(circle|rect|path) /g) ?? [];
}

describe("MaidanPicture", () => {
  it("draws ten pictures: five sections in two sports", () => {
    expect(PICTURES).toHaveLength(10);
  });

  it.each(PICTURES)(
    "paints %s for %s in the section's two colours and no other",
    (section, sport) => {
      const html = picture(section, sport);
      const { disc, shade } = maidanSectionColours[section];

      expect(html).toContain(`style="background-color:${disc}"`);
      expect(html).toContain(`="${shade}"`);
      expect(new Set(html.match(HEX))).toEqual(new Set([disc, shade]));
    },
  );

  it.each(PICTURES)("draws every element of %s for %s", (section, sport) => {
    expect(shapes(picture(section, sport))).toHaveLength(
      maidanSectionPictures[section][sport].length,
    );
  });

  it("reads its light tone from the theme, so it follows the scheme", () => {
    const html = picture("team", "football");
    expect(html).toContain('fill="var(--on-control)"');
    expect(html).not.toContain(colors.onControl);
  });

  it("keeps an element's opacity", () => {
    for (const [section, sport] of PICTURES) {
      const faded = maidanSectionPictures[section][sport].filter(
        (element) => element.opacity !== undefined,
      );
      const groups = picture(section, sport).match(/<g opacity="[\d.]+">/g);
      expect(groups ?? []).toEqual(
        faded.map((element) => `<g opacity="${element.opacity}">`),
      );
    }
  });

  it("covers its box and is cropped around its centre", () => {
    const html = picture("play", "padel");
    expect(html).toContain('viewBox="0 0 320 140"');
    expect(html).toContain('preserveAspectRatio="xMidYMid slice"');
  });

  it("is decorative unless it is named", () => {
    const decorative = picture("team", "padel");
    expect(decorative).toContain('aria-hidden="true"');
    expect(decorative).not.toContain("role=");

    const named = picture("team", "padel", "A pair");
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="A pair"');
    expect(named).not.toContain("aria-hidden");
  });
});

describe("ModePicture", () => {
  it("is drawn in the band's box, and cut to a square for a list row", () => {
    expect(modePicture("versus")).toContain('viewBox="0 0 320 140"');
    expect(
      renderToStaticMarkup(
        createElement(ModePicture, { mode: "versus", thumb: true }),
      ),
    ).toContain('viewBox="55 -35 210 210"');
  });

  it.each(MODES)(
    "draws %s in Color roles, with no colour of its own",
    (mode) => {
      const html = modePicture(mode);
      expect(html).toContain('style="background-color:var(--muted)"');
      expect(html.match(HEX)).toBeNull();
      for (const paint of html.match(/(?:fill|stroke)="[^"]*"/g) ?? []) {
        expect(paint).toMatch(
          /="(?:none|var\(--[a-z-]+\)|url\(#mode-hatch-\w+\))"/,
        );
      }
    },
  );

  it("hatches a seat nobody has taken, over paper", () => {
    const html = modePicture("rush");
    const seats = maidanModePictures.rush.filter(
      (element) => element.tone === "hatch",
    );
    const id = /<pattern id="(mode-hatch-\w+)"/.exec(html)?.[1];

    expect(seats.length).toBeGreaterThan(0);
    expect(id).toBeDefined();
    expect(html).toContain('fill="var(--hatch-stroke-paper)"');
    expect(html.split(`fill="url(#${id})"`)).toHaveLength(seats.length + 1);
    expect(html.split('fill="var(--card)"')).toHaveLength(seats.length + 1);
    expect(shapes(html)).toHaveLength(
      maidanModePictures.rush.length + seats.length + 1,
    );
  });

  it("draws no pattern for a mode with no empty seat", () => {
    expect(
      maidanModePictures.versus.some((element) => element.tone === "hatch"),
    ).toBe(false);
    expect(modePicture("versus")).not.toContain("<pattern");
  });
});

describe("SectionSquare", () => {
  it.each(SECTIONS)("is the %s section's own colour", (section) => {
    const html = renderToStaticMarkup(
      createElement(SectionSquare, { section }),
    );
    expect(html).toContain(
      `style="background-color:${maidanSectionColours[section].disc}"`,
    );
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("roleVariable", () => {
  const css = readFileSync(
    createRequire(import.meta.url).resolve("@repo/design-tokens/theme.css"),
    "utf8",
  );

  function scheme(selector: string) {
    const start = css.indexOf(`${selector} {`);
    expect(start).toBeGreaterThanOrEqual(0);
    return css.slice(start, css.indexOf("}", start));
  }

  it.each(Object.entries(roleVariable) as [ColorRole, string][])(
    "reads %s from the variable the theme sets in both schemes",
    (role, variable) => {
      const name = /^var\((--[a-z-]+)\)$/.exec(variable)?.[1];
      expect(name).toBeDefined();
      expect(scheme(":root, .light")).toContain(`${name}: ${colors[role]};`);
      expect(scheme(".dark")).toContain(`${name}: ${darkColors[role]};`);
    },
  );
});
