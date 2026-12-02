import {
  Binary,
  CircuitBoard,
  Cpu,
  Hash,
  Braces,
  Code2,
  Divide,
  ListOrdered,
  MemoryStick,
  Network,
  Percent,
  Route,
  Search,
  Shuffle,
} from "lucide-react";

export type GameId =
  | "bubble"
  | "binary"
  | "logic"
  | "logic-ii"
  | "search"
  | "selection"
  | "insertion"
  | "pathfinding"
  | "modulo"
  | "dividend"
  | "packet-routing"
  | "ipv4"
  | "hex"
  | "network-builder"
  | "circuit-builder"
  | "subnets"
  | "cpu-cycle"
  | "main-memory"
  | "cpu-upgrade";

export interface Game {
  id: GameId;
  slug: string;
  title: string;
  description: string;
  status: "Ready" | "Soon";
  icon: typeof Binary;
  difficulty: "Beginner" | "Intermediate";
  estimatedMinutes: number;
}

export const games: Game[] = [
  {
    id: "bubble",
    slug: "bubble-sort",
    title: "Bubble Sort Lab",
    description: "Manual adjacent swaps",
    status: "Ready",
    icon: Binary,
    difficulty: "Beginner",
    estimatedMinutes: 5,
  },
  {
    id: "binary",
    slug: "binary-builder",
    title: "Binary Builder",
    description: "Untimed practice and timed conversion arcade",
    status: "Ready",
    icon: Code2,
    difficulty: "Beginner",
    estimatedMinutes: 5,
  },
  {
    id: "logic",
    slug: "logic-gates",
    title: "Logic Gates",
    description: "Truth tables and circuits",
    status: "Ready",
    icon: Braces,
    difficulty: "Beginner",
    estimatedMinutes: 5,
  },
  {
    id: "logic-ii",
    slug: "logic-gates-ii",
    title: "Logic Gates II",
    description: "All gate symbols and mixed circuits",
    status: "Ready",
    icon: Braces,
    difficulty: "Intermediate",
    estimatedMinutes: 8,
  },
  {
    id: "search",
    slug: "search-sprint",
    title: "Search Sprint",
    description: "Linear and binary search",
    status: "Ready",
    icon: Search,
    difficulty: "Beginner",
    estimatedMinutes: 5,
  },
  {
    id: "selection",
    slug: "selection-sort",
    title: "Selection Sort Showdown",
    description: "Find the smallest value",
    status: "Ready",
    icon: ListOrdered,
    difficulty: "Beginner",
    estimatedMinutes: 5,
  },
  {
    id: "insertion",
    slug: "insertion-sort",
    title: "Insertion Sort Cards",
    description: "Insert into sorted order",
    status: "Ready",
    icon: Shuffle,
    difficulty: "Intermediate",
    estimatedMinutes: 6,
  },
  {
    id: "pathfinding",
    slug: "pathfinding-grid",
    title: "Pathfinding Grid",
    description: "Breadth-first search",
    status: "Ready",
    icon: Route,
    difficulty: "Intermediate",
    estimatedMinutes: 8,
  },
  {
    id: "modulo",
    slug: "modulo-mastery",
    title: "Modulo Mastery",
    description: "Remainders and cycles",
    status: "Ready",
    icon: Percent,
    difficulty: "Beginner",
    estimatedMinutes: 4,
  },
  {
    id: "dividend",
    slug: "dividend-builder",
    title: "Dividend Builder",
    description: "Division terms and quotients",
    status: "Ready",
    icon: Divide,
    difficulty: "Beginner",
    estimatedMinutes: 4,
  },
  {
    id: "ipv4",
    slug: "ipv4-address-lab",
    title: "IPv4 Address Lab",
    description: "Addresses, binary octets and subnets",
    status: "Ready",
    icon: Network,
    difficulty: "Beginner",
    estimatedMinutes: 7,
  },
  {
    id: "hex",
    slug: "hexadecimal-hacker",
    title: "Hexadecimal Hacker",
    description: "Base conversions and RGB colours",
    status: "Ready",
    icon: Hash,
    difficulty: "Beginner",
    estimatedMinutes: 7,
  },
  {
    id: "network-builder",
    slug: "build-a-network",
    title: "Build a Network",
    description: "Connect and troubleshoot a simulated network",
    status: "Ready",
    icon: Network,
    difficulty: "Intermediate",
    estimatedMinutes: 10,
  },
  {
    id: "circuit-builder",
    slug: "logic-circuit-builder",
    title: "Logic Circuit Builder",
    description: "Wire gates to match a truth table",
    status: "Ready",
    icon: CircuitBoard,
    difficulty: "Intermediate",
    estimatedMinutes: 10,
  },
  {
    id: "subnets",
    slug: "subnet-challenge",
    title: "Subnet Challenge",
    description: "Network, broadcast and usable host addresses",
    status: "Ready",
    icon: Network,
    difficulty: "Intermediate",
    estimatedMinutes: 8,
  },
  {
    id: "cpu-cycle",
    slug: "cpu-cycle",
    title: "CPU Fetch–Decode–Execute",
    description: "Trace instructions through registers and memory",
    status: "Ready",
    icon: Cpu,
    difficulty: "Intermediate",
    estimatedMinutes: 10,
  },
  {
    id: "main-memory",
    slug: "main-memory-lab",
    title: "Main Memory Lab",
    description: "Test RAM, ROM, cache and virtual memory",
    status: "Ready",
    icon: MemoryStick,
    difficulty: "Beginner",
    estimatedMinutes: 7,
  },
  {
    id: "cpu-upgrade",
    slug: "cpu-upgrade-challenge",
    title: "CPU Upgrade Challenge",
    description: "Compare clock speed, cores and cache on a budget",
    status: "Ready",
    icon: Cpu,
    difficulty: "Intermediate",
    estimatedMinutes: 9,
  },
  {
    id: "packet-routing",
    slug: "packet-routing-race",
    title: "Packet Routing Race",
    description: "Routers, links, and packets",
    status: "Ready",
    icon: Route,
    difficulty: "Intermediate",
    estimatedMinutes: 10,
  },
];

export const gameCategories = [
  {
    id: "algorithms",
    title: "Algorithms",
    description: "Sorting and searching",
    games: games.filter((game) =>
      ["bubble", "search", "selection", "insertion", "pathfinding"].includes(
        game.id,
      ),
    ),
  },
  {
    id: "data-representation",
    title: "Data Representation",
    description: "Binary and number systems",
    games: games.filter((game) => ["binary", "hex"].includes(game.id)),
  },
  {
    id: "logic",
    title: "Logic",
    description: "Boolean reasoning",
    games: games.filter((game) =>
      ["logic", "logic-ii", "circuit-builder"].includes(game.id),
    ),
  },
  {
    id: "computational-mathematics",
    title: "Computational Mathematics",
    description: "Modulo and division",
    games: games.filter((game) => ["modulo", "dividend"].includes(game.id)),
  },
  {
    id: "networking",
    title: "Networking",
    description: "Addresses, packets and routing",
    games: games.filter((game) =>
      ["packet-routing", "ipv4", "network-builder", "subnets"].includes(
        game.id,
      ),
    ),
  },
  {
    id: "computer-systems",
    title: "Computer Systems",
    description: "Processors and memory",
    games: games.filter((game) => ["cpu-cycle", "main-memory", "cpu-upgrade"].includes(game.id)),
  },
];
