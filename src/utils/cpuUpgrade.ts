import { touchCache } from "./mainMemoryLab";

export type CpuBuild = { readonly clock: 2 | 3 | 4; readonly cores: 2 | 4 | 8; readonly cache: 1 | 2 | 4 };
export const BASE_BUILD: CpuBuild = { clock: 2, cores: 2, cache: 1 };

export const CPU_PARTS = {
  clock: { label: "Clock speed", values: [2, 3, 4], unit: "GHz" },
  cores: { label: "Core count", values: [2, 4, 8], unit: "cores" },
  cache: { label: "Cache size", values: [1, 2, 4], unit: "cache slots" },
} as const;

export function priceBuild(build: CpuBuild) {
  return 2 * (CPU_PARTS.clock.values.indexOf(build.clock) + CPU_PARTS.cores.values.indexOf(build.cores) + CPU_PARTS.cache.values.indexOf(build.cache));
}

type Job = { readonly name: string; readonly work: number; readonly workers: number; readonly reads: readonly string[] };
type Brief = {
  readonly title: string;
  readonly description: string;
  readonly job: Job;
  readonly comparison: Job;
  readonly budget: number;
  readonly target: number;
  readonly question: string;
  readonly skill: string;
  readonly options: readonly string[];
  readonly answer: number;
  readonly hint: string;
  readonly explanation: string;
};

const serial: Job = { name: "Serial calculation", work: 48, workers: 1, reads: ["A"] };
const parallel: Job = { name: "Four-tile render", work: 64, workers: 4, reads: ["A"] };
const reuse: Job = { name: "Repeated palette reads", work: 24, workers: 1, reads: ["A", "B", "C", "D", "A", "B", "C", "D"] };
const singlePass: Job = { name: "Single-pass scan", work: 24, workers: 1, reads: ["A", "B", "C", "D", "E"] };

export const CPU_BRIEFS = [
  {
    title: "Speed up one calculation",
    description: "Each step uses the previous result, so only one core can work on it at a time. Compare it with a render that can split its work.",
    job: serial, comparison: parallel, budget: 4, target: 15,
    question: "Why can a higher clock speed help the serial calculation?",
    skill: "Clock speed",
    options: ["The job automatically splits across all cores", "The job can only use one core, so a faster core helps", "Higher clock speed makes RAM unnecessary"],
    answer: 1,
    hint: "Can the next step start before the previous step finishes?",
    explanation: "The steps depend on each other, so spare cores cannot run them in parallel. A faster core helps, but the RAM wait stays the same in this model.",
  },
  {
    title: "Render four tiles",
    description: "The four parts of an image can be rendered independently. Test what happens when several cores can work at once.",
    job: parallel, comparison: serial, budget: 4, target: 11,
    question: "Why can extra cores help the render more than the serial calculation?",
    skill: "CPU cores",
    options: ["Adding cores raises the clock speed of each core", "Every program uses all the cores available", "Independent tiles can run on different cores at the same time"],
    answer: 2,
    hint: "Does drawing one tile require the result of drawing another?",
    explanation: "The tiles are independent, so up to four cores can work on them together. More than four are unused by this job, and the serial calculation still uses one.",
  },
  {
    title: "Keep the palette close",
    description: "The editor reads the same four palette blocks twice. Compare that with a scan that visits each block only once.",
    job: reuse, comparison: singlePass, budget: 4, target: 24,
    question: "Why can a larger cache help the repeated reads but not the single-pass scan?",
    skill: "Cache size",
    options: ["More of the reused data fits in cache, so fewer reads go to RAM", "A larger cache makes every RAM read faster", "A larger cache adds more cores to the CPU"],
    answer: 0,
    hint: "Which job asks for a block that the computer has already fetched?",
    explanation: "A larger cache can keep all four palette blocks for their second use. The scan never asks for a block twice, so each of its reads still goes to RAM.",
  },
] as const satisfies readonly Brief[];

export function benchmarkBuild(build: CpuBuild, job: Job) {
  const coresUsed = Math.min(build.cores, job.workers);
  let cache: readonly string[] = [];
  let misses = 0;
  for (const block of job.reads) {
    if (!cache.includes(block)) misses++;
    cache = touchCache(cache, block, build.cache);
  }
  // Simplified model: the total compute work and memory waits do not overlap.
  const ticks = Math.ceil(job.work / (build.clock * coresUsed)) + misses * 3;
  return { ticks, misses, coresUsed };
}
