"use client";

import { useEffect, useRef, useState } from "react";
import GateSymbol from "./GateSymbol";
import GlossaryPanel from "./GlossaryPanel";
import PageHeading from "./PageHeading";
import { recordLearningResult } from "../utils/learningProgress";
import {
  CIRCUIT_PRESETS,
  GATE_OUTPUTS,
  checkCircuit,
  inputRows,
  wireSources,
  type CircuitBuild,
  type CircuitCheck,
  type CircuitPreset,
  type GateOutput,
  type WireSource,
} from "../utils/logicCircuitBuilder";
import type { Gate } from "../utils/logicGates";
import { markGameComplete } from "../utils/progress";

const GAME_ID = "circuit-builder";
const GLOSSARY = [
  { term: "Truth table", definition: "A list of every possible input combination and its output." },
  { term: "Input pin", definition: "A connection where a gate receives a signal. NOT has one input; the other gates in this lab have two." },
  { term: "Wire", definition: "A connection that carries a bit (0 or 1) from a circuit input or a gate output into another pin." },
  { term: "Equivalent circuits", definition: "Different arrangements of gates and wires that produce the same output for every input combination." },
];
const SELECT = "block min-h-11 w-full min-w-0 rounded-lg border border-accent/35 bg-canvas px-2 py-2 text-sm text-foreground [color-scheme:dark] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-65";

function sourceName(source: WireSource) {
  return source.startsWith("G") ? `Gate ${source.slice(1)} output` : `Input ${source}`;
}

function emptyBuild(slots: number): CircuitBuild {
  return { gates: Array.from({ length: slots }, () => ({ gate: null, a: null, b: null })), output: null };
}

interface Session {
  index: number;
  build: CircuitBuild;
  result: CircuitCheck | null;
  hintOpen: boolean;
  assisted: boolean;
}

function newMission(index: number, slots: number): Session {
  return { index, build: emptyBuild(slots), result: null, hintOpen: false, assisted: false };
}

export default function LogicCircuitBuilderGame({ preset = "starter" }: { preset?: CircuitPreset }) {
  return <CircuitWorkbench key={preset} preset={preset} />;
}

