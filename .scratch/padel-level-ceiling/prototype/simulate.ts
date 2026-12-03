/**
 * Planning prototype for `.scratch/padel-level-ceiling/spec.md`. Not
 * production code. Runs the spec's worked examples through the real
 * `rateDoublesMatch`, then lays the proposed Lower-band rule and Level ceiling
 * over each player's step (a win counts 0.25 and a loss 1.5 against a pair a
 * band below, no partner guard), simulates where a player who mostly plays
 * the band below settles, and replays one short history under the new rules.
 *
 * Run from the Workspace root:
 *   packages/api/node_modules/.bin/tsx .scratch/padel-level-ceiling/prototype/simulate.ts
 */
import { classicExpectedScore } from "../../../packages/domain/src/glicko2";
import {
  bandFromLevel,
  bandWithHysteresis,
  LEVEL_BANDS,
  levelFromMu,
  muFromLevel,
  type LevelBand,
  type RatingGlickoState,
} from "../../../packages/domain/src/level";
import {
  ASSIGNABLE_DISPLAY_LEVEL_BANDS,
  displayLabelFromStoredBand,
} from "../../../packages/domain/src/level-bands";
import { LEVEL_BAND_MAX_TENTHS } from "../../../packages/domain/src/level-range";
import {
  rateDoublesMatch,
  type DoublesOutcome,
} from "../../../packages/domain/src/rate-doubles-match";

const NOW = new Date("2026-11-30T12:00:00Z");
const GLICKO2_SCALE = 173.7178;

const LOWER_BAND_FROM_BAND: LevelBand = "C1";
const LOWER_BAND_WIN_FACTOR = 0.25;
const LOWER_BAND_LOSS_FACTOR = 1.5;
const DEFAULT_CEILING_BAND: LevelBand = "B3";

/** The highest Level every reader still reads as the band: 4.80 for B-. */
function ceilingMu(band: LevelBand) {
  return muFromLevel(LEVEL_BAND_MAX_TENTHS[band] / 10);
}

type Rules = { on: boolean };
const OFF: Rules = { on: false };
const RULES: Rules = { on: true };

type Player = {
  level: number;
  phi: number;
  band?: LevelBand;
  /** The band an Operator placed this player in, when above B-. */
  ceilingBand?: LevelBand;
};

function state(player: Player): RatingGlickoState {
  return {
    mu: muFromLevel(player.level),
    phi: player.phi,
    sigma: 0.06,
    levelBand: player.band ?? bandFromLevel(player.level),
  };
}

function bandAtLeast(band: LevelBand, from: LevelBand) {
  return LEVEL_BANDS.indexOf(band) >= LEVEL_BANDS.indexOf(from);
}

function letterIndex(band: LevelBand) {
  return ASSIGNABLE_DISPLAY_LEVEL_BANDS.indexOf(
    displayLabelFromStoredBand(band),
  );
}

/**
 * Whether the opposing pair's average reads a whole band letter below the
 * player. The player's letter is the one they show, or the one their Level
 * falls in while hysteresis still shows the band above.
 */
function facesLowerBand(own: RatingGlickoState, opposingMeanMu: number) {
  const ownLetter = Math.min(
    letterIndex(own.levelBand),
    letterIndex(bandFromLevel(levelFromMu(own.mu))),
  );
  return letterIndex(bandFromLevel(levelFromMu(opposingMeanMu))) < ownLetter;
}

type Proposed = {
  expected: number;
  currentMove: number;
  proposedMove: number;
  rulePart: number;
  ceilingPart: number;
  muAfter: number;
  phiAfter: number;
  band: LevelBand;
};

