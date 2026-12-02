export const CPU_GAME_ID = "cpu-cycle";
export type CpuPreset = "starter" | "stretch";
export type CpuStage = "fetch" | "decode" | "execute";
type CpuOp = "LOAD" | "ADD" | "STORE" | "SUB" | "JNZ" | "HALT";
export type CpuInstruction =
  | { readonly op: Exclude<CpuOp, "HALT">; readonly address: number }
  | { readonly op: "HALT" };
export type CpuWord = CpuInstruction | number;

export type CpuActionId =
  | "pc-to-mar"
  | "read-instruction"
  | "mdr-to-cir"
  | "fall-through"
  | CpuOp;
type Step = "pc-to-mar" | "read-instruction" | "mdr-to-cir" | "decode" | "execute" | "halted";
type Outcome = "independent" | "assisted" | "retry";

export type CpuCycleState = Readonly<{
  preset: CpuPreset;
  revision: number;
  memory: Readonly<Partial<Record<number, CpuWord>>>;
  pc: number;
  mar: number | null;
  mdr: CpuWord | null;
  cir: CpuInstruction | null;
  acc: number;
  alu: string | null;
  step: Step;
  executed: number;
  hintOpen: boolean;
  hintUsed: boolean;
  triedWrong: boolean;
  lastResult: { revision: number; skill: CpuStage; outcome: Outcome } | null;
  feedback: { kind: "success" | "error"; text: string } | null;
}>;

type CpuCycleAction =
  | { type: "reset"; preset: CpuPreset }
  | { type: "hint"; revision: number }
  | { type: "choose"; revision: number; choice: CpuActionId };

type CpuPrompt = Readonly<{
  stage: CpuStage;
  question: string;
  hint: string;
  choices: readonly CpuActionId[];
  answer: CpuActionId;
}>;

const STARTER: CpuCycleState["memory"] = {
  0: { op: "LOAD", address: 6 },
  1: { op: "ADD", address: 7 },
  2: { op: "STORE", address: 8 },
  3: { op: "HALT" },
  6: 4,
  7: 3,
  8: 0,
};

const STRETCH: CpuCycleState["memory"] = {
  0: { op: "LOAD", address: 6 },
  1: { op: "SUB", address: 7 },
  2: { op: "JNZ", address: 1 },
  3: { op: "STORE", address: 8 },
  4: { op: "HALT" },
  6: 3,
  7: 1,
  8: 99,
};

export function createCpuCycle(preset: CpuPreset = "starter"): CpuCycleState {
  return {
    preset,
    revision: 0,
    memory: preset === "stretch" ? STRETCH : STARTER,
    pc: 0,
    mar: null,
    mdr: null,
    cir: null,
    acc: 0,
    alu: null,
    step: "pc-to-mar",
    executed: 0,
    hintOpen: false,
    hintUsed: false,
    triedWrong: false,
    lastResult: null,
    feedback: null,
  };
}

const FETCH_PROMPTS = {
  "pc-to-mar": {
    stage: "fetch",
    question: "Which transfer tells memory where to look?",
    hint: "The PC holds the next instruction’s address. The MAR is the register that supplies an address to memory.",
    choices: ["mdr-to-cir", "pc-to-mar", "read-instruction"],
    answer: "pc-to-mar",
  },
  "read-instruction": {
    stage: "fetch",
    question: "The MAR has an address. What happens next?",
    hint: "An address tells memory where to look. A read brings back the contents of that address.",
    choices: ["read-instruction", "mdr-to-cir", "pc-to-mar"],
    answer: "read-instruction",
  },
  "mdr-to-cir": {
    stage: "fetch",
    question: "Where should the fetched instruction go?",
    hint: "The MDR can hold either data or an instruction. The control unit decodes the instruction held in the CIR.",
    choices: ["pc-to-mar", "read-instruction", "mdr-to-cir"],
    answer: "mdr-to-cir",
  },
} as const satisfies Record<string, CpuPrompt>;

