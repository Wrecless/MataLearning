import type { ChallengePreset } from "./challengeLinks";
import { parseIPv4 } from "./ipv4";
import type { LearningOutcome } from "./learningProgress";

const IPV4_SIZE = 2 ** 32;

function toDottedDecimal(value: number): string {
  return [24, 16, 8, 0]
    .map((shift) => Math.floor(value / 2 ** shift) % 256)
    .join(".");
}

/** Conventional subnets with reserved network and broadcast addresses (/0–/30). */
export function getSubnetDetails(address: string, prefix: number) {
  const octets = parseIPv4(address);
  if (!octets || !Number.isInteger(prefix) || prefix < 0 || prefix > 30)
    return null;

  // Avoid signed 32-bit bitwise operators; all IPv4 integers fit exactly in a number.
  const value = octets.reduce((total, octet) => total * 256 + octet, 0);
  const blockSize = 2 ** (32 - prefix);
  const network = Math.floor(value / blockSize) * blockSize;
  const broadcast = network + blockSize - 1;

  return {
    mask: toDottedDecimal(IPV4_SIZE - blockSize),
    network: toDottedDecimal(network),
    broadcast: toDottedDecimal(broadcast),
    firstHost: toDottedDecimal(network + 1),
    lastHost: toDottedDecimal(broadcast - 1),
    usableHosts: blockSize - 2,
  };
}

export type SubnetTarget = "network" | "broadcast" | "firstHost" | "lastHost" | "usableHosts";

export interface SubnetQuestion {
  readonly address: string;
  readonly prefix: number;
  readonly target: SubnetTarget;
}

// The address blocks in RFC 5737 are reserved for examples and documentation.
export const SUBNET_CHALLENGES: Record<ChallengePreset, readonly SubnetQuestion[]> = {
  starter: [
    { address: "192.0.2.172", prefix: 24, target: "network" },
    { address: "198.51.100.53", prefix: 25, target: "broadcast" },
    { address: "203.0.113.64", prefix: 26, target: "firstHost" },
    { address: "192.0.2.191", prefix: 26, target: "lastHost" },
    { address: "198.51.100.128", prefix: 25, target: "network" },
    { address: "203.0.113.35", prefix: 26, target: "usableHosts" },
  ],
  stretch: [
    { address: "192.0.2.228", prefix: 27, target: "network" },
    { address: "198.51.100.96", prefix: 27, target: "broadcast" },
    { address: "203.0.113.252", prefix: 30, target: "firstHost" },
    { address: "192.0.2.223", prefix: 27, target: "lastHost" },
    { address: "198.51.100.63", prefix: 27, target: "usableHosts" },
    { address: "203.0.113.0", prefix: 23, target: "network" },
  ],
};

export interface SubnetState {
  readonly index: number;
  readonly answer: string;
  readonly feedback: "empty" | "invalid" | "incorrect" | "correct" | "complete" | null;
  readonly hintOpen: boolean;
  readonly hintUsed: boolean;
  readonly hadIncorrect: boolean;
  readonly outcome: LearningOutcome | null;
}

export type SubnetAction =
  | { type: "edit"; index: number; value: string }
  | { type: "check" | "next" | "toggleHint"; index: number }
  | { type: "reset" };

export const INITIAL_SUBNET_STATE: SubnetState = {
  index: 0,
  answer: "",
  feedback: null,
  hintOpen: false,
  hintUsed: false,
  hadIncorrect: false,
  outcome: null,
};

export function subnetReducer(
  state: SubnetState,
  action: SubnetAction,
  questions: readonly SubnetQuestion[],
): SubnetState {
  if (action.type === "reset") return INITIAL_SUBNET_STATE;
  if (action.index !== state.index) return state;
  if (action.type === "next") {
    return state.feedback === "correct"
      ? { ...INITIAL_SUBNET_STATE, index: state.index + 1 }
      : state;
  }
  if (state.feedback === "correct" || state.feedback === "complete") return state;
  if (action.type === "edit") return { ...state, answer: action.value, feedback: null, outcome: null };
  if (action.type === "toggleHint") return { ...state, hintOpen: !state.hintOpen, hintUsed: true };
  if (state.feedback !== null) return state;

  const question = questions[state.index];
  const answer = state.answer.trim();
  if (answer === "") return { ...state, feedback: "empty" };
  const isCount = question.target === "usableHosts";
  const valid = isCount
    ? /^[0-9]+$/.test(answer) && Number.isSafeInteger(Number(answer))
    : parseIPv4(answer) !== null;
  if (!valid) return { ...state, feedback: "invalid" };
  const details = getSubnetDetails(question.address, question.prefix);
  if (details?.[question.target] !== (isCount ? Number(answer) : answer)) {
    return { ...state, feedback: "incorrect", hadIncorrect: true, outcome: "retry" };
  }
  return {
    ...state,
    feedback: state.index === questions.length - 1 ? "complete" : "correct",
    outcome: state.hadIncorrect || state.hintUsed ? "assisted" : "independent",
  };
}
