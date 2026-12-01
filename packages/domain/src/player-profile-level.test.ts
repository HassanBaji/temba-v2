import { describe, expect, it } from "vitest";
import { isolate } from "@repo/i18n/bidi";

import { displayBandSpan, playerLevelCardView } from "./player-profile-level";
import { createPlayerProfileFixtures } from "./player-profile-fixtures";

const fixtures = createPlayerProfileFixtures();

describe("displayBandSpan", () => {
  it("spans every stored band behind one display label", () => {
    expect(displayBandSpan("B3")).toEqual({ lower: 4.2, upper: 4.9 });
    expect(displayBandSpan("B2")).toEqual({ lower: 4.9, upper: 5.6 });
    expect(displayBandSpan("B1")).toEqual({ lower: 5.6, upper: 6.3 });
    expect(displayBandSpan("D3")).toEqual({ lower: 0, upper: 1.4 });
    expect(displayBandSpan("A")).toEqual({ lower: 6.3, upper: 7 });
  });
});

describe("playerLevelCardView", () => {
  it("shows a hatched No Level yet without a Rating", () => {
    expect(playerLevelCardView(fixtures.newPlayer.rating, "en")).toEqual({
      kind: "none",
      label: "No Level yet",
    });
  });

  it("uses the confirmation caption and fraction while Provisional", () => {
    expect(
      playerLevelCardView(fixtures.provisional.rating, "en"),
    ).toMatchObject({
      kind: "rated",
      displayBand: "C",
      level: "3.42",
      provisional: true,
      lines: ["3 of 5 matches to confirm"],
      fillPercent: 60,
    });
  });

  it("reads a self-declared Rating with no rated Matches as Provisional", () => {
    expect(
      playerLevelCardView(fixtures.selfDeclared.rating, "en"),
    ).toMatchObject({
      provisional: true,
      lines: ["0 of 5 matches to confirm"],
      fillPercent: 0,
    });
  });

  it("measures distance and progress on the display band when Confirmed", () => {
    expect(playerLevelCardView(fixtures.confirmed.rating, "en")).toMatchObject({
      displayBand: "B-",
      level: "4.79",
      provisional: false,
      lines: ["Confirmed, 64 rated matches", "0.2 to B · 84% through B-"],
      fillPercent: 84,
    });
  });

  it("measures the next rung from the Level where the band changes", () => {
    const view = playerLevelCardView(
      {
        levelBand: "B2",
        levelValue: 5.5,
        provisional: false,
        ratedMatchCount: 1,
        ratedMatchesRemaining: 0,
      },
      "en",
    );
    expect(view).toMatchObject({
      lines: ["Confirmed, 1 rated match", "0.2 to B+ · 86% through B"],
    });
  });

  it("never reads 0.0 while hysteresis holds the band", () => {
    const view = playerLevelCardView(
      {
        levelBand: "B2",
        levelValue: 5.68,
        provisional: false,
        ratedMatchCount: 10,
        ratedMatchesRemaining: 0,
      },
      "en",
    );
    expect(view).toMatchObject({
      level: "5.68",
      lines: ["Confirmed, 10 rated matches", "0.1 to B+ · 100% through B"],
      fillPercent: 100,
    });
  });

  it("clamps progress to zero when hysteresis keeps a band below its span", () => {
    expect(playerLevelCardView(fixtures.hysteresis.rating, "en")).toMatchObject(
      {
        displayBand: "B-",
        level: "4.15",
        lines: ["Confirmed, 40 rated matches", "0.9 to B · 0% through B-"],
        fillPercent: 0,
      },
    );
  });

  it("names the next distinct rung from a plus band", () => {
    expect(
      playerLevelCardView(
        {
          levelBand: "C1",
          levelValue: 3.85,
          provisional: false,
          ratedMatchCount: 8,
          ratedMatchesRemaining: 0,
        },
        "en",
      ),
    ).toMatchObject({
      displayBand: "C+",
      lines: ["Confirmed, 8 rated matches", "0.5 to B- · 50% through C+"],
    });
  });

  it("reads the card in Arabic", () => {
    expect(playerLevelCardView(null, "ar")).toEqual({
      kind: "none",
      label: "لا مستوى بعد",
    });
    expect(playerLevelCardView(fixtures.topBand.rating, "ar")).toMatchObject({
      lines: ["مؤكد، 120 مباراة مصنّفة", "أعلى فئة مستوى"],
      accessibilityLabel:
        "المستوى A 6.81. مؤكد، 120 مباراة مصنّفة. أعلى فئة مستوى",
    });
  });

  it("reads a padel Level below 1.0 as 1.00", () => {
    expect(
      playerLevelCardView(
        {
          levelBand: "D3",
          levelValue: 0.35,
          provisional: true,
          ratedMatchCount: 0,
          ratedMatchesRemaining: 5,
        },
        "en",
      ),
    ).toMatchObject({ displayBand: "D", level: "1.00" });
  });

  it("reads the OVR face with no band or way to the next one", () => {
    expect(
      playerLevelCardView(fixtures.topBand.rating, "en", "ovr"),
    ).toMatchObject({
      displayBand: null,
      lines: ["Confirmed, 120 rated matches"],
    });
    expect(
      playerLevelCardView(
        {
          levelBand: "C1",
          levelValue: 3.85,
          provisional: false,
          ratedMatchCount: 8,
          ratedMatchesRemaining: 0,
        },
        "en",
        "ovr",
      ),
    ).toEqual({
      kind: "rated",
      displayBand: null,
      level: "72",
      provisional: false,
      lines: ["Confirmed, 8 rated matches"],
      fillPercent: 55,
      accessibilityLabel: "OVR 72. Confirmed, 8 rated matches",
    });
  });

  it("fills the top band and says so", () => {
    expect(playerLevelCardView(fixtures.topBand.rating, "en")).toMatchObject({
      displayBand: "A",
      level: "6.81",
      lines: ["Confirmed, 120 rated matches", "Top Level band"],
      fillPercent: 100,
    });
  });
});