function rate(
  slot1: [Player, Player],
  slot2: [Player, Player],
  outcome: DoublesOutcome,
  weight = 1,
  rules: Rules = RULES,
): Proposed {
  const s1 = slot1.map(state) as [RatingGlickoState, RatingGlickoState];
  const s2 = slot2.map(state) as [RatingGlickoState, RatingGlickoState];
  const rated = rateDoublesMatch({
    slot1: [
      { state: s1[0], lastRatedAt: null },
      { state: s1[1], lastRatedAt: null },
    ],
    slot2: [
      { state: s2[0], lastRatedAt: null },
      { state: s2[1], lastRatedAt: null },
    ],
    outcome,
    weight,
    now: NOW,
  });
  const own = s1[0];
  const partner = s1[1];
  const opposingMeanMu = (s2[0].mu + s2[1].mu) / 2;
  const opponent = {
    mu: opposingMeanMu - (partner.mu - own.mu) / 2,
    phi: (s2[0].phi + s2[1].phi) / 2,
  };
  const expected = classicExpectedScore(own.mu, opponent);
  const result = rated.slot1[0];
  const step = result.after.mu - own.mu;
  const covered =
    rules.on &&
    bandAtLeast(own.levelBand, LOWER_BAND_FROM_BAND) &&
    facesLowerBand(own, opposingMeanMu);
  let factor = 1;
  if (covered && result.score === 1) {
    factor = LOWER_BAND_WIN_FACTOR;
  } else if (covered && result.score === 0) {
    factor = LOWER_BAND_LOSS_FACTOR;
  }
  const rulePart = (factor - 1) * step;
  const earned = own.mu + step + rulePart;
  const ceiling = ceilingMu(slot1[0].ceilingBand ?? DEFAULT_CEILING_BAND);
  const held = rules.on ? Math.min(earned, Math.max(own.mu, ceiling)) : earned;
  return {
    expected,
    currentMove: step / 500,
    proposedMove: (held - own.mu) / 500,
    rulePart: rulePart / 500,
    ceilingPart: (held - earned) / 500,
    muAfter: held,
    phiAfter: result.after.phi,
    band: bandWithHysteresis(levelFromMu(held), own.levelBand),
  };
}

function signed(value: number) {
  const rounded = Math.round(value * 1000) / 1000 + 0;
  return `${rounded >= 0 ? "+" : ""}${rounded.toFixed(3)}`;
}

function row(label: string, result: Proposed) {
  console.log(
    [
      label.padEnd(58),
      `E ${result.expected.toFixed(2)}`,
      `now ${signed(result.currentMove)}`,
      `new ${signed(result.proposedMove)}`,
      `rule ${signed(result.rulePart)}`,
      `held ${signed(result.ceilingPart)}`,
    ].join("  "),
  );
}

const PHI = 100;
const p = (level: number, phi = PHI): Player => ({ level, phi });
const pair = (level: number, phi = PHI): [Player, Player] => [
  p(level, phi),
  p(level, phi),
];
const placed = (level: number, ceilingBand: LevelBand): [Player, Player] => [
  { level, phi: PHI, ceilingBand },
  { level, phi: PHI, ceilingBand },
];

console.log("Worked examples, weight 1, every player confirmed at phi 100");
console.log("(moves in Level; E is the pair's expected score)\n");
row("C (3.15) pair beats C- (2.45) pair [below C+: untouched]", rate(pair(3.15), pair(2.45), "slot1"));
row("C+ (3.85) pair beats C (3.15) pair", rate(pair(3.85), pair(3.15), "slot1"));
row("C+ (3.85) pair loses to C (3.15) pair", rate(pair(3.85), pair(3.15), "slot2"));
row("C+ (3.85) pair beats C+ (3.85) pair", rate(pair(3.85), pair(3.85), "slot1"));
row("C+ (3.85) pair loses to C+ (3.85) pair", rate(pair(3.85), pair(3.85), "slot2"));
row("C+ (4.15) pair beats C+ (3.55) pair, gap 0.60, same band", rate(pair(4.15), pair(3.55), "slot1"));
row("C+ (3.55) pair beats C (3.45) pair, gap 0.10, band below", rate(pair(3.55), pair(3.45), "slot1"));
row("C+ (3.55) pair loses to C (3.45) pair, gap 0.10", rate(pair(3.55), pair(3.45), "slot2"));
row("B- (4.55) pair beats C+ (3.85) pair", rate(pair(4.55), pair(3.85), "slot1"));
row("B- (4.55) pair loses to C+ (3.85) pair", rate(pair(4.55), pair(3.85), "slot2"));
row("B- (4.25) pair beats C+ (4.15) pair, gap 0.10", rate(pair(4.25), pair(4.15), "slot1"));
row("B- (4.25) pair loses to C+ (4.15) pair, gap 0.10", rate(pair(4.25), pair(4.15), "slot2"));
row("B- (4.55) pair beats B- (4.55) pair", rate(pair(4.55), pair(4.55), "slot1"));
row("B- (4.55) pair loses to B- (4.55) pair", rate(pair(4.55), pair(4.55), "slot2"));
row("B- at 4.76 pair beats B- (4.55) pair", rate(pair(4.76), pair(4.55), "slot1"));
row("B- at the ceiling (4.80) beats B- (4.60) pair", rate(pair(4.8), pair(4.6), "slot1"));
row("B- at the ceiling (4.80) loses to B- (4.60) pair", rate(pair(4.8), pair(4.6), "slot2"));
row("B- at the ceiling (4.80) loses to C+ (3.85) pair", rate(pair(4.8), pair(3.85), "slot2"));

