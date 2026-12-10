import { describe, expect, it } from "vitest";

import { newRequestHref } from "~/lib/maidan-paths";

import {
  REQUEST_DAY_PREVIEW,
  requestFormParams,
  visibleDayOptions,
} from "./request-form-model";

describe("requestFormParams", () => {
  it("reads the Team that asks and the Team a Rematch names", () => {
    expect(requestFormParams({ team: "team-1", rematch: "team-2" })).toEqual({
      teamId: "team-1",
      rematchTeamId: "team-2",
    });
  });

  it("reads nothing from a bare link", () => {
    expect(requestFormParams({})).toEqual({
      teamId: null,
      rematchTeamId: null,
    });
  });

  it("takes the first of a repeated param", () => {
    expect(
      requestFormParams({ team: ["team-1", "team-9"], rematch: [] }),
    ).toEqual({ teamId: "team-1", rematchTeamId: null });
  });

  it("trims a value and treats a blank one as missing", () => {
    expect(requestFormParams({ team: " team-1 ", rematch: "  " })).toEqual({
      teamId: "team-1",
      rematchTeamId: null,
    });
    expect(requestFormParams({ team: "", rematch: [""] })).toEqual({
      teamId: null,
      rematchTeamId: null,
    });
  });

  it("reads back what newRequestHref writes", () => {
    const read = (href: string) =>
      requestFormParams(
        Object.fromEntries(new URL(href, "https://temba.test").searchParams),
      );
    expect(
      read(newRequestHref({ teamId: "team-1", rematchTeamId: "team-2" })),
    ).toEqual({ teamId: "team-1", rematchTeamId: "team-2" });
    expect(read(newRequestHref({ teamId: "team-1" }))).toEqual({
      teamId: "team-1",
      rematchTeamId: null,
    });
    expect(read(newRequestHref())).toEqual({
      teamId: null,
      rematchTeamId: null,
    });
  });
});

describe("visibleDayOptions", () => {
  function days(count: number, picked?: number) {
    return Array.from({ length: count }, (_, index) => ({
      value: index,
      selected: index === picked,
    }));
  }

  it("shows every day when they fit the first rows", () => {
    const all = days(REQUEST_DAY_PREVIEW);
    expect(visibleDayOptions(all, false)).toEqual({ shown: all, more: false });
  });

  it("holds the days past the first rows back", () => {
    const all = days(31, 3);
    const { shown, more } = visibleDayOptions(all, false);
    expect(more).toBe(true);
    expect(shown).toEqual(all.slice(0, REQUEST_DAY_PREVIEW));
  });

  it("shows every day once asked", () => {
    const all = days(31);
    expect(visibleDayOptions(all, true)).toEqual({ shown: all, more: false });
  });

  it("shows every day when the picked one sits past the first rows", () => {
    const all = days(31, REQUEST_DAY_PREVIEW);
    expect(visibleDayOptions(all, false)).toEqual({ shown: all, more: false });
    const last = days(31, REQUEST_DAY_PREVIEW - 1);
    expect(visibleDayOptions(last, false).more).toBe(true);
  });
});
