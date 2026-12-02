"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { bitValues, bitsToDecimal } from "../utils/binary";
import {
  advanceArcade,
  ARCADE_CAPACITY,
  arcadeInterval,
  arcadeLevel,
  checkArcadeRow,
  pauseArcade,
  resumeArcade,
  startArcade,
  type ArcadeState,
  type BinaryArcadePreset,
} from "../utils/binaryArcade";
import { recordLearningResult } from "@/utils/learningProgress";

const blankBits = bitValues.map(() => 0);
const asBinary = (decimal: number) => decimal.toString(2).padStart(bitValues.length, "0");

type Answer = readonly number[] | string;

export default function BinaryArcade({ preset }: { preset?: BinaryArcadePreset }) {
  const [run, setRun] = useState<ArcadeState | null>(null);
  const [clock, setClock] = useState(0);
  const [selectedId, setSelectedId] = useState<number>();
  const [answers, setAnswers] = useState<Partial<Record<number, Answer>>>({});
  const [feedback, setFeedback] = useState({ text: "", error: false });
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const firstBit = useRef<HTMLButtonElement>(null);
  const decimalInput = useRef<HTMLInputElement>(null);
  const focusAnswer = useRef(false);
  const restartButton = useRef<HTMLButtonElement>(null);
  const selected = run?.rows.find(({ id }) => id === selectedId) ?? run?.rows[0];
  const activeId = selected?.id;
  const phase = run?.phase;
  const deadline = run?.phase === "running" ? run.nextArrivalAt : null;

  useEffect(() => {
    if (deadline === null) return;
    const sample = window.setInterval(() => setClock(performance.now()), 250);
    const arrival = window.setTimeout(() => {
      const now = performance.now();
      setClock(now);
      setRun((current) => current ? advanceArcade(current, now) : current);
    }, Math.ceil(Math.max(0, deadline - performance.now())));
    return () => {
      window.clearInterval(sample);
      window.clearTimeout(arrival);
    };
  }, [deadline]);

  useEffect(() => {
    if (phase === "ended") {
      restartButton.current?.focus();
    } else if (focusAnswer.current && phase === "running") {
      focusAnswer.current = false;
      (firstBit.current ?? decimalInput.current ?? queueHeading.current)?.focus();
    }
  }, [activeId, phase]);

  function start() {
    const now = performance.now();
    focusAnswer.current = true;
    // Restarting an active run may keep the same first row ID and phase.
    firstBit.current?.focus();
    setClock(now);
    setSelectedId(undefined);
    setAnswers({});
    setFeedback({ text: "Run started. Clear rows before the queue overflows.", error: false });
    setRun(startArcade(now, Math.floor(Math.random() * 2 ** 32), preset));
  }

  function togglePause() {
    const now = performance.now();
    setClock(now);
    setRun((current) => {
      if (!current) return current;
      return current.phase === "paused" ? resumeArcade(current, now) : pauseArcade(current, now);
    });
  }

  const draft = activeId === undefined ? undefined : answers[activeId];
  const bits = typeof draft === "string" || !draft ? blankBits : draft;
  const decimal = typeof draft === "string" ? draft : "";

  function update(answer: Answer) {
    if (phase !== "running" || activeId === undefined) return;
    setAnswers((current) => ({ ...current, [activeId]: answer }));
    setFeedback((previous) => previous.error ? { text: "", error: false } : previous);
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!run || !selected) return;
    const now = performance.now();
    const answer = selected.direction === "build" ? bits : decimal;
    const { state, outcome } = checkArcadeRow(run, now, selected.id, answer);
    setClock(now);
    setRun(state);
    if (!outcome) return;

    if (outcome === "invalid") {
      setFeedback({ text: "Enter a whole decimal number from 0 to 255.", error: true });
      return;
    }
    const skill = selected.direction === "build" ? "decimal-to-binary" : "binary-to-decimal";
    recordLearningResult("binary", skill, outcome);
    if (outcome === "retry") {
      const text = selected.direction === "build"
        ? `Your bits add up to ${bitsToDecimal(bits)}. Adjust them to match ${selected.decimal}.`
        : "Not quite. Add the place values marked 1, then check the sum again.";
      setFeedback({ text, error: true });
      return;
    }

    focusAnswer.current = true;
    setSelectedId(undefined);
    setAnswers((current) => {
      const remaining = { ...current };
      delete remaining[selected.id];
      return remaining;
    });
    setFeedback({
      text: `Row ${selected.id} cleared: ${asBinary(selected.decimal)} equals ${selected.decimal}.`,
      error: false,
    });
  }

  const difficulty = preset === "starter" ? "Starter" : preset === "stretch" ? "Stretch" : "Standard";
  const seconds = run?.phase === "running" ? Math.ceil(Math.max(0, run.nextArrivalAt - clock) / 1000)
    : run?.phase === "paused" ? Math.ceil(run.remainingMs / 1000) : 0;

  return (
    <section aria-labelledby="binary-arcade-title" className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
        <h2 id="binary-arcade-title" className="font-display text-2xl font-bold text-foreground">Binary Arcade</h2>
        {preset && <p className="text-sm font-semibold text-binary-guide">{difficulty} challenge</p>}
      </div>
      {!run ? (
        <div className="grid gap-4 rounded-sm border border-binary-guide/50 bg-binary-board p-4 text-binary-paper sm:p-6">
          <p className="max-w-prose leading-relaxed">
            Pick any row and convert its number. Switch eight bits to build a decimal target,
            or read the bits and type their decimal value. The run ends if another row arrives
            when all {ARCADE_CAPACITY} slots are full.
          </p>
          <p className="text-sm text-binary-paper/90">
            A new row arrives every {arcadeInterval(preset ?? "standard", 0) / 1000} seconds at Level 1.
            Clear four rows to speed up. You can pause at any time.
          </p>
          <button type="button" className="binary-action justify-self-start" onClick={start}>Start arcade</button>
        </div>
      ) : (
        <>
          <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_185px]">
            <div className="min-w-0 rounded-sm bg-binary-board text-binary-paper">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-binary-guide px-4 py-3 text-binary-ink">
                <h3 ref={queueHeading} tabIndex={-1} className="font-display font-bold">Incoming rows</h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                  <span><span className="font-mono">{run.rows.length} / {ARCADE_CAPACITY}</span> slots filled</span>
                  {phase !== "ended" && (
                    <span>{phase === "paused" ? "Next row paused at" : "Next row in"} <span className="font-mono">{seconds}s</span></span>
                  )}
                </div>
              </div>
              <div className="grid gap-4 p-3 sm:p-4">
                <ol aria-label="Incoming rows" className="grid gap-1.5">
                  {run.rows.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        aria-pressed={activeId === row.id}
                        disabled={phase !== "running"}
                        className="flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-sm border border-binary-guide/50 px-3 py-2 text-left text-sm enabled:hover:border-binary-paper aria-pressed:border-binary-switch aria-pressed:bg-binary-ink aria-pressed:text-binary-switch"
                        onClick={() => {
                          if (row.id === activeId) (firstBit.current ?? decimalInput.current)?.focus();
                          else {
                            focusAnswer.current = true;
                            setSelectedId(row.id);
                            setFeedback({ text: "", error: false });
                          }
                        }}
                      >
                        <span>Row {row.id}: {row.direction === "build" ? "Build binary" : "Read binary"}</span>
                        <strong className="font-mono">{row.direction === "build" ? row.decimal : asBinary(row.decimal)}</strong>
                      </button>
                    </li>
                  ))}
                </ol>
                {phase === "ended" ? (
                  <p className="border-t border-binary-guide/40 pt-3">Restart to play again, or choose Practice for untimed conversions.</p>
                ) : selected ? (
                  <form onSubmit={check}>
                    <fieldset disabled={phase !== "running"} className="min-w-0">
                      <legend className="mb-3 font-display font-bold">
                        {selected.direction === "build" ? "Switch the bits" : "Read the bits"}
                      </legend>
                      <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                        {bitValues.map((value, index) => (
                          <div key={value} className="min-w-0 text-center">
                            <div className="mb-1 font-mono text-sm text-binary-paper/90">{value}</div>
                            {selected.direction === "build" ? (
                              <button
                                type="button"
                                ref={index === 0 ? firstBit : undefined}
                                aria-label={`Bit ${value}`}
                                aria-pressed={Boolean(bits[index])}
                                className={`binary-bit ${bits[index] ? "binary-bit-on" : ""}`}
                                onClick={() => update(bits.map((bit, bitIndex) => bitIndex === index ? 1 - bit : bit))}
                              >
                                {bits[index]}
                              </button>
                            ) : (
                              <span className="grid min-h-14 place-items-center rounded-sm border border-binary-guide/50 bg-binary-ink font-mono text-2xl font-bold">
                                {asBinary(selected.decimal)[index]}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap items-end gap-3">
                        {selected.direction === "build" ? (
                          <div className="mr-auto">
                            <div className="text-sm">Target decimal</div>
                            <strong className="mt-1 inline-block rounded-sm bg-binary-paper px-3 py-1 font-mono text-2xl text-binary-ink">{selected.decimal}</strong>
                            <p className="mt-1 text-sm text-binary-paper/90">Current total: {bitsToDecimal(bits)}</p>
                          </div>
                        ) : (
                          <label className="mr-auto block text-sm">
                            Decimal answer
                            <input
                              ref={decimalInput}
                              inputMode="numeric"
                              autoComplete="off"
                              spellCheck={false}
                              value={decimal}
                              onChange={(event) => update(event.target.value)}
                              className="mt-1 block min-h-11 w-36 max-w-full rounded-sm bg-binary-paper px-3 font-mono text-lg text-binary-ink caret-binary-board"
                            />
                          </label>
                        )}
                        <button type="submit" className="binary-action disabled:opacity-60">Check answer</button>
                      </div>
                    </fieldset>
                  </form>
                ) : (
                  <p className="py-2">Queue clear. The next row is on its way.</p>
                )}
              </div>
            </div>
            <aside className="flex min-w-0 flex-col rounded-sm bg-binary-board text-binary-paper" aria-label="Arcade score">
              <dl className="grid grid-cols-3 gap-px bg-binary-paper/20 xl:grid-cols-1">
                <ArcadeMetric label="Score" value={run.score} />
                <ArcadeMetric label="Level" value={arcadeLevel(run.cleared)} />
                <ArcadeMetric label="Cleared" value={run.cleared} />
              </dl>
              <div className="flex flex-1 flex-wrap content-end gap-2 p-3 xl:flex-col xl:justify-end">
                {phase !== "ended" && (
                  <>
                    <button type="button" className="binary-action" onClick={togglePause}>
                      {phase === "paused" ? "Resume" : "Pause"}
                    </button>
                  </>
                )}
                <button ref={restartButton} type="button" className="binary-action" onClick={start}>Restart</button>
              </div>
            </aside>
          </div>
          <p role="status" className={`rounded-sm border bg-binary-board px-4 py-3 text-sm text-binary-paper ${feedback.error || phase === "ended" ? "border-binary-switch" : "border-binary-guide/40"}`}>
            {phase === "ended"
              ? `Game over. The queue overflowed. You cleared ${run.cleared} ${run.cleared === 1 ? "row" : "rows"} and scored ${run.score}.`
              : phase === "paused" ? "Paused. Resume when you’re ready."
                : feedback.text || "Choose a row and check your conversion."}
          </p>
        </>
      )}
    </section>
  );
}

function ArcadeMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-1 bg-binary-score px-3 py-2 text-binary-ink xl:flex-row xl:items-center">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="font-mono text-xl font-bold">{value}</dd>
    </div>
  );
}
