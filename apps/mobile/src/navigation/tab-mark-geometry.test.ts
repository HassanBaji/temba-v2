import { radii } from "@repo/design-tokens";
import { describe, expect, it } from "vitest";

import { tabMark } from "./tab-mark-geometry";

const NARROWEST_PHONE = 320;
const TABS = 5;

describe("tabMark", () => {
  it("is a 46 block inside a 3 ring, the ring's outer corner on the surface radius", () => {
    expect(tabMark.block).toBe(46);
    expect(tabMark.outer).toBe(52);
    expect(tabMark.outerRadius).toBe(radii.surface);
    expect(tabMark.blockRadius).toBe(radii.surface - tabMark.ring);
  });

  it("lifts about a third of the block over the bar's top edge", () => {
    const blockOverEdge = tabMark.rise - tabMark.ring;
    expect(tabMark.rise).toBe(18);
    expect(blockOverEdge / tabMark.block).toBeGreaterThan(0.3);
    expect(blockOverEdge / tabMark.block).toBeLessThan(0.36);
  });

  it("stays inside its own tab item on the narrowest phone", () => {
    expect(tabMark.outer).toBeLessThanOrEqual(NARROWEST_PHONE / TABS);
  });
});
