import type { ChallengePreset } from "./challengeLinks";

export type NumberBase = "decimal" | "binary" | "hexadecimal";

const notation = {
  decimal: { digits: /^[0-9]+$/, radix: 10 },
  binary: { digits: /^[01]+$/, radix: 2 },
  hexadecimal: { digits: /^(?:0x)?[0-9a-f]+$/i, radix: 16 },
} as const;

export function parseConversionAnswer(answer: string, base: NumberBase): number | null {
  const text = answer.trim();
  const { digits, radix } = notation[base];
  if (!digits.test(text)) return null;
  const value = Number.parseInt(text, radix);
  return Number.isSafeInteger(value) ? value : null;
}

type Conversion = {
  kind: "conversion";
  skill: `${NumberBase}-to-${NumberBase}`;
  from: NumberBase;
  to: NumberBase;
  source: string;
  value: number;
  hint: string;
  explanation: string;
};

type RGB = readonly [red: number, green: number, blue: number];
type ColourMatch = {
  kind: "colour";
  skill: "rgb-colours";
  source: `#${string}`;
  choices: readonly RGB[];
  hint: string;
  explanation: string;
};

export type HexChallenge = Conversion | ColourMatch;

function conversion(from: NumberBase, to: NumberBase, source: string, hint: string, explanation: string): Conversion {
  return { kind: "conversion", skill: `${from}-to-${to}`, from, to, source, value: Number.parseInt(source, notation[from].radix), hint, explanation };
}

function colour(source: ColourMatch["source"], choices: ColourMatch["choices"], explanation: string): ColourMatch {
  return {
    kind: "colour", skill: "rgb-colours", source, choices, explanation,
    hint: "Split the code into three pairs. In each pair, multiply the left digit by 16, then add the right digit. The pairs are red, green, then blue.",
  };
}

export const HEX_CHALLENGES = {
  starter: [
    conversion("decimal", "hexadecimal", "26",
      "How many whole sixteens fit in 26? Use a letter if your remainder is 10 or more.",
      "26 = 1 × 16 + 10. The hex digit for 10 is A, so the answer is 1A."),
    conversion("hexadecimal", "decimal", "C",
      "Count up from A, which stands for 10.",
      "A stands for 10, B for 11 and C for 12."),
    conversion("decimal", "binary", "37",
      "Start with 32, the largest power of two that fits. Which smaller powers make up the rest?",
      "37 = 32 + 4 + 1. The bits for those three place values are 1, giving 100101."),
    conversion("binary", "decimal", "1010",
      "From right to left, the place values are 1, 2, 4 and 8. Add only the places with a 1.",
      "The 1s are in the 8 and 2 places. 8 + 2 = 10."),
    conversion("binary", "hexadecimal", "1100",
      "These four bits form one hex digit. Add the place values of the 1s, then use A–F if needed.",
      "1100 is 8 + 4 = 12. In hex, 12 is C."),
    conversion("hexadecimal", "binary", "36",
      "Convert each hex digit to four bits, then join the two groups without a space.",
      "3 becomes 0011 and 6 becomes 0110. Join them to get 00110110."),
    colour("#B42864", [[100, 40, 180], [180, 40, 100], [184, 40, 100]],
      "B4 is 11 × 16 + 4 = 180 red. 28 is 2 × 16 + 8 = 40 green. 64 is 6 × 16 + 4 = 100 blue."),
  ],
  stretch: [
    conversion("decimal", "hexadecimal", "190",
      "Divide by 16. Both the quotient and remainder are two-digit decimal numbers, but each fits in one hex digit.",
      "190 = 11 × 16 + 14. In hex, 11 is B and 14 is E, giving BE."),
    conversion("hexadecimal", "decimal", "38B",
      "The three place values from left to right are 256, 16 and 1. Remember what B represents.",
      "38B is 3 × 256 + 8 × 16 + 11 = 907."),
    conversion("decimal", "binary", "182",
      "Start at the 128 place and work towards 1. Subtract each place value that fits and mark its bit 1.",
      "182 = 128 + 32 + 16 + 4 + 2, so the eight bits are 10110110."),
    conversion("binary", "decimal", "10101101",
      "Label the places with powers of two, starting at 1 on the right. Ignore the places containing 0.",
      "The 1s mark 128 + 32 + 8 + 4 + 1 = 173."),
    conversion("binary", "hexadecimal", "101010111",
      "Group the bits in fours from the right. Pad only the leftmost group with zeros.",
      "The groups are 0001, 0101 and 0111. They become the hex digits 1, 5 and 7: 157."),
    conversion("hexadecimal", "binary", "3FD",
      "Write four bits per digit before joining them. F uses all four place values; D represents 13.",
      "3 is 0011, F is 1111 and D is 1101. Together they make 001111111101."),
    colour("#307AC0", [[48, 122, 192], [192, 122, 48], [48, 127, 192]],
      "30 is 3 × 16 = 48 red. 7A is 7 × 16 + 10 = 122 green. C0 is 12 × 16 = 192 blue."),
  ],
} satisfies Record<ChallengePreset, readonly HexChallenge[]>;

type Result = {
  skill: HexChallenge["skill"];
  outcome: "independent" | "assisted" | "retry";
};

export type HexState = {
  index: number;
  answer: string;
  phase: "answering" | "incorrect" | "correct" | "complete";
  notice: "empty" | "invalid" | null;
  hintOpen: boolean;
  hintUsed: boolean;
  hadWrongCheck: boolean;
  result: Result | null;
};

export const INITIAL_HEX_STATE: HexState = {
  index: 0,
  answer: "",
  phase: "answering",
  notice: null,
  hintOpen: false,
  hintUsed: false,
  hadWrongCheck: false,
  result: null,
};

type HexAction =
  | { type: "edit"; index: number; answer: string }
  | { type: "hint" | "check" | "next"; index: number }
  | { type: "reset" };

export function hexadecimalReducer(questions: readonly HexChallenge[], state: HexState, action: HexAction): HexState {
  if (action.type === "reset") return INITIAL_HEX_STATE;
  if (action.index !== state.index) return state;
  if (action.type === "next") {
    return state.phase === "correct" ? { ...INITIAL_HEX_STATE, index: state.index + 1 } : state;
  }
  if (state.phase === "correct" || state.phase === "complete") return state;
  if (action.type === "hint") return { ...state, hintOpen: !state.hintOpen, hintUsed: true };

  const question = questions[state.index];
  if (action.type === "edit") {
    if (action.answer === state.answer) return state;
    if (question.kind === "colour" && !question.choices.some((choice) => choice.join(",") === action.answer)) return state;
    return { ...state, answer: action.answer, phase: "answering", notice: null };
  }
  if (state.phase === "incorrect" || state.notice) return state;
  if (!state.answer.trim()) return { ...state, notice: "empty" };

  let correct: boolean;
  if (question.kind === "colour") {
    const [r, g, b] = state.answer.split(",").map(Number);
    correct = r * 65536 + g * 256 + b === Number.parseInt(question.source.slice(1), 16);
  } else {
    const value = parseConversionAnswer(state.answer, question.to);
    if (value === null) return { ...state, notice: "invalid" };
    correct = value === question.value;
  }

  return {
    ...state,
    phase: correct ? (state.index === questions.length - 1 ? "complete" : "correct") : "incorrect",
    hadWrongCheck: state.hadWrongCheck || !correct,
    result: {
      skill: question.skill,
      outcome: !correct ? "retry" : state.hintUsed || state.hadWrongCheck ? "assisted" : "independent",
    },
  };
}
