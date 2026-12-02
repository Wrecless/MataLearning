"use client";

import { HardDrive, MemoryStick, Power } from "lucide-react";
import { useState } from "react";
import { accessCache, bootMemory, cutPower, initialPaging, PAGING_WAIT, switchToApp } from "../utils/mainMemoryLab";
import { LabCheckpoint, LabTask, SystemsLabFrame, labBoard, labSecondary, useSystemsLab } from "./SystemsLab";

const SKILLS = ["Volatile and non-volatile memory", "Cache access", "Virtual memory"];
const STAGES = ["Power", "Cache", "Paging"];
const GLOSSARY = [
  { term: "RAM", definition: "Volatile memory for data and instructions currently in use." },
  { term: "ROM", definition: "Non-volatile memory. In this model it stores the instructions that start the computer." },
  { term: "CPU cache", definition: "Small, fast memory used to keep copies of recently or frequently needed data and instructions. L1 is typically smallest and fastest, followed by L2 and L3." },
  { term: "Cache hit / miss", definition: "A hit finds the requested data in that cache level; a miss means the computer looks farther away." },
  { term: "Virtual memory", definition: "The operating system can use space on secondary storage for pages that do not currently fit in physical RAM. Bringing a page back takes longer than reading it from RAM." },
];

type Lab = ReturnType<typeof useSystemsLab>;
const columns = "grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start";

function PowerExperiment({ lab }: { lab: Lab }) {
  const [memory, setMemory] = useState(bootMemory);
  const parts = [
    ["ROM", memory.rom], ["Cache", memory.cache], ["RAM", memory.ram], ["Secondary storage", memory.storage],
  ] as const;
  return (
    <>
      <LabTask lab={lab} title="Pull the plug">There’s a saved file on the drive and a newer, unsaved edit in RAM. Predict what stays when you cut the power.</LabTask>
      <div className={columns}>
        <div data-lab-board className={labBoard}>
          <p role="status" className={`flex items-center gap-2 font-semibold ${memory.power ? "text-accent" : "text-warning"}`}><Power aria-hidden="true" size={17} />{memory.power ? "Power on" : "Power off"}</p>
          <dl className="mt-2 divide-y divide-accent/15 border-y border-accent/20">
            {parts.map(([label, value]) => (
              <div key={label} className="grid grid-cols-2 gap-2 py-2.5 text-sm">
                <dt className="font-semibold">{label}</dt>
                <dd className={value ? "text-muted" : "text-warning"}>{value ?? "Contents lost"}</dd>
              </div>
            ))}
          </dl>
        </div>
        <LabCheckpoint lab={lab} ready checkLabel={memory.power ? "Cut power and check" : "Check prediction again"} nextLabel="Next experiment" onCheck={() => setMemory(cutPower)} question={{
          question: "What survives the power cut?",
          options: ["The edit in RAM and the cache copy", "ROM and the saved file", "Only the edit in RAM"],
          answer: 1,
          hint: "Which contents depend on a continuous supply of power?",
          explanation: "ROM and secondary storage are non-volatile. RAM and cache are volatile, so the newer, unsaved edit is lost.",
        }} />
      </div>
    </>
  );
}

function CacheExperiment({ lab }: { lab: Lab }) {
  const [reads, setReads] = useState<ReturnType<typeof accessCache>[]>([]);
  const current = reads.at(-1);
  const levels = [["L1", 1], ["L2", 2], ["L3", 4], ["RAM", null]] as const;
  return (
    <>
      <LabTask lab={lab} title="Run the same read twice">The CPU needs a colour palette. Read it once with empty caches, then read it again. Compare how far the requests travel.</LabTask>
      <div className={columns}>
        <div data-lab-board className={labBoard}>
          <h3 className="font-bold">CPU lookup path</h3>
          <dl className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
            {levels.map(([label, slots], index) => (
              <div key={label} className={`min-w-0 rounded-md border px-2 py-2 text-sm ${current?.path.at(-1)?.startsWith(label) ? "border-accent bg-accent/10" : "border-accent/20"}`}>
                <dt className="font-bold">{label}</dt>
                <dd className="mt-0.5 text-xs text-muted">{slots !== null ? `${slots} ${slots === 1 ? "slot" : "slots"}` : "Main memory"}</dd>
                <dd className="mt-1 text-sm">{slots === null || current?.levels[index]?.includes("Palette") ? "Palette" : "Empty"}</dd>
              </div>
            ))}
          </dl>
          <div role="status" aria-label="Cache trace" className="mt-2 min-h-12 space-y-1 text-sm leading-relaxed text-muted">
            {reads.length === 0 ? <p>No requests yet.</p> : reads.map(({ path }, index) => (
              <p key={index}><span className="font-semibold text-foreground">Read {index + 1}:</span> {path.join(" → ")}</p>
            ))}
          </div>
          <button type="button" className={`${labSecondary} mt-2 w-full sm:w-auto`} disabled={reads.length >= 2} onClick={() => setReads((history) => history.length < 2 ? [...history, accessCache(history.at(-1)?.levels ?? [[], [], []], "Palette")] : history)}>
            {reads.length === 0 ? "Read palette data" : reads.length === 1 ? "Read palette data again" : "Two reads recorded"}
          </button>
        </div>
        <LabCheckpoint lab={lab} ready={reads.length === 2} notReady="Run both reads before you explain the difference." nextLabel="Next experiment" question={{
          question: "Why didn’t the second read reach RAM?",
          options: ["The data was already in L1 cache", "RAM had lost the data", "The CPU had copied the palette into ROM"],
          answer: 0,
          hint: "Look at where the second lookup stopped.",
          explanation: "The first read copied the palette into cache, so the repeat was an L1 hit. A hit avoids the slower trip to RAM.",
        }} />
      </div>
    </>
  );
}

