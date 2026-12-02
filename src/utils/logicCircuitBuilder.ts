import { evaluateGate, type Bit, type Gate } from "./logicGates";

export type CircuitPreset = "starter" | "stretch";
type Input = "A" | "B" | "C";
export type GateOutput = "G1" | "G2" | "G3";
export type WireSource = Input | GateOutput;
export type InputValues = Readonly<Partial<Record<Input, Bit>>>;

export interface CircuitMission {
  readonly id: string;
  readonly title: string;
  readonly task: string;
  readonly hint: string;
  readonly inputs: readonly Input[];
  readonly slots: 1 | 2 | 3;
  readonly palette: readonly Gate[];
  readonly target: readonly Bit[];
}

export const GATE_OUTPUTS = ["G1", "G2", "G3"] as const;
const BASICS = ["AND", "OR", "NOT"] as const;

// Target outputs are listed in binary-count order of the named inputs.
export const CIRCUIT_PRESETS = {
  starter: [
    {
      id: "door-alarm",
      title: "Door alarm",
      task: "A means the alarm is armed. B means the door is open. Sound the alarm only when the door is open while the alarm is armed.",
      hint: "Compare the last row with the two rows that have just one input set to 1. Which gate makes that distinction?",
      inputs: ["A", "B"],
      slots: 1,
      palette: BASICS,
      target: [0, 0, 0, 1],
    },
    {
      id: "quiet-hours",
      title: "Quiet hours",
      task: "A means a bell is requested. B means quiet hours are active. Ring the bell only if it is requested outside quiet hours.",
      hint: "When B is 0, quiet hours are off. What could turn that 0 into a 1 that another gate can use?",
      inputs: ["A", "B"],
      slots: 2,
      palette: BASICS,
      target: [0, 0, 1, 0],
    },
  ],
  stretch: [
    {
      id: "one-sensor",
      title: "Exactly one sensor",
      task: "A and B are sensors. Send a signal when exactly one sensor is active, but build it without an XOR gate.",
      hint: "Make one signal for at least one active sensor. Make another that rules out two active sensors. On which rows are both signals 1?",
      inputs: ["A", "B"],
      slots: 3,
      palette: ["AND", "OR", "NOT", "NAND", "NOR", "XNOR"],
      target: [0, 1, 1, 0],
    },
    {
      id: "backup-alarm",
      title: "Backup alarm",
      task: "A arms the alarm. B is the main sensor and C is the backup. Sound the alarm whenever it is armed and either sensor (or both) is active.",
      hint: "First compare the rows with A = 0. Then look only at the columns for B and C when A = 1.",
      inputs: ["A", "B", "C"],
      slots: 3,
      palette: ["AND", "OR", "NOT", "XOR", "NAND", "NOR", "XNOR"],
      target: [0, 0, 0, 0, 0, 1, 1, 1],
    },
  ],
} as const satisfies Record<CircuitPreset, readonly CircuitMission[]>;

interface GateSlot {
  readonly gate: Gate | null;
  readonly a: WireSource | null;
  readonly b: WireSource | null;
}

export interface CircuitBuild {
  readonly gates: readonly GateSlot[];
  readonly output: GateOutput | null;
}

export function wireSources(mission: CircuitMission, slot: number): readonly WireSource[] {
  return [...mission.inputs, ...GATE_OUTPUTS.slice(0, slot)];
}

export function inputRows(mission: CircuitMission): InputValues[] {
  return mission.inputs.reduce<InputValues[]>(
    (rows, input) => rows.flatMap((row) => [{ ...row, [input]: 0 }, { ...row, [input]: 1 }]),
    [{}],
  );
}

export type CircuitCheck =
  | { readonly kind: "incomplete"; readonly message: string }
  | { readonly kind: "match"; readonly outputs: readonly Bit[] }
  | {
      readonly kind: "mismatch";
      readonly row: InputValues;
      readonly expected: Bit;
      readonly actual: Bit;
      readonly outputs: readonly Bit[];
    };

type Signal = (inputs: InputValues) => Bit;

export function checkCircuit(mission: CircuitMission, build: CircuitBuild): CircuitCheck {
  const outputIndex = build.output === null ? -1 : GATE_OUTPUTS.indexOf(build.output);
  if (outputIndex < 0 || outputIndex >= mission.slots) {
    return { kind: "incomplete", message: "Connect output Y to a gate." };
  }

  // Only dependencies feeding Y matter. Earlier slots are the only valid gate sources,
  // so following these wires always terminates, even on a malformed build.
  function connect(slot: number): Signal | string {
    const gate = build.gates[slot]?.gate;
    const name = `Gate ${slot + 1}`;
    if (!gate || !mission.palette.includes(gate)) return `Choose a gate for ${name}.`;

    function connectPin(source: WireSource | null, pin: number): Signal | string {
      if (!source || !wireSources(mission, slot).includes(source)) {
        return `Connect ${name} input ${pin} to an available source.`;
      }
      if (source === "A" || source === "B" || source === "C") return (inputs) => inputs[source]!;
      return connect(GATE_OUTPUTS.indexOf(source));
    }

    const { a, b } = build.gates[slot];
    const first = connectPin(a, 1);
    if (typeof first === "string") return first;
    if (gate === "NOT") return (inputs) => evaluateGate(gate, first(inputs));
    const second = connectPin(b, 2);
    if (typeof second === "string") return second;
    return (inputs) => evaluateGate(gate, first(inputs), second(inputs));
  }

  const circuit = connect(outputIndex);
  if (typeof circuit === "string") return { kind: "incomplete", message: circuit };
  const rows = inputRows(mission);
  const outputs = rows.map(circuit);
  const failed = outputs.findIndex((output, index) => output !== mission.target[index]);
  return failed === -1
    ? { kind: "match", outputs }
    : { kind: "mismatch", row: rows[failed], actual: outputs[failed], expected: mission.target[failed], outputs };
}