console.log("\nA strong player beside a weak partner (no guard, as decided)\n");
row("B- (4.55) + D+ (1.75) beat C+ (3.85) pair", rate([p(4.55), p(1.75)], pair(3.85), "slot1"));
row("B- (4.55) + D+ (1.75) lose to C+ (3.85) pair", rate([p(4.55), p(1.75)], pair(3.85), "slot2"));
row("B- (4.55) + C (3.15) beat C+ (3.85) pair, an even Match", rate([p(4.55), p(3.15)], pair(3.85), "slot1"));
row("B- (4.55) + C (3.15) lose to C+ (3.85) pair", rate([p(4.55), p(3.15)], pair(3.85), "slot2"));

console.log("\nA player an Operator placed at B (5.25), ceiling the top of B (5.50)\n");
row("beats a B- (4.70) pair", rate(placed(5.25, "B2"), pair(4.7), "slot1"));
row("loses to a B- (4.70) pair", rate(placed(5.25, "B2"), pair(4.7), "slot2"));
row("beats another placed B (5.25) pair", rate(placed(5.25, "B2"), pair(5.25), "slot1"));
row("at 5.48, beats another placed B (5.25) pair", rate(placed(5.48, "B2"), pair(5.25), "slot1"));
row("fallen to 4.60 (shows B-), beats a B- (4.60) pair", rate([{ level: 4.6, phi: PHI, band: "B3", ceilingBand: "B2" }, { level: 4.6, phi: PHI, band: "B3", ceilingBand: "B2" }], pair(4.6), "slot1"));
row("back at 4.85 (shows B-), beats a B- (4.60) pair", rate([{ level: 4.85, phi: PHI, band: "B3", ceilingBand: "B2" }, { level: 4.85, phi: PHI, band: "B3", ceilingBand: "B2" }], pair(4.6), "slot1"));

console.log("\nSame, weight 0.5 (a Verified Group with no Venue, or a Challenge Game)\n");
row("C+ (3.85) pair beats C (3.15) pair", rate(pair(3.85), pair(3.15), "slot1", 0.5));
row("C+ (3.85) pair loses to C (3.15) pair", rate(pair(3.85), pair(3.15), "slot2", 0.5));

console.log("\nA Provisional C+ (phi 250) against confirmed C pairs\n");
row("C+ (3.85, phi 250) pair beats C (3.15) pair", rate(pair(3.85, 250), pair(3.15), "slot1"));
row("C+ (3.85, phi 250) pair loses to C (3.15) pair", rate(pair(3.85, 250), pair(3.15), "slot2"));

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A pair of equal players whose true Level is `trueLevel`, rated from
 * `startLevel` (their true Level when left out), playing `matches` Matches
 * against confirmed pairs drawn from `opposition`. The true result is drawn
 * from the true gap.
 */
function settle(args: {
  trueLevel: number;
  startLevel?: number;
  ceilingBand?: LevelBand;
  opposition: (random: () => number) => number;
  matches: number;
  runs: number;
  rules: Rules;
  winFactor?: number;
}) {
  const totals = { level: 0, bandCounts: new Map<string, number>() };
  const random = mulberry32(20261130);
  for (let run = 0; run < args.runs; run++) {
    let level = args.startLevel ?? args.trueLevel;
    let phi = PHI;
    let band = bandFromLevel(level);
    for (let match = 0; match < args.matches; match++) {
      const other = args.opposition(random);
      const winChance =
        1 /
        (1 +
          Math.exp(
            -(muFromLevel(args.trueLevel) - muFromLevel(other)) / GLICKO2_SCALE,
          ));
      const outcome: DoublesOutcome = random() < winChance ? "slot1" : "slot2";
      const result = rate(
        [
          { level, phi, band, ceilingBand: args.ceilingBand },
          { level, phi, band, ceilingBand: args.ceilingBand },
        ],
        pair(other),
        outcome,
        1,
        args.rules,
      );
      level = levelFromMu(result.muAfter);
      phi = Math.max(result.phiAfter, 60);
      band = result.band;
    }
    totals.level += level;
    const label = displayLabelFromStoredBand(band);
    totals.bandCounts.set(label, (totals.bandCounts.get(label) ?? 0) + 1);
  }
  const bands = [...totals.bandCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => `${label} ${Math.round((count / args.runs) * 100)}%`)
    .join(", ");
  return `${(totals.level / args.runs).toFixed(2)} (${bands})`;
}

