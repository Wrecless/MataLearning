"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { BASE_BUILD, CPU_BRIEFS, CPU_PARTS, benchmarkBuild, priceBuild, type CpuBuild } from "../utils/cpuUpgrade";
import { LabCheckpoint, LabTask, SystemsLabFrame, labBoard, labChoice, labSecondary, useSystemsLab } from "./SystemsLab";

const SKILLS = CPU_BRIEFS.map((brief) => brief.skill);
const STAGES = ["Clock speed", "Cores", "Cache"];
const PART_KEYS = ["clock", "cores", "cache"] as const;
const GLOSSARY = [
  { term: "Clock speed", definition: "The number of clock cycles per second, measured in hertz. One gigahertz is one billion clock cycles per second. A cycle is not necessarily one finished instruction." },
  { term: "Core", definition: "A processing unit within a CPU. Multiple cores help when independent tasks, or independent parts of a task, can run at the same time." },
  { term: "Cache", definition: "Small, fast memory near or within the CPU that keeps copies of recently or frequently used data and instructions." },
  { term: "Benchmark", definition: "A test that measures how a build performs on a specific workload. This bench uses simplified ticks, not real-world timings." },
];

type Lab = ReturnType<typeof useSystemsLab>;
type Brief = (typeof CPU_BRIEFS)[number];

