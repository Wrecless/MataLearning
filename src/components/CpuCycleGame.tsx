"use client";

import { useEffect, useReducer, useRef } from "react";
import GlossaryPanel from "./GlossaryPanel";
import {
  CPU_GAME_ID,
  cpuCycleReducer,
  createCpuCycle,
  formatCpuWord,
  getCpuActionLabel,
  getCpuPrompt,
  type CpuCycleState,
  type CpuPreset,
} from "../utils/cpuCycle";
import { recordLearningResult } from "../utils/learningProgress";
import { markGameComplete } from "../utils/progress";

const STAGES = ["fetch", "decode", "execute"] as const;

const GLOSSARY = [
  { term: "Program counter (PC)", definition: "Holds the address of the next instruction to fetch. A jump can replace that address." },
  { term: "Memory address register (MAR)", definition: "Holds the address that the CPU wants to read from or write to." },
  { term: "Memory data register (MDR)", definition: "Holds the instruction or data travelling between the CPU and memory." },
  { term: "Current instruction register (CIR)", definition: "Holds the instruction that the control unit is decoding or executing." },
  { term: "Accumulator (ACC)", definition: "A register that holds a working value or a calculation result." },
  { term: "Arithmetic logic unit (ALU)", definition: "The part of the CPU that carries out arithmetic and logic operations, such as ADD and SUB." },
  { term: "Opcode and operand", definition: "The opcode says what operation to perform. The operand supplies what to use; in this model, it is a memory address." },
];

function RegisterBank({ state }: { state: CpuCycleState }) {
  const registers = [
    ["PC", "Next address", state.pc],
    ["MAR", "Memory address", state.mar],
    ["MDR", "Memory transfer", state.mdr],
    ["CIR", "Current instruction", state.cir],
    ["ACC", "Working value", state.acc],
  ] as const;

  return (
    <section aria-labelledby="cpu-register-heading" className="mt-5">
      <h2 id="cpu-register-heading" className="font-display text-xl font-bold">Live registers</h2>
      <dl className="mt-2 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-accent/25 bg-accent/25 sm:grid-cols-6">
        {registers.map(([name, description, value]) => (
          <div key={name} className={`min-w-0 bg-canvas px-2.5 py-2 sm:col-span-2 lg:col-span-1 ${name === "CIR" ? "text-accent" : "text-foreground"}`}>
            <dt className="font-mono text-sm font-bold">{name}</dt>
            <dd className="mt-0.5 break-words font-mono text-base font-bold tabular-nums">{formatCpuWord(value)}</dd>
            <dd className="mt-0.5 text-xs leading-snug text-muted">{description}</dd>
          </div>
        ))}
        <div className="min-w-0 bg-canvas px-2.5 py-2 sm:col-span-2 lg:col-span-1">
          <dt className="font-mono text-sm font-bold">ALU</dt>
          <dd className="mt-0.5 break-words font-mono text-base font-bold tabular-nums">{state.alu ?? "—"}</dd>
          <dd className="mt-0.5 text-xs leading-snug text-muted">Last calculation</dd>
        </div>
      </dl>
    </section>
  );
}