const scenarios: {
  label: string;
  trueLevel: number;
  startLevel?: number;
  ceilingBand?: LevelBand;
  opposition: (random: () => number) => number;
}[] = [
  { label: "true 3.60 (C+), only plays 3.40 (C) pairs", trueLevel: 3.6, opposition: () => 3.4 },
  { label: "true 3.85 (C+), only plays 3.15 (C) pairs", trueLevel: 3.85, opposition: () => 3.15 },
  { label: "true 3.85 (C+), half 3.15 pairs, half 3.85 pairs", trueLevel: 3.85, opposition: (r) => (r() < 0.5 ? 3.15 : 3.85) },
  { label: "true 3.85 (C+), only plays 3.85 pairs", trueLevel: 3.85, opposition: () => 3.85 },
  { label: "true 4.55 (B-), only plays 3.85 (C+) pairs", trueLevel: 4.55, opposition: () => 3.85 },
  { label: "true 4.55 (B-), half 3.85 pairs, half 4.55 pairs", trueLevel: 4.55, opposition: (r) => (r() < 0.5 ? 3.85 : 4.55) },
  { label: "true 4.55 (B-), only plays 4.55 pairs", trueLevel: 4.55, opposition: () => 4.55 },
  { label: "true 5.25, starts at the ceiling, plays 4.70 pairs", trueLevel: 5.25, startLevel: 4.8, opposition: () => 4.7 },
  { label: "true 5.25, placed at B, plays 4.70 (B-) pairs", trueLevel: 5.25, ceilingBand: "B2", opposition: () => 4.7 },
  { label: "true 5.25, placed at B, plays 5.25 (B) pairs", trueLevel: 5.25, ceilingBand: "B2", opposition: () => 5.25 },
];
for (const matches of [20, 60]) {
  console.log(`\nWhere a correctly rated player settles after ${matches} Matches (2,000 runs)`);
  for (const scenario of scenarios) {
    const base = { ...scenario, matches, runs: 2000 };
    console.log(`  ${scenario.label.padEnd(52)} now ${settle({ ...base, rules: OFF })}`);
    console.log(`  ${"".padEnd(52)} new ${settle({ ...base, rules: RULES })}`);
  }
}

/**
 * One short history, as stored and as a replay under the new rules would
 * leave it. Equal partners and confirmed opposing pairs, so an illustration
 * of where a player brought back from B lands, not the replay engine.
 */
function history(
  label: string,
  start: { level: number; phi: number },
  matches: readonly { other: number; won: boolean }[],
  placedBand?: LevelBand,
) {
  const walk = (rules: Rules, startLevel: number, ceilingBand?: LevelBand) => {
    let level = startLevel;
    let phi = start.phi;
    let band = bandFromLevel(level);
    const steps: string[] = [level.toFixed(2)];
    for (const match of matches) {
      const result = rate(
        [
          { level, phi, band, ceilingBand },
          { level, phi, band, ceilingBand },
        ],
        pair(match.other),
        match.won ? "slot1" : "slot2",
        1,
        rules,
      );
      level = levelFromMu(result.muAfter);
      phi = result.phiAfter;
      band = result.band;
      steps.push(level.toFixed(2));
    }
    return `${steps.join(" > ")}  (${displayLabelFromStoredBand(band)})`;
  };
  console.log(`\n  ${label}`);
  console.log(`    stored today  ${walk(OFF, start.level)}`);
  console.log(`    replayed      ${walk(RULES, Math.min(start.level, 4.8))}`);
  if (placedBand) {
    console.log(`    if placed     ${walk(RULES, start.level, placedBand)}`);
  }
}

console.log("\nA player above B- today, replayed under the new rules (start read as the ceiling)");
history("Declared B (5.25, phi 250): W 4.55, W 4.55, L 4.55, W 5.25, L 3.85", { level: 5.25, phi: 250 }, [
  { other: 4.55, won: true },
  { other: 4.55, won: true },
  { other: 4.55, won: false },
  { other: 5.25, won: true },
  { other: 3.85, won: false },
]);
history("Declared A (6.65, phi 250), never played", { level: 6.65, phi: 250 }, []);
history("Set to B+ by override (5.95, phi 150): W 4.70, W 4.70, W 4.70", { level: 5.95, phi: 150 }, [
  { other: 4.7, won: true },
  { other: 4.7, won: true },
  { other: 4.7, won: true },
], "B1");
