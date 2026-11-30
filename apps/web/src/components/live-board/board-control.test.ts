import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  ROUND_CLOCK_IDLE,
  type LiveBoardRoundClock,
} from "@repo/domain/live-board";

import { BoardControlBody, type BoardControlDoors } from "./board-control";
import type { LiveBoardControlState } from "./use-live-board";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => undefined }),
}));

const NOW = new Date("2026-11-09T09:12:00.000Z");
const ROUND_START = new Date("2026-11-09T09:00:00.000Z");

const DOORS: BoardControlDoors = {
  offsetMs: 0,
  change: () => undefined,
  setRoundClock: () => undefined,
  setMessage: { isPending: false, mutate: () => undefined },
  disconnectTv: { isPending: false, mutate: () => undefined },
  stop: {
    isPending: false,
    mutateAsync: (() =>
      Promise.resolve({
        ok: true,
      })) as unknown as BoardControlDoors["stop"]["mutateAsync"],
  },
};

function board(
  roundClock: LiveBoardRoundClock,
  status: LiveBoardControlState["status"] = {
    phase: "live",
    screens: ["on_court", "table", "next_up"],
    round: { roundNumber: 4, lengthSeconds: 30 * 60 },
  },
): LiveBoardControlState {
  return {
    id: "board",
    code: "482913",
    url: "https://temba.app/tv/482913",
    address: "temba.app/tv",
    rotate: false,
    rotateSeconds: 10,
    heldScreen: "on_court",
    rotationStartedAt: NOW,
    colorScheme: "dark",
    showQr: true,
    roundClock,
    message: null,
    messageShown: false,
    tvs: [],
    status,
    serverNow: NOW,
  };
}

function render(state: LiveBoardControlState) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  try {
    return renderToStaticMarkup(
      createElement(BoardControlBody, {
        board: state,
        gameId: "game",
        kind: "social",
        live: DOORS,
        onStopped: () => undefined,
      }),
    );
  } finally {
    vi.useRealTimers();
  }
}

describe("the board control's Round clock", () => {
  const started = new Date(ROUND_START.getTime() + 7 * 60_000);
  const running: LiveBoardRoundClock = {
    roundNumber: 4,
    startedAt: started,
    runningSince: started,
    elapsedMs: 0,
  };

  it("waits for the Organizer to start every Round, with no schedule to follow", () => {
    const html = render(board(ROUND_CLOCK_IDLE));
    expect(html).toContain("Round clock");
    expect(html).toContain("Not started");
    expect(html).toContain("30:00");
    expect(html).toContain("round 4 not started");
    expect(html).toContain("Start round 4");
    expect(html).not.toContain("Pause");
    expect(html).not.toContain("Start again");
    expect(html).not.toContain("Follow the schedule");
    expect(html).not.toContain("On schedule");
  });

  it("offers Start alone when the clock was last started for an earlier Round", () => {
    const html = render(board({ ...running, roundNumber: 3 }));
    expect(html).toContain("Not started");
    expect(html).toContain("30:00");
    expect(html).toContain("Start round 4");
    expect(html).not.toContain("Pause");
    expect(html).not.toContain("Start again");
  });

  it("counts down from the Game length, offering Pause, then Resume once paused", () => {
    const counting = render(board(running));
    expect(counting).toContain("Running");
    expect(counting).toContain("25:00");
    expect(counting).toContain("left in the round");
    expect(counting).toContain("Pause");
    expect(counting).toContain("Start again");
    expect(counting).not.toContain("Resume");

    const paused = render(
      board({ ...running, runningSince: null, elapsedMs: 3 * 60_000 }),
    );
    expect(paused).toContain("Paused");
    expect(paused).toContain("27:00");
    expect(paused).toContain("left, clock paused");
    expect(paused).toContain("Resume");
    expect(paused).toContain("Start again");
    expect(paused).not.toContain(">Pause<");
  });

  it("counts up from Start when the Social has no Game length", () => {
    const live = {
      phase: "live" as const,
      screens: ["on_court" as const, "table" as const, "next_up" as const],
      round: { roundNumber: 4, lengthSeconds: null },
    };
    const waiting = render(board(ROUND_CLOCK_IDLE, live));
    expect(waiting).toContain("Not started");
    expect(waiting).toContain("0:00");
    expect(waiting).toContain("Start round 4");

    const counting = render(board(running, live));
    expect(counting).toContain("Running");
    expect(counting).toContain("5:00");
    expect(counting).toContain("into the round");
    expect(counting).toContain("Pause");

    const paused = render(
      board({ ...running, runningSince: null, elapsedMs: 3 * 60_000 }, live),
    );
    expect(paused).toContain("3:00");
    expect(paused).toContain("played, clock paused");
    expect(paused).toContain("Resume");
  });

  it("has no Round clock while the Social waits for its Rounds or is over", () => {
    for (const phase of ["waiting", "final"] as const) {
      const html = render(
        board(ROUND_CLOCK_IDLE, { phase, screens: [], round: null }),
      );
      expect(html).not.toContain("Round clock");
    }
  });
});