const DECODE_LABELS: Record<CpuOp, string> = {
  LOAD: "Copy a memory value into ACC",
  ADD: "Add a memory value to ACC",
  STORE: "Copy ACC to memory",
  SUB: "Subtract a memory value from ACC",
  JNZ: "Jump if ACC is not zero",
  HALT: "Stop fetching instructions",
};

const OP_CHOICES = {
  LOAD: ["ADD", "LOAD", "STORE"],
  ADD: ["ADD", "STORE", "LOAD"],
  STORE: ["LOAD", "ADD", "STORE"],
  SUB: ["LOAD", "SUB", "ADD"],
  JNZ: ["STORE", "JNZ", "HALT"],
  HALT: ["HALT", "ADD", "STORE"],
} as const satisfies Record<CpuOp, readonly CpuActionId[]>;

export function getCpuActionLabel(state: CpuCycleState, action: CpuActionId): string {
  switch (action) {
    case "pc-to-mar": return "Copy PC to MAR";
    case "read-instruction": return "Read memory into MDR; advance PC";
    case "mdr-to-cir": return "Copy MDR to CIR";
    case "fall-through": return "Keep the next address in PC";
  }
  if (state.step === "decode") return DECODE_LABELS[action];
  const operand = state.cir && state.cir.op !== "HALT" ? ` memory address ${state.cir.address}` : null;
  switch (action) {
    case "LOAD": return operand ? `Load from${operand}` : "Load into ACC";
    case "ADD": return operand ? `Add from${operand}` : "Add to ACC";
    case "STORE": return operand ? `Store at${operand}` : "Store ACC in memory";
    case "SUB": return operand ? `Subtract using${operand}` : "Subtract from ACC";
    case "JNZ": return `Set PC to address ${state.cir?.op === "JNZ" ? state.cir.address : state.pc}`;
    case "HALT": return "Halt the CPU";
  }
}

export function getCpuPrompt(state: CpuCycleState): CpuPrompt | null {
  switch (state.step) {
    case "pc-to-mar":
    case "read-instruction":
    case "mdr-to-cir":
      return FETCH_PROMPTS[state.step];
    case "decode": {
      const op = state.cir?.op;
      if (!op) return null;
      return {
        stage: "decode",
        question: `What does ${op} mean?`,
        hint: op === "JNZ" ? "J stands for jump. NZ stands for not zero." : "Read the operation name first. A number after it is an address, not a value to calculate with.",
        choices: OP_CHOICES[op],
        answer: op,
      };
    }
    case "execute": {
      const op = state.cir?.op;
      if (!op) return null;
      return {
        stage: "execute",
        question: `What should the CPU do for ${formatCpuWord(state.cir)}?`,
        hint: op === "JNZ" ? "Check the ACC. A jump can overwrite the PC; otherwise the PC already holds the next address." : "Use the meaning you decoded. For a memory operation, use the number as an address, then look up the value held there.",
        choices: op === "JNZ" ? ["fall-through", "HALT", "JNZ"] : [...OP_CHOICES[op]].reverse(),
        answer: op === "JNZ" && state.acc === 0 ? "fall-through" : op,
      };
    }
    default:
      return null;
  }
}

export function formatCpuWord(value: CpuWord | null): string {
  if (value === null) return "—";
  if (typeof value === "number") return String(value);
  return value.op === "HALT" ? value.op : `${value.op} ${value.address}`;
}

export function cpuCycleReducer(state: CpuCycleState, action: CpuCycleAction): CpuCycleState {
  if (action.type === "reset") return { ...createCpuCycle(action.preset), revision: state.revision + 1 };
  if (action.revision !== state.revision) return state;
  const prompt = getCpuPrompt(state);
  if (!prompt) return state;
  if (action.type === "hint") return { ...state, hintOpen: !state.hintOpen, hintUsed: true };
  if (!prompt.choices.includes(action.choice)) return state;
  if (action.choice !== prompt.answer) {
    return { ...state, triedWrong: true, feedback: { kind: "error", text: "Not quite. No registers changed. Try another action or read the hint." } };
  }

  const next = applyCpuAction(state);
  const revision = state.revision + 1;
  return {
    ...state,
    ...next,
    revision,
    hintOpen: false,
    hintUsed: false,
    triedWrong: false,
    lastResult: { revision, skill: prompt.stage, outcome: state.hintUsed ? "assisted" : state.triedWrong ? "retry" : "independent" },
  };
}

