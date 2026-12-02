import { bitValues, bitsToDecimal } from "./binary";

export type BinaryArcadePreset = "starter" | "stretch";
export type ArcadeDifficulty = BinaryArcadePreset | "standard";
export type ArcadeDirection = "build" | "decode";

export const ARCADE_CAPACITY = 5;

const settings = {
  starter: { interval: 18_000, min: 1, max: 31 },
  standard: { interval: 12_000, min: 1, max: 63 },
  stretch: { interval: 8_000, min: 128, max: 255 },
} satisfies Record<ArcadeDifficulty, { interval: number; min: number; max: number }>;

export interface ArcadeRow {
  id: number;
  direction: ArcadeDirection;
  decimal: number;
  retried?: true;
}

interface ArcadeRun {
  difficulty: ArcadeDifficulty;
  rows: readonly ArcadeRow[];
  nextRowId: number;
  seed: number;
  cleared: number;
  score: number;
}

export type ArcadeState = ArcadeRun & (
  | { phase: "running"; nextArrivalAt: number }
  | { phase: "paused"; remainingMs: number }
  | { phase: "ended" }
);

export function arcadeLevel(cleared: number) {
  return 1 + Math.floor(cleared / 4);
}

export function arcadeInterval(difficulty: ArcadeDifficulty, cleared: number) {
  return Math.max(3_000, Math.round(settings[difficulty].interval * 0.85 ** (arcadeLevel(cleared) - 1)));
}

function addRow(run: ArcadeRun): ArcadeRun {
  const seed = (Math.imul(run.seed, 1_664_525) + 1_013_904_223) >>> 0;
  const { min, max } = settings[run.difficulty];
  const ceiling = Math.min(255, max + (arcadeLevel(run.cleared) - 1) * 32);
  const row: ArcadeRow = {
    id: run.nextRowId,
    direction: run.nextRowId % 2 ? "build" : "decode",
    decimal: min + Math.floor((seed / 2 ** 32) * (ceiling - min + 1)),
  };
  return { ...run, seed, rows: [...run.rows, row], nextRowId: row.id + 1 };
}

export function startArcade(now: number, seed: number, difficulty: ArcadeDifficulty = "standard"): ArcadeState {
  const run = addRow({ difficulty, rows: [], nextRowId: 1, seed, cleared: 0, score: 0 });
  return { ...run, phase: "running", nextArrivalAt: now + arcadeInterval(difficulty, 0) };
}

export function advanceArcade(state: ArcadeState, now: number): ArcadeState {
  if (state.phase !== "running" || now < state.nextArrivalAt) return state;
  let { nextArrivalAt, ...run } = state;
  while (now >= nextArrivalAt) {
    if (run.rows.length === ARCADE_CAPACITY) return { ...run, phase: "ended" };
    run = { ...addRow(run), phase: "running" };
    nextArrivalAt += arcadeInterval(run.difficulty, run.cleared);
  }
  return { ...run, nextArrivalAt };
}

export function pauseArcade(state: ArcadeState, now: number): ArcadeState {
  const current = advanceArcade(state, now);
  if (current.phase !== "running") return current;
  const { nextArrivalAt, ...run } = current;
  return { ...run, phase: "paused", remainingMs: nextArrivalAt - now };
}

export function resumeArcade(state: ArcadeState, now: number): ArcadeState {
  if (state.phase !== "paused") return state;
  const { remainingMs, ...run } = state;
  return { ...run, phase: "running", nextArrivalAt: now + remainingMs };
}

export function checkArcadeRow(
  state: ArcadeState,
  now: number,
  rowId: number,
  answer: readonly number[] | string,
): { state: ArcadeState; outcome?: "invalid" | "retry" | "independent" | "assisted" } {
  const current = advanceArcade(state, now);
  if (current.phase !== "running") return { state: current };
  const row = current.rows.find(({ id }) => id === rowId);
  if (!row) return { state: current };
  let value: number;
  if (row.direction === "decode") {
    if (typeof answer !== "string" || !/^\d{1,3}$/.test(answer.trim()) || Number(answer) > 255) {
      return { state: current, outcome: "invalid" };
    }
    value = Number(answer);
  } else {
    if (typeof answer === "string" || answer.length !== bitValues.length ||
      !answer.every((bit) => bit === 0 || bit === 1)) {
      return { state: current, outcome: "invalid" };
    }
    value = bitsToDecimal(answer);
  }
  if (value !== row.decimal) {
    return {
      state: row.retried ? current : {
        ...current,
        rows: current.rows.map((item) => item.id === rowId ? { ...item, retried: true } : item),
      },
      outcome: "retry",
    };
  }
  return {
    outcome: row.retried ? "assisted" : "independent",
    state: {
      ...current,
      rows: current.rows.filter(({ id }) => id !== rowId),
      cleared: current.cleared + 1,
      score: current.score + arcadeLevel(current.cleared) * 10,
    },
  };
}
