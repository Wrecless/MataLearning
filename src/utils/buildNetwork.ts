import { parseIPv4, sameSubnet24 } from "./ipv4";
import type { LearningOutcome } from "./learningProgress";

export const MASK_24 = "255.255.255.0";
export const SWITCH_NAMES = { a: "Switch A", b: "Switch B" } as const;
export const PC_NAMES = ["PC 1", "PC 2"] as const;
export const PORT_NAMES = ["Port 1", "Port 2"] as const;

export type NetworkPreset = "starter" | "stretch";
export type SwitchId = keyof typeof SWITCH_NAMES;
type Cable = SwitchId | "";
type Pair<T> = readonly [T, T];
export type NetworkSlot = 0 | 1;

export interface HostSettings {
  readonly address: string;
  readonly mask: string;
  readonly gateway: string;
  readonly switchId: Cable;
}

export interface NetworkConfig {
  readonly hosts: Pair<HostSettings>;
  readonly portCables: Pair<Cable>;
}

interface NetworkChallenge {
  readonly title: string;
  readonly goal: string;
  readonly hint: string;
  readonly skill: string;
  readonly switches: readonly SwitchId[];
  readonly router?: Pair<string>;
  readonly initial: NetworkConfig;
}

function host(address: string, switchId: Cable = "", gateway = "", mask = MASK_24): HostSettings {
  return { address, switchId, gateway, mask };
}

export const NETWORK_PRESETS: Record<NetworkPreset, readonly NetworkChallenge[]> = {
  starter: [
    {
      title: "Wire the classroom",
      goal: "Connect the two PCs so they can exchange messages on one local network. Their addresses are already set.",
      hint: "Plug both PC cables into the same switch. The first three octets already match, so no router is needed.",
      skill: "local-network",
      switches: ["a"],
      initial: { hosts: [host("192.168.10.11"), host("192.168.10.12")], portCables: ["", ""] },
    },
    {
      title: "Fix an address conflict",
      goal: "Both PCs are plugged into the same switch, but they share an IP address. Give each PC a usable, unique address on the same /24.",
      hint: "Change the last octet on one PC. Choose an unused number from 1 to 254.",
      skill: "network-addressing",
      switches: ["a"],
      initial: { hosts: [host("192.168.10.11", "a"), host("192.168.10.11", "a")], portCables: ["", ""] },
    },
    {
      title: "Link two networks",
      goal: "Keep the PCs on separate networks. Connect the router to both switches and give each PC the gateway on its own network.",
      hint: "Find the router port whose first three octets match the PC. Cable that port to the PC’s switch and use its IP as the PC’s gateway.",
      skill: "default-gateway",
      switches: ["a", "b"],
      router: ["192.168.10.1", "192.168.20.1"],
      initial: { hosts: [host("192.168.10.11", "a"), host("192.168.20.12", "b")], portCables: ["", ""] },
    },
  ],
  stretch: [
    {
      title: "Rejoin the computer lab",
      goal: "The two switches are not linked. Put both PCs on one switch and make sure both addresses belong to the same /24.",
      hint: "A common address prefix is not a cable, and a shared switch is not a shared prefix. Check both.",
      skill: "local-network",
      switches: ["a", "b"],
      initial: { hosts: [host("10.42.8.20", "a"), host("10.42.9.21", "b")], portCables: ["", ""] },
    },
    {
      title: "Repair a bad host setup",
      goal: "Get both PCs talking over the existing switch on a /24. Inspect PC 2’s address and mask.",
      hint: "On a /24, host octet 0 names the network and 255 is the broadcast address. Neither can be assigned to a PC.",
      skill: "network-addressing",
      switches: ["a"],
      initial: { hosts: [host("10.42.8.20", "a"), host("10.42.8.255", "a", "", "255.255.0.0")], portCables: ["", ""] },
    },
    {
      title: "Untangle the router",
      goal: "Everything is plugged in, but the router cables and gateways may be wrong. Restore communication without merging the two networks.",
      hint: "Trace from each PC to its local switch, then to the router port for that PC’s subnet. The port’s address belongs in the gateway field.",
      skill: "default-gateway",
      switches: ["a", "b"],
      router: ["10.42.8.254", "10.42.9.254"],
      initial: {
        hosts: [host("10.42.8.20", "a", "10.42.9.254"), host("10.42.9.21", "b", "10.42.8.254")],
        portCables: ["b", "a"],
      },
    },
  ],
};

type FailureCode =
  | "missing-cable" | "invalid-address" | "wrong-mask" | "reserved-address"
  | "duplicate-address" | "different-switches" | "different-subnets"
  | "same-switch" | "same-subnet" | "missing-router-subnet"
  | "missing-router-cable" | "wrong-router-cable" | "wrong-gateway";

type NetworkCheck =
  | { readonly ok: false; readonly code: FailureCode; readonly message: string }
  | { readonly ok: true; readonly code: "direct" | "routed"; readonly message: string };

function fail(code: FailureCode, message: string): NetworkCheck {
  return { ok: false, code, message };
}