function BenchmarkTable({ brief, build, ran }: { brief: Brief; build: CpuBuild; ran: boolean }) {
  return (
    <table aria-label="Benchmark comparison" className="mt-2 w-full table-fixed text-left text-sm">
      <caption className="sr-only">Times in simulated ticks</caption>
      <thead className="border-b border-accent/25 text-xs text-muted sm:text-sm">
        <tr><th scope="col" className="w-2/5 py-2 pr-2">Workload</th><th scope="col" className="w-1/4 py-2 pr-1">Stock</th><th scope="col" className="py-2">Your build</th></tr>
      </thead>
      <tbody className="divide-y divide-accent/15">
        {[brief.job, brief.comparison].map((job) => {
          const stock = benchmarkBuild(BASE_BUILD, job);
          const result = benchmarkBuild(build, job);
          return (
            <tr key={job.name}>
              <th scope="row" className="py-2.5 pr-2 align-top font-semibold">{job.name}</th>
              <td className="py-2.5 pr-1 align-top font-mono tabular-nums">{stock.ticks}</td>
              <td className="py-2.5 align-top">
                {ran ? <><span className="font-mono font-bold text-accent tabular-nums">{result.ticks}</span><span className="block text-xs leading-snug text-muted">{result.coresUsed} {result.coresUsed === 1 ? "core" : "cores"} used<br />{result.misses} RAM {result.misses === 1 ? "read" : "reads"}</span></> : <span className="text-muted">Not run</span>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function UpgradeBrief({ lab, brief }: { lab: Lab; brief: Brief }) {
  const [build, setBuild] = useState(BASE_BUILD);
  const [ran, setRan] = useState(false);
  const spent = priceBuild(build);
  const remaining = brief.budget - spent;
  const over = remaining < 0;
  const targetTicks = benchmarkBuild(build, brief.job).ticks;
  const meetsTarget = targetTicks <= brief.target;
  // Compare with the same clock speed and cache, changing only the core count.
  const stockCoreTicks = brief.skill === "CPU cores"
    ? benchmarkBuild({ ...build, cores: BASE_BUILD.cores }, brief.job).ticks
    : null;
  const showsCoreGain = stockCoreTicks === null || targetTicks < stockCoreTicks;
  const ready = ran && meetsTarget && showsCoreGain && !over;
  return (
    <>
      <LabTask lab={lab} title={brief.title}>{brief.description}</LabTask>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start">
        <div data-lab-board className={labBoard}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-bold">Set up your build</h3>
            <p role="status" aria-label="Upgrade budget" className={`text-sm font-semibold ${over ? "text-warning" : "text-accent"}`}>{over ? `${-remaining} credits over budget` : `${remaining} of ${brief.budget} credits left`}</p>
          </div>
          <div className="mt-2 divide-y divide-accent/15">
            {PART_KEYS.map((part) => (
              <fieldset key={part} disabled={lab.solved} className="min-w-0 py-2">
                <legend className="float-left mb-1.5 w-full text-sm font-semibold">{CPU_PARTS[part].label}</legend>
                <div className="clear-both grid grid-cols-3 gap-1.5">
                  {CPU_PARTS[part].values.map((value, index) => {
                    const label = `${value} ${part === "cache" && value === 1 ? "cache slot" : CPU_PARTS[part].unit}`;
                    const selected = build[part] === value;
                    return (
                      <label key={value} className={`${labChoice} relative items-start px-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`}>
                        <input type="radio" name={`upgrade-${part}`} aria-label={label} aria-describedby={`price-${part}-${value}`} checked={selected} onChange={() => {
                          setBuild((previous) => ({ ...previous, [part]: value }));
                          setRan(false);
                          lab.dispatch({ type: "clear", index: lab.state.index });
                        }} className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default" />
                        <span className="min-w-0 flex-1 font-semibold">{label}<span className="mt-0.5 flex flex-wrap items-center justify-between gap-x-1 text-xs font-normal text-muted"><span id={`price-${part}-${value}`}>{index === 0 ? "Stock" : `+${index * 2} credits`}</span>{selected && <Check size={12} aria-hidden="true" className="text-accent" />}</span></span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <button type="button" className={`${labSecondary} mt-2 w-full sm:w-auto`} disabled={over || lab.solved || ran} onClick={() => setRan(true)}>Run both benchmarks</button>
        </div>
        <div className="min-w-0 space-y-4">
          <div data-lab-board className={labBoard}>
            <h3 className="font-bold">Compare two workloads</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">Target: {brief.job.name} in {brief.target} ticks or fewer.{stockCoreTicks !== null && " Show a gain from adding cores."} Lower is faster; all times are in simulated ticks.</p>
            <BenchmarkTable brief={brief} build={build} ran={ran} />
            <div role="status" aria-label="Benchmark result" className={`mt-2 border-t border-accent/20 pt-2 text-sm leading-relaxed ${ran ? ready ? "text-accent" : "text-warning" : "text-muted"}`}>
              {!ran ? "Run both jobs to compare your build with the stock computer." : !meetsTarget ? "Target not met. Change your build and test it again." : !showsCoreGain ? "Target met, but you haven’t shown a core-count gain. Add cores and test again." : "Target met. Use the two results to explain what helps."}
              {ran && stockCoreTicks !== null && <p className="mt-1 text-foreground">With clock speed and cache unchanged: {stockCoreTicks} → {targetTicks} ticks (stock cores → your core count).</p>}
            </div>
          </div>
          <LabCheckpoint lab={lab} question={brief} ready={ready} notReady={stockCoreTicks === null ? "Meet the target within budget to unlock the explanation." : "Meet the target within budget and show that adding cores helped."} nextLabel={lab.state.index === CPU_BRIEFS.length - 1 ? "Finish challenge" : "Next brief"} />
        </div>
      </div>
    </>
  );
}

export default function CpuUpgradeChallengeGame() {
  const lab = useSystemsLab("cpu-upgrade", SKILLS);
  const brief = CPU_BRIEFS[lab.state.index];
  return (
    <SystemsLabFrame lab={lab} label="Upgrade bench" title="CPU Upgrade Challenge" description="Spend a limited budget on clock speed, cores or cache. Run the same build on two workloads to find out what actually helps." stages={STAGES} glossary={GLOSSARY} finishTitle="Challenge complete" finishCopy="You found builds for serial, parallel and cache-heavy work. There’s no single best upgrade: recommend one for a workload and use your benchmark results to justify it." replay="Replay challenge">
      {!lab.state.complete && <UpgradeBrief key={lab.state.index} lab={lab} brief={brief} />}
    </SystemsLabFrame>
  );
}