describe("playerLevelCardView at the Level ceiling", () => {
  const bMinus = {
    levelBand: "B3" as const,
    levelValue: 4.5,
    provisional: false,
    ratedMatchCount: 12,
    ratedMatchesRemaining: 0,
    ceilingBand: "B3" as const,
    atCeiling: false,
  };

  it("names the ceiling instead of the distance to B", () => {
    expect(playerLevelCardView(bMinus, "en")).toMatchObject({
      lines: [
        "Confirmed, 12 rated matches",
        "50% of the way to the top of B-. B comes with official tournaments.",
      ],
      fillPercent: 50,
    });
  });

  it("is full at the ceiling", () => {
    expect(
      playerLevelCardView(
        { ...bMinus, levelValue: 4.8, atCeiling: true },
        "en",
      ),
    ).toMatchObject({
      lines: [
        "Confirmed, 12 rated matches",
        "Top of B-. B comes with official tournaments.",
      ],
      fillPercent: 100,
    });
  });

  it("claims no top for a B kept above the default ceiling", () => {
    expect(
      playerLevelCardView(
        { ...bMinus, levelBand: "B2", levelValue: 5.2, atCeiling: true },
        "en",
      ),
    ).toMatchObject({
      lines: [
        "Confirmed, 12 rated matches",
        "B+ comes with official tournaments.",
      ],
      fillPercent: 100,
    });
  });

  it("leaves a C+ card unchanged", () => {
    const cPlus = { ...bMinus, levelBand: "C1" as const, levelValue: 3.8 };
    const {
      ceilingBand: _ceilingBand,
      atCeiling: _atCeiling,
      ...plain
    } = cPlus;
    expect(playerLevelCardView(cPlus, "en")).toEqual(
      playerLevelCardView(plain, "en"),
    );
  });

  it("reads the ceiling in Arabic", () => {
    const view = playerLevelCardView(
      { ...bMinus, levelValue: 4.8, atCeiling: true },
      "ar",
    );
    expect(view.kind === "rated" && view.lines[1]).toBe(
      `أعلى ${isolate("B-")}. الفئة ${isolate("B")} تأتي مع البطولات الرسمية.`,
    );
  });
});