function PagingExperiment({ lab }: { lab: Lab }) {
  const [paging, setPaging] = useState(initialPaging);
  const stage = paging.last === null ? "open" : paging.last.from === "App files" ? "switch" : "done";
  return (
    <>
      <LabTask lab={lab} title="Run out of room in RAM">This model gives each open app one page. Both RAM slots are occupied. Open Photo editor, then switch back to Text editor.</LabTask>
      <div className={columns}>
        <div data-lab-board className={labBoard}>
          <dl className="space-y-2">
            <div className="rounded-md border border-accent/25 px-3 py-2">
              <dt className="flex items-center gap-2 text-sm font-bold"><MemoryStick aria-hidden="true" size={16} /> RAM · {paging.ram.length}/2 slots</dt>
              <dd className="mt-1 break-words text-sm text-muted">{paging.ram.join(" / ")}</dd>
            </div>
            <div className="rounded-md border border-accent/25 px-3 py-2">
              <dt className="flex items-center gap-2 text-sm font-bold"><HardDrive aria-hidden="true" size={16} /> Page file on secondary storage</dt>
              <dd className="mt-1 text-sm text-muted">{paging.onDisk.join(" / ") || "Empty"}</dd>
            </div>
          </dl>
          <div role="status" aria-label="Page movements" className="mt-2 min-h-14 text-sm leading-relaxed text-muted">
            {paging.last ? <>
              <p>{paging.last.evicted} → secondary storage</p>
              <p className={stage === "done" ? "font-semibold text-warning" : undefined}>{paging.last.loaded} → RAM {stage === "done" ? "(read back from page file)" : "(loaded from app files)"}</p>
              {stage === "done" && <p className="mt-1 text-foreground">Simulated wait: {PAGING_WAIT["Page file"]} ticks from the page file vs {PAGING_WAIT.RAM} tick if already in RAM.</p>}
            </> : <p>No pages have moved yet.</p>}
          </div>
          <button type="button" className={`${labSecondary} mt-2 w-full sm:w-auto`} disabled={stage === "done"} onClick={() => setPaging((previous) => {
            if (stage === "open" && previous.last === null) return switchToApp(previous, "Photo editor");
            if (stage === "switch" && previous.last?.from === "App files") return switchToApp(previous, "Text editor");
            return previous;
          })}>{stage === "open" ? "Open Photo editor" : stage === "switch" ? "Switch back to Text editor" : "Text editor restored"}</button>
        </div>
        <LabCheckpoint lab={lab} ready={stage === "done"} notReady="Switch back to Text editor before you explain the delay." nextLabel="Finish lab" question={{
          question: "Why did switching back to Text editor take longer than switching to an app still in RAM?",
          options: ["The CPU's clock slowed down", "The app had to be copied from ROM", "Its page had to be read back from secondary storage"],
          answer: 2,
          hint: "Where was the Text editor page just before you switched back?",
          explanation: "Its page had been moved to the page file. Reading back from secondary storage is slower than using a page already in RAM.",
        }} />
      </div>
    </>
  );
}

export default function MainMemoryLabGame() {
  const lab = useSystemsLab("main-memory", SKILLS);
  const Experiment = [PowerExperiment, CacheExperiment, PagingExperiment][lab.state.index];
  return (
    <SystemsLabFrame lab={lab} label="Memory workbench" title="Main Memory Lab" description="Investigate what stays after power-off, where the CPU finds data, and what happens when RAM fills up." stages={STAGES} glossary={GLOSSARY} finishTitle="Lab complete" finishCopy="You tested what survives without power, followed a cache hit and restored a page from secondary storage. Explain why a page file can help a computer keep working but can’t replace faster RAM." replay="Replay lab">
      {!lab.state.complete && <Experiment lab={lab} />}
    </SystemsLabFrame>
  );
}
