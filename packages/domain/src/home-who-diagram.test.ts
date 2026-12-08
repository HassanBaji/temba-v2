import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { pitchHalf, pitchHalfLayout } from "./home-who-diagram";

function columnSizes(count: number): number[] {
  const sizes = new Map<number, number>();
  for (const point of pitchHalfLayout(count).points) {
    sizes.set(point.x, (sizes.get(point.x) ?? 0) + 1);
  }
  return [...sizes.entries()]
    .sort(([left], [right]) => left - right)
    .map(([, size]) => size);
}

describe("pitchHalfLayout", () => {
  it("draws nothing for an empty half", () => {
    assert.deepEqual(pitchHalfLayout(0), { columns: 0, rows: 0, points: [] });
  });

  it("puts up to three seats in a column, the fuller columns nearer the goal line", () => {
    assert.deepEqual(columnSizes(1), [1]);
    assert.deepEqual(columnSizes(3), [3]);
    assert.deepEqual(columnSizes(5), [3, 2]);
    assert.deepEqual(columnSizes(7), [3, 2, 2]);
    assert.deepEqual(columnSizes(11), [3, 3, 3, 2]);
  });

  it("never goes past four columns: the columns get deeper instead", () => {
    const layout = pitchHalfLayout(14);
    assert.equal(layout.columns, 4);
    assert.equal(layout.rows, 4);
    assert.deepEqual(columnSizes(14), [4, 4, 3, 3]);
  });

  it("centres each column across the half and spreads its seats down it", () => {
    assert.deepEqual(pitchHalfLayout(5), {
      columns: 2,
      rows: 3,
      points: [
        { x: 0.25, y: 1 / 6 },
        { x: 0.25, y: 0.5 },
        { x: 0.25, y: 5 / 6 },
        { x: 0.75, y: 0.25 },
        { x: 0.75, y: 0.75 },
      ],
    });
  });

  it("keeps every seat inside the half", () => {
    for (let count = 1; count <= 22; count += 1) {
      const layout = pitchHalfLayout(count);
      assert.equal(layout.points.length, count);
      for (const point of layout.points) {
        assert.ok(point.x > 0 && point.x < 1);
        assert.ok(point.y > 0 && point.y < 1);
      }
    }
  });
});

describe("pitchHalf", () => {
  it("seats the members first, then one open seat per place left on the side", () => {
    const half = pitchHalf(["a", "b", "c", "d", "e", "f"], 7);
    assert.equal(half.filled, 6);
    assert.equal(half.size, 7);
    assert.equal(half.rows, 3);
    assert.deepEqual(
      half.seats.map((seat) =>
        seat.kind === "member" ? seat.member : seat.key,
      ),
      ["a", "b", "c", "d", "e", "f", "open-0"],
    );
    assert.deepEqual(
      { x: half.seats[6]?.x, y: half.seats[6]?.y },
      { x: 5 / 6, y: 0.75 },
    );
  });

  it("draws no open seat when the Game does not say how many play a side", () => {
    const half = pitchHalf(["a", "b"], null);
    assert.equal(half.size, null);
    assert.deepEqual(
      half.seats.map((seat) => seat.kind),
      ["member", "member"],
    );
  });

  it("draws every member of a side that is over its size", () => {
    const half = pitchHalf(["a", "b", "c"], 2);
    assert.equal(half.filled, 3);
    assert.equal(half.size, 2);
    assert.equal(half.seats.length, 3);
  });
});