export function checkNetwork(challenge: NetworkChallenge, config: NetworkConfig): NetworkCheck {
  const [left, right] = config.hosts;
  const leftAddress = left.address.trim();
  const rightAddress = right.address.trim();

  for (const i of [0, 1] as const) {
    const { address, mask, switchId } = config.hosts[i];
    const pc = PC_NAMES[i];
    if (!switchId || !challenge.switches.includes(switchId)) {
      return fail("missing-cable", `${pc} has no cable to a switch. Choose a switch for its cable.`);
    }
    const octets = parseIPv4(address.trim());
    if (!octets || octets[0] === 0 || octets[0] === 127 || octets[0] >= 224) {
      return fail("invalid-address", `${pc} needs a usable IPv4 address. Use four decimal octets for a host address on this network.`);
    }
    if (mask.trim() !== MASK_24) {
      return fail("wrong-mask", `${pc} needs a /24 subnet mask (255.255.255.0). That makes the first three octets the network prefix.`);
    }
    if (octets[3] === 0 || octets[3] === 255) {
      return fail("reserved-address", `${pc} uses a reserved address. On a /24, the final octet must be 1–254 for a host.`);
    }
  }

  if (leftAddress === rightAddress || challenge.router?.some((address) => address === leftAddress || address === rightAddress)) {
    return fail("duplicate-address", "Two devices have the same IP address. Give each device its own address.");
  }

  if (challenge.router) {
    if (left.switchId === right.switchId) {
      return fail("same-switch", "Keep the two local networks separate in this puzzle. Plug each PC into a different switch.");
    }
    if (sameSubnet24(leftAddress, rightAddress)) {
      return fail("same-subnet", "The PCs think they are on the same /24. Put them on different /24 networks so they send messages through the router.");
    }
    for (const i of [0, 1] as const) {
      const { address, switchId, gateway } = config.hosts[i];
      const pc = PC_NAMES[i];
      const portIndex = sameSubnet24(address.trim(), challenge.router[0]) ? 0
        : sameSubnet24(address.trim(), challenge.router[1]) ? 1 : null;
      if (portIndex === null) {
        return fail("missing-router-subnet", `Neither router port shares ${pc}’s /24. Compare the first three octets of its address with the router port addresses.`);
      }
      const port = PORT_NAMES[portIndex];
      const portSwitch = config.portCables[portIndex];
      if (!portSwitch) {
        return fail("missing-router-cable", `Router ${port} has no cable. Link it to the same switch as ${pc}.`);
      }
      if (portSwitch !== switchId) {
        return fail("wrong-router-cable", `${pc} cannot reach Router ${port} on its local network. Their cables must go to the same switch.`);
      }
      if (gateway.trim() !== challenge.router[portIndex]) {
        return fail("wrong-gateway", `${pc} needs the IP address of Router ${port} as its default gateway. That is the port on its own /24.`);
      }
    }
    return { ok: true, code: "routed", message: "The PCs can exchange messages through the router. Each sends traffic for the other subnet to its own local gateway." };
  }

  if (!left.switchId || left.switchId !== right.switchId) {
    return fail("different-switches", "The PCs are on different switches. With no router or cable between the switches, put both PCs on the same switch.");
  }
  if (!sameSubnet24(leftAddress, rightAddress)) {
    return fail("different-subnets", "The PCs are on different /24 networks. Make their first three octets match, with different final octets.");
  }
  return { ok: true, code: "direct", message: `The PCs can communicate directly through ${SWITCH_NAMES[left.switchId]}. Their /24 network is the same, so they don’t need a gateway.` };
}

interface NetworkState {
  readonly preset: NetworkPreset;
  readonly index: number;
  readonly config: NetworkConfig;
  readonly result: (NetworkCheck & { readonly outcome: LearningOutcome }) | null;
  readonly hadFailure: boolean;
  readonly hintUsed: boolean;
  readonly hintOpen: boolean;
}

type NetworkAction = { type: "reset" } | ({ index: number } & (
  | { type: "check" | "next" | "hint" }
  | { type: "host"; slot: NetworkSlot; changes: Partial<HostSettings> }
  | { type: "port"; slot: NetworkSlot; switchId: Cable }
));

function setup(preset: NetworkPreset, index: number): NetworkState {
  return {
    preset, index, config: NETWORK_PRESETS[preset][index].initial,
    result: null, hadFailure: false, hintUsed: false, hintOpen: false,
  };
}

export function startNetwork(preset: NetworkPreset): NetworkState {
  return setup(preset, 0);
}

function updatePair<T>(pair: Pair<T>, index: NetworkSlot, value: T): Pair<T> {
  return index === 0 ? [value, pair[1]] : [pair[0], value];
}

export function networkReducer(state: NetworkState, action: NetworkAction): NetworkState {
  if (action.type === "reset") return startNetwork(state.preset);
  if (action.index !== state.index) return state;
  const challenges = NETWORK_PRESETS[state.preset];
  const challenge = challenges[state.index];
  switch (action.type) {
    case "hint":
      return { ...state, hintOpen: !state.hintOpen, hintUsed: true };
    case "next":
      return state.result?.ok && state.index < challenges.length - 1
        ? setup(state.preset, state.index + 1) : state;
    case "check": {
      if (state.result) return state;
      const check = checkNetwork(challenge, state.config);
      const outcome = !check.ok ? "retry" : state.hintUsed || state.hadFailure ? "assisted" : "independent";
      return { ...state, hadFailure: state.hadFailure || !check.ok, result: { ...check, outcome } };
    }
    case "host": {
      if (state.result?.ok) return state;
      const hosts = updatePair(state.config.hosts, action.slot, {
        ...state.config.hosts[action.slot], ...action.changes,
      });
      return { ...state, result: null, config: { ...state.config, hosts } };
    }
    case "port": {
      if (state.result?.ok || !challenge.router) return state;
      const portCables = updatePair(state.config.portCables, action.slot, action.switchId);
      return { ...state, result: null, config: { ...state.config, portCables } };
    }
  }
}