function CircuitWorkbench({ preset }: { preset: CircuitPreset }) {
  const missions = CIRCUIT_PRESETS[preset];
  const [session, setSession] = useState(() => newMission(0, missions[0].slots));
  const { index, build, result, hintOpen, assisted } = session;
  const mission = missions[index];
  const presetName = preset === "stretch" ? "Stretch" : "Starter";
  const rows = inputRows(mission);
  const outputs = result && result.kind !== "incomplete" ? result.outputs : null;
  const locked = result?.kind === "match";
  const complete = locked && index === missions.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  const shouldFocus = useRef(false);
  const reported = useRef<CircuitCheck | null>(null);

  useEffect(() => {
    if (!result || result.kind === "incomplete" || reported.current === result) return;
    reported.current = result;
    recordLearningResult(GAME_ID, mission.id, result.kind === "mismatch" ? "retry" : assisted ? "assisted" : "independent");
    if (complete) markGameComplete(GAME_ID);
  }, [result, mission.id, assisted, complete]);

  useEffect(() => {
    if (!shouldFocus.current) return;
    shouldFocus.current = false;
    heading.current?.focus();
  }, [session]);

  function edit(update: (build: CircuitBuild) => CircuitBuild) {
    setSession((current) => current.index === index && current.result?.kind !== "match"
      ? { ...current, build: update(current.build), result: null }
      : current);
  }

  function editSlot(slot: number, update: Partial<CircuitBuild["gates"][number]>) {
    edit((current) => ({
      ...current,
      gates: current.gates.map((gate, i) => i === slot ? { ...gate, ...update } : gate),
    }));
  }

  function check() {
    setSession((current) => {
      if (current.index !== index || current.result) return current;
      const result = checkCircuit(mission, current.build);
      return { ...current, result, assisted: current.assisted || result.kind === "mismatch" };
    });
  }

  function next() {
    if (!locked || complete) return;
    shouldFocus.current = true;
    setSession((current) => current.index === index && current.result?.kind === "match"
      ? newMission(index + 1, missions[index + 1].slots)
      : current);
  }

  function reset() {
    shouldFocus.current = true;
    setSession(newMission(0, missions[0].slots));
  }

  let feedback = "Check your circuit to see whether it matches every row.";
  if (result?.kind === "incomplete") feedback = result.message;
  if (result?.kind === "mismatch") {
    const inputs = Object.entries(result.row).map(([name, value]) => `${name} = ${value}`).join(", ");
    feedback = `${inputs}: expected ${result.expected}, got ${result.actual}. Adjust a gate or wire, then check again.`;
  }
  if (locked) feedback = `Matches all ${rows.length} rows. ${complete ? `Both ${presetName} challenges complete.` : "Try the next challenge when you’re ready."}`;

  return (
    <section aria-label="Logic Circuit Builder game" className="flex min-w-0 flex-col gap-5">
      <PageHeading
        label="game://logic/circuit-builder"
        title="Logic Circuit Builder"
        description="Choose gates and wire them together to build a circuit that matches a target truth table."
        actions={<button type="button" className="icon-button" onClick={reset}>Reset lesson</button>}
      />
      <section aria-label="Circuit workbench" className="panel grid min-w-0 grid-cols-1 items-start gap-5 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_16rem] xl:grid-rows-[auto_1fr]">
        <header className="min-w-0">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
            <p>{presetName} · Challenge {index + 1} / {missions.length}</p>
            <p>Solved {index + (locked ? 1 : 0)} / {missions.length}</p>
          </div>
          <h2 ref={heading} tabIndex={-1} className="mt-4 font-display text-2xl font-bold text-foreground sm:text-3xl">{mission.title}</h2>
          <p className="mt-2 max-w-[62ch] leading-relaxed text-muted">{mission.task}</p>
        </header>
        <div className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <table className="w-full table-fixed border-collapse text-center text-sm">
            <caption className="mb-3 text-left font-display text-xl font-bold text-foreground">Target truth table</caption>
            <thead className="text-muted">
              <tr className="border-b border-accent/35">
                {mission.inputs.map((input) => <th key={input} scope="col" className="py-2">{input}</th>)}
                <th scope="col" className="w-15 py-2 text-accent">Target Y</th>
                <th scope="col" className="w-15 py-2">Your Y</th>
              </tr>
            </thead>
            <tbody className="font-mono text-foreground">
              {rows.map((row, i) => {
                const mismatch = outputs !== null && outputs[i] !== mission.target[i];
                return (
                  <tr key={i} className={`border-b border-accent/15 ${mismatch ? "bg-warning/10" : ""}`}>
                    {mission.inputs.map((input) => <td key={input} className="py-2">{row[input]}</td>)}
                    <td className="py-2 font-bold text-accent">{mission.target[i]}</td>
                    <td className={mismatch ? "font-bold text-warning" : "text-muted"}>
                      {outputs?.[i] ?? <><span aria-hidden="true">—</span><span className="sr-only">Not checked</span></>}
                      {mismatch && <span className="sr-only"> (does not match)</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-2">
          <div className="rounded-lg border border-accent/20 bg-canvas px-3 sm:px-4">
            <p className="border-b border-accent/20 py-3 text-sm leading-relaxed text-muted">
              Gates can take signals from {mission.inputs.join(", ")} or from a gate above them. Connect the result to output Y.
            </p>
            <fieldset disabled={locked} className="min-w-0">
              <legend className="sr-only">Build your circuit</legend>
              {build.gates.map(({ gate, a, b }, slot) => (
                <fieldset key={slot} className="min-w-0 border-b border-accent/20 pb-4">
                  <legend className="pt-3 text-sm font-semibold text-accent">Gate {slot + 1}</legend>
                  <div className="grid min-w-0 gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,8rem)]">
                    <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
                      <label className="min-w-0 text-sm text-muted">
                        <span aria-hidden="true">Gate type</span>
                        <select aria-label={`Gate ${slot + 1} type`} value={gate ?? ""} className={SELECT} onChange={(event) => {
                          const type = (event.target.value || null) as Gate | null;
                          editSlot(slot, type === null ? { gate: null, a: null, b: null } : type === "NOT" ? { gate: type, b: null } : { gate: type });
                        }}>
                          <option value="">Choose a gate</option>
                          {mission.palette.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                      </label>
                      <div className="grid min-w-0 gap-3">
                        {(gate === "NOT" ? ["a"] as const : ["a", "b"] as const).map((pin, pinIndex) => (
                          <label key={pin} className="min-w-0 text-sm text-muted">
                            <span aria-hidden="true">Input {pinIndex + 1} source</span>
                            <select aria-label={`Gate ${slot + 1} input ${pinIndex + 1}`} disabled={!gate} value={(pin === "a" ? a : b) ?? ""} className={SELECT} onChange={(event) => editSlot(slot, { [pin]: (event.target.value || null) as WireSource | null })}>
                              <option value="">Not connected</option>
                              {wireSources(mission, slot).map((source) => <option key={source} value={source}>{sourceName(source)}</option>)}
                            </select>
                          </label>
                        ))}
                      </div>
                    </div>
                    {gate && <div className="w-full max-w-28 self-center justify-self-center"><GateSymbol gate={gate} /></div>}
                  </div>
                </fieldset>
              ))}
              <label className="block max-w-60 py-4 text-sm font-semibold text-accent">
                <span aria-hidden="true">Output Y source</span>
                <select aria-label="Output Y source" className={SELECT} value={build.output ?? ""} onChange={(event) => {
                  const output = (event.target.value || null) as GateOutput | null;
                  edit((current) => ({ ...current, output }));
                }}>
                  <option value="">Not connected</option>
                  {GATE_OUTPUTS.slice(0, mission.slots).map((source) => <option key={source} value={source}>{sourceName(source)}</option>)}
                </select>
              </label>
            </fieldset>
          </div>
          <p role="status" aria-atomic="true" className={`mt-4 rounded-lg border p-3 text-sm leading-relaxed ${locked ? "border-accent/45 bg-accent/10 text-foreground" : result ? "border-warning/55 bg-warning/10 text-warning" : "border-accent/20 text-muted"}`}>{feedback}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" onClick={check} disabled={locked} className="icon-button border-accent/50 bg-accent/15 disabled:opacity-60">Check circuit</button>
            {complete ? <button type="button" onClick={reset} className="icon-button">Play again</button> : (
              <button type="button" onClick={next} disabled={!locked} className="icon-button disabled:opacity-50">Next challenge</button>
            )}
            <button type="button" aria-expanded={hintOpen} aria-controls="circuit-builder-hint" className="icon-button" disabled={locked} onClick={() => {
              setSession((current) => current.index === index && current.result?.kind !== "match"
                ? { ...current, hintOpen: !current.hintOpen, assisted: true }
                : current);
            }}>{hintOpen ? "Hide hint" : "Show hint"}</button>
          </div>
          <p id="circuit-builder-hint" hidden={!hintOpen} className="mt-3 text-sm leading-relaxed text-warning">{mission.hint}</p>
        </div>
        <div className="min-w-0 xl:col-span-2 [&_summary]:min-h-11 [&_summary]:normal-case [&_summary]:tracking-normal">
          <GlossaryPanel terms={GLOSSARY} />
        </div>
      </section>
    </section>
  );
}
