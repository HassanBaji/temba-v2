/**
 * Where the Up next card draws each player of a football team: one half of the
 * pitch a team, its players in columns from their own goal line out to the
 * halfway line. Each App maps the fractions onto its own pitch, mirroring the
 * second team's half.
 */

/** A seat's centre in one half of the pitch, as fractions of that half. */
export type PitchPoint = {
  /** From the team's own goal line (0) to the halfway line (1). */
  x: number;
  /** From the top touchline (0) to the bottom one (1). */
  y: number;
};

export type PitchHalfLayout = {
  columns: number;
  /** The most seats one column holds: the pitch grows to fit them. */
  rows: number;
  /** A point per seat, column by column from the goal line, top to bottom. */
  points: PitchPoint[];
};

const MAX_COLUMNS = 4;
const SEATS_PER_COLUMN = 3;

/**
 * Seats spread evenly over a half: three to a column, and deeper columns once
 * four columns are full. Nobody is put in goal: a Game on Home does not say
 * who plays where.
 */
export function pitchHalfLayout(count: number): PitchHalfLayout {
  const seats = Math.max(0, Math.floor(count));
  if (seats === 0) {
    return { columns: 0, rows: 0, points: [] };
  }
  const columns = Math.min(MAX_COLUMNS, Math.ceil(seats / SEATS_PER_COLUMN));
  const base = Math.floor(seats / columns);
  const extra = seats % columns;
  const points: PitchPoint[] = [];
  for (let column = 0; column < columns; column += 1) {
    const size = base + (column < extra ? 1 : 0);
    for (let row = 0; row < size; row += 1) {
      points.push({
        x: (column + 0.5) / columns,
        y: (row + 0.5) / size,
      });
    }
  }
  return { columns, rows: base + (extra > 0 ? 1 : 0), points };
}

export type PitchSeat<T> =
  | (PitchPoint & { kind: "member"; member: T })
  | (PitchPoint & { kind: "open"; key: string });

export type PitchHalf<T> = {
  seats: PitchSeat<T>[];
  rows: number;
  filled: number;
  /** Null when the Game does not say how many play a side. */
  size: number | null;
};

/**
 * One team's half: its members first, then a seat per place still open when
 * the Game says how many play a side.
 */
export function pitchHalf<T>(
  members: readonly T[],
  sideSize: number | null | undefined,
): PitchHalf<T> {
  const size = sideSize != null && sideSize > 0 ? Math.floor(sideSize) : null;
  const open = size == null ? 0 : Math.max(0, size - members.length);
  const layout = pitchHalfLayout(members.length + open);
  return {
    seats: layout.points.map((point, index): PitchSeat<T> => {
      const member = members[index];
      return member !== undefined
        ? { ...point, kind: "member", member }
        : { ...point, kind: "open", key: `open-${index - members.length}` };
    }),
    rows: layout.rows,
    filled: members.length,
    size,
  };
}