function applyCpuAction(state: CpuCycleState): Partial<CpuCycleState> {
  switch (state.step) {
    case "pc-to-mar":
      return {
        mar: state.pc,
        step: "read-instruction",
        feedback: { kind: "success", text: `The PC’s address (${state.pc}) is now in the MAR.` },
      };
    case "read-instruction": {
      // At this point MAR contains the address copied from PC in the preceding step.
      if (state.mar === null) throw new Error("Fetch requires a memory address.");
      const instruction = state.memory[state.mar];
      if (typeof instruction !== "object") throw new Error("Fetch requires an instruction at the MAR address.");
      return {
        mdr: instruction,
        pc: state.pc + 1,
        step: "mdr-to-cir",
        feedback: { kind: "success", text: `Memory sent ${formatCpuWord(instruction)} to the MDR. The PC advanced to ${state.pc + 1}.` },
      };
    }
    case "mdr-to-cir":
      if (state.mdr === null || typeof state.mdr !== "object") throw new Error("The MDR does not hold an instruction.");
      return {
        cir: state.mdr,
        step: "decode",
        feedback: { kind: "success", text: `${formatCpuWord(state.mdr)} is now in the CIR, ready to decode.` },
      };
    case "decode":
      if (!state.cir) throw new Error("Decode requires an instruction in the CIR.");
      return {
        step: "execute",
        feedback: { kind: "success", text: `Decoded ${state.cir.op}: ${DECODE_LABELS[state.cir.op]}.` },
      };
    case "execute":
      return executeInstruction(state);
    case "halted":
      return state;
  }
}

function executeInstruction(state: CpuCycleState): Partial<CpuCycleState> {
  const instruction = state.cir;
  if (!instruction) throw new Error("Execute requires an instruction in the CIR.");
  const { op } = instruction;
  const executed = state.executed + 1;
  const next = { executed, step: "pc-to-mar" as const };
  const success = (text: string) => ({ kind: "success" as const, text });
  if (op === "HALT") {
    return { executed, step: "halted", feedback: success(`HALT stopped the CPU. Program complete: ${executed} instructions executed.`) };
  }
  const { address } = instruction;
  if (op === "JNZ") {
    return state.acc !== 0
      ? { ...next, pc: address, feedback: success(`ACC is ${state.acc}, so the branch rewrote the PC to ${address}.`) }
      : { ...next, feedback: success(`ACC is zero, so the branch was not taken. The PC stays at ${state.pc}.`) };
  }
  if (op === "STORE") {
    return {
      ...next, mar: address, mdr: state.acc,
      memory: { ...state.memory, [address]: state.acc },
      feedback: success(`The MAR selected address ${address}. The MDR carried ${state.acc} from the ACC into memory.`),
    };
  }
  const value = state.memory[address];
  if (typeof value !== "number") throw new Error("This instruction requires a numeric memory value.");
  if (op === "LOAD") {
    return { ...next, mar: address, mdr: value, acc: value, feedback: success(`Memory sent ${value} from address ${address} through the MDR to the ACC.`) };
  }
  const acc = op === "ADD" ? state.acc + value : state.acc - value;
  const alu = `${state.acc} ${op === "ADD" ? "+" : "−"} ${value} = ${acc}`;
  return { ...next, mar: address, mdr: value, acc, alu, feedback: success(`The ALU calculated ${alu}, using ${value} from the MDR, and wrote ${acc} to the ACC.`) };
}
