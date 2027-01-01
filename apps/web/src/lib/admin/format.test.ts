import { describe, expect, it } from "vitest";

import {
  formatAgo,
  formatDateTime,
  formatDelta,
  formatPercent,
} from "./format";

describe("admin formats", () => {
  it("reads times on the Bahrain clock", () => {
    expect(formatDateTime(new Date("2026-12-31T21:30:00Z"))).toBe(
      "Fri 1 Jan 2027, 00:30",
    );
  });

  it("says how long ago, by the Bahrain day", () => {
    const now = new Date("2027-01-10T12:00:00Z");
    const ago = (iso: string) => formatAgo(new Date(iso), now);
    expect(ago("2027-01-10T11:48:00Z")).toBe("12 min ago");
    expect(ago("2027-01-10T07:00:00Z")).toBe("5 h ago");
    expect(ago("2027-01-09T08:00:00Z")).toBe("yesterday");
    expect(ago("2027-01-08T20:30:00Z")).toBe("2 days ago");
    expect(ago("2026-10-01T09:00:00Z")).toBe("1 Oct 2026");
    expect(formatAgo(null, now)).toBe("–");
  });

  it("signs a change and leaves a share of nothing blank", () => {
    expect([3, -2, 0].map(formatDelta)).toEqual(["+3", "−2", "0"]);
    expect(formatPercent(1, 3)).toBe("33%");
    expect(formatPercent(0, 0)).toBe("–");
  });
});