function MemoryTable({ state }: { state: CpuCycleState }) {
  return (
    <section aria-labelledby="cpu-memory-heading" className="panel min-w-0 p-4 sm:p-5">
      <h2 id="cpu-memory-heading" className="font-display text-xl font-bold">Memory</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">Instructions and data share the same address space.</p>
      <table aria-labelledby="cpu-memory-heading" className="mt-3 w-full border-collapse text-left text-sm">
        <thead className="border-b border-accent/30 text-muted">
          <tr><th scope="col" className="py-1.5 pr-2">Address</th><th scope="col" className="py-1.5 pr-2">Contents</th><th scope="col" className="py-1.5">Pointer</th></tr>
        </thead>
        <tbody className="divide-y divide-accent/15 font-mono tabular-nums">
          {Object.entries(state.memory).map(([address, word]) => {
            const pc = state.pc === Number(address) && state.step !== "halted";
            const mar = state.mar === Number(address);
            return (
              <tr key={address} className={mar ? "bg-accent/10" : undefined}>
                <th scope="row" className="px-1 py-2 font-normal text-muted">{address}</th>
                <td className="py-2 pr-2">{formatCpuWord(word ?? null)}</td>
                <td className="py-2 text-xs font-semibold text-accent">{pc && mar ? "PC, MAR" : pc ? "PC" : mar ? "MAR" : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-5">
        <GlossaryPanel terms={GLOSSARY} />
      </div>
    </section>
  );
}

export default function CpuCycleGame({ preset = "starter" }: { preset?: CpuPreset }) {
  const [state, dispatch] = useReducer(cpuCycleReducer, preset, createCpuCycle);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const lastRecorded = useRef(0);
  const prompt = getCpuPrompt(state);
  const halted = state.step === "halted";
  const { lastResult } = state;

  useEffect(() => {
    if (!lastResult || lastResult.revision <= lastRecorded.current) return;
    lastRecorded.current = lastResult.revision;
    recordLearningResult(CPU_GAME_ID, lastResult.skill, lastResult.outcome);
    if (halted) markGameComplete(CPU_GAME_ID);
    questionHeading.current?.focus();
  }, [lastResult, halted]);

  function reset() {
    dispatch({ type: "reset", preset });
    questionHeading.current?.focus();
  }

  return (
    <section aria-label="CPU cycle game" className="flex min-w-0 flex-col gap-5">
      <header className="panel flex min-w-0 flex-wrap items-end justify-between gap-4 p-4 sm:p-6">
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-tight font-extrabold break-words sm:text-4xl">CPU Fetch–Decode–Execute</h1>
          <p className="mt-2 max-w-[62ch] text-muted">Choose what the CPU does next. Watch where each address, instruction and value goes.</p>
        </div>
        <button type="button" onClick={reset} className="icon-button min-h-11">Reset program</button>
      </header>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <section aria-label="CPU controls" className="panel min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <p className="font-semibold text-foreground">{preset === "stretch" ? "Stretch program" : "Starter program"}</p>
            <p className="tabular-nums text-muted">Instructions executed: {state.executed}</p>
          </div>
          <ol aria-label="Instruction cycle" className="mt-3 grid grid-cols-3 gap-1 border-y border-accent/25 py-1.5 text-center text-sm font-semibold">
            {STAGES.map((stage) => (
              <li key={stage} aria-current={prompt?.stage === stage ? "step" : undefined}
                className={`rounded-sm px-1 py-1.5 capitalize ${prompt?.stage === stage ? "bg-accent/15 text-accent" : "text-muted"}`}>
                {stage}
              </li>
            ))}
          </ol>
          <RegisterBank state={state} />
          <div className="mt-5 border-t border-accent/25 pt-4">
            <h2 ref={questionHeading} tabIndex={-1} className="font-display text-xl font-bold sm:text-2xl">
              {prompt?.question ?? "CPU halted"}
            </h2>
            {prompt && (
              <div role="group" aria-label="Actions" className="mt-3 grid grid-cols-1 gap-2 min-[600px]:grid-cols-3">
                {prompt.choices.map((choice) => (
                  <button key={choice} type="button" className="icon-button min-h-11 min-w-0 justify-start px-3 text-left whitespace-normal"
                    onClick={() => dispatch({ type: "choose", choice, revision: state.revision })}>
                    {getCpuActionLabel(state, choice)}
                  </button>
                ))}
              </div>
            )}
            {prompt && (
              <div className="mt-3">
                <button type="button" aria-controls="cpu-hint" aria-expanded={state.hintOpen}
                  className="icon-button min-h-11" onClick={() => dispatch({ type: "hint", revision: state.revision })}>
                  {state.hintOpen ? "Hide hint" : "Show hint"}
                </button>
                <p id="cpu-hint" hidden={!state.hintOpen} className="mt-2 text-sm leading-relaxed text-warning">{prompt.hint}</p>
              </div>
            )}
            <p role="status" aria-atomic="true" className={`mt-4 border-t border-accent/20 pt-3 text-sm leading-relaxed ${state.feedback?.kind === "error" ? "text-warning" : "text-muted"}`}>
              {state.feedback?.text ?? "Only a correct action changes the CPU state. A dash means a register has no value yet."}
            </p>
            {halted && <button type="button" onClick={reset} className="icon-button mt-3 min-h-11">Run again</button>}
          </div>
        </section>
        <MemoryTable state={state} />
      </div>
    </section>
  );
}
