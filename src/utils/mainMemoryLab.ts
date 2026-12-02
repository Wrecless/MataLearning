type MemorySnapshot = {
  readonly power: boolean;
  readonly rom: string;
  readonly cache: string | null;
  readonly ram: string | null;
  readonly storage: string;
};

export function bootMemory(): MemorySnapshot {
  return { power: true, rom: "Start-up instructions", cache: "Recent data", ram: "Unsaved edit", storage: "Saved file" };
}

export function cutPower(memory: MemorySnapshot): MemorySnapshot {
  return memory.power ? { ...memory, power: false, cache: null, ram: null } : memory;
}

type CacheLevels = readonly [readonly string[], readonly string[], readonly string[]];

/** Least recently used first. Reading a block makes it the most recent. */
export function touchCache(blocks: readonly string[], block: string, capacity: number) {
  return [...blocks.filter((value) => value !== block), block].slice(-capacity);
}

export function accessCache(levels: CacheLevels, block: string) {
  const [l1, l2, l3] = levels;
  const first = touchCache(l1, block, 1);
  if (l1.includes(block)) return { levels, path: ["L1 hit"] };
  const second = touchCache(l2, block, 2);
  if (l2.includes(block)) return { levels: [first, second, l3] as const, path: ["L1 miss", "L2 hit"] };
  const third = touchCache(l3, block, 4);
  return {
    levels: [first, second, third] as const,
    path: l3.includes(block) ? ["L1 miss", "L2 miss", "L3 hit"] : ["L1 miss", "L2 miss", "L3 miss", "RAM"],
  };
}

export type App = "Text editor" | "Music player" | "Photo editor";

type PagingState = {
  readonly ram: readonly App[];
  readonly onDisk: readonly App[];
  readonly last: { readonly loaded: App; readonly from: "RAM" | "Page file" | "App files"; readonly evicted: App | null } | null;
};

export function initialPaging(): PagingState {
  return { ram: ["Text editor", "Music player"], onDisk: [], last: null };
}

export const PAGING_WAIT = { RAM: 1, "Page file": 6 } as const;

export function switchToApp(state: PagingState, app: App): PagingState {
  const resident = state.ram.includes(app);
  const from = resident ? "RAM" : state.onDisk.includes(app) ? "Page file" : "App files";
  const evicted = !resident && state.ram.length === 2 ? state.ram[0] : null;
  return {
    ram: [...state.ram.filter((page) => page !== app && page !== evicted), app],
    onDisk: [...state.onDisk.filter((page) => page !== app), ...(evicted ? [evicted] : [])],
    last: { loaded: app, from, evicted },
  };
}
