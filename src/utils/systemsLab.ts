import type { LearningOutcome } from "./learningProgress";

export type LabSession = {
  readonly index: number;
  readonly choice: number | null;
  readonly result: LearningOutcome | null;
  readonly usedHint: boolean;
  readonly madeMistake: boolean;
  readonly complete: boolean;
};

type LabAction = { type: "reset" } | ({ index: number } & (
  | { type: "select"; choice: number }
  | { type: "hint" }
  | { type: "check"; correct: boolean }
  | { type: "advance"; total: number }
  | { type: "clear" }
));

export function createLabSession(): LabSession {
  return { index: 0, choice: null, result: null, usedHint: false, madeMistake: false, complete: false };
}

export function solvedLabStage(state: LabSession) {
  return state.result === "independent" || state.result === "assisted";
}

export function stepLab(state: LabSession, action: LabAction): LabSession {
  if (action.type === "reset") return createLabSession();
  if (state.complete || action.index !== state.index) return state;
  if (action.type === "advance") {
    if (!solvedLabStage(state)) return state;
    if (state.index + 1 === action.total) return { ...state, complete: true };
    return { ...createLabSession(), index: state.index + 1 };
  }
  if (solvedLabStage(state)) return state;
  if (action.type === "hint") return state.usedHint ? state : { ...state, usedHint: true };
  if (action.type === "clear") return { ...state, choice: null, result: null };
  if (action.type === "select") return { ...state, choice: action.choice, result: null };
  if (state.choice === null || state.result === "retry") return state;
  return {
    ...state,
    result: action.correct ? (state.usedHint || state.madeMistake ? "assisted" : "independent") : "retry",
    madeMistake: state.madeMistake || !action.correct,
  };
}
