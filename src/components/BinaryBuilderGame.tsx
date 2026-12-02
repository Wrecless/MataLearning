"use client";

import type {
  MessageTone,
  MetricProps,
  StatusMessageProps,
} from "../types/game";

import { useState } from "react";
import { recordLearningResult } from "@/utils/learningProgress";
import {
  bitValues,
  bitsToDecimal,
  CHALLENGES_PER_LEVEL,
  makeBinaryTarget,
} from "../utils/binary";
import type { BinaryArcadePreset } from "../utils/binaryArcade";
import BinaryArcade from "./BinaryArcade";
import GlossaryPanel from "./GlossaryPanel";

import { markGameComplete } from "../utils/progress";

const GLOSSARY_TERMS = [
  {
    term: "Bit",
    definition:
      "A single 0 or 1 - one place-value column that is either switched on or off.",
  },
  {
    term: "Place value",
    definition:
      "The decimal amount a bit is worth when it is switched on, such as 8, 4, 2, or 1.",
  },
  {
    term: "Binary",
    definition: "Counting using only 0s and 1s instead of the usual 10 digits.",
  },
];

export default function BinaryBuilderGame({ preset }: { preset?: BinaryArcadePreset }) {
  return <BinaryBuilderSession key={preset ?? "practice"} preset={preset} />;
}

function BinaryBuilderSession({ preset }: { preset?: BinaryArcadePreset }) {
  const [mode, setMode] = useState<"practice" | "arcade">(preset ? "arcade" : "practice");
  const [hadHelp, setHadHelp] = useState(false);
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [linesLeft, setLinesLeft] = useState(CHALLENGES_PER_LEVEL);
  const [target, setTarget] = useState(() => makeBinaryTarget(1));
  const [bits, setBits] = useState<number[]>(() =>
    Array<number>(bitValues.length).fill(0),
  );
  const [message, setMessage] = useState(
    "Build the target number by switching place values on or off.",
  );
  const [tone, setTone] = useState<MessageTone>("neutral");
  const [cleared, setCleared] = useState<{ binary: string; decimal: number }[]>(
    [],
  );

  const total = bitsToDecimal(bits);
  const binaryString = bits.join("");
  const targetBits = target.toString(2).padStart(8, "0").split("").map(Number);
  const correct = total === target;

  function toggleBit(index: number) {
    setBits((current) =>
      current.map((bit, bitIndex) => (bitIndex === index ? 1 - bit : bit)),
    );
    setTone("neutral");
    setMessage(
      "Keep building. Your live decimal total updates as each bit changes.",
    );
  }

  function checkAnswer() {
    recordLearningResult("binary", "decimal-to-binary", !correct ? "retry" : hadHelp ? "assisted" : "independent");
    if (!correct) {
      setHadHelp(true);
      setTone("error");
      setMessage(
        `Not quite. Your bits make ${total}, but the target is ${target}.`,
      );
      return;
    }

    const nextLinesLeft = linesLeft - 1;
    const levelComplete = nextLinesLeft <= 0;
    const nextLevel = levelComplete ? level + 1 : level;

    if (levelComplete) {
      markGameComplete("binary");
    }

    setCleared((current) => [
      ...current.slice(-2),
      { binary: binaryString, decimal: target },
    ]);
    setScore((current) => current + level * 10);
    setLevel(nextLevel);
    setLinesLeft(levelComplete ? CHALLENGES_PER_LEVEL : nextLinesLeft);
    setTarget(makeBinaryTarget(nextLevel));
    setBits(Array<number>(bitValues.length).fill(0));
    setHadHelp(false);
    setTone(levelComplete ? "success" : "neutral");
    setMessage(
      levelComplete
        ? `Level ${level} complete. Level ${nextLevel} unlocks larger targets.`
        : "Correct. A new target is ready.",
    );
  }

  function useHint() {
    setHadHelp(true);
    setBits(targetBits);
    setTone("hint");
    setMessage(
      `Hint loaded: ${target} in 8-bit binary is ${targetBits.join("")}.`,
    );
  }

  function resetBinaryGame() {
    setHadHelp(false);
    setLevel(1);
    setScore(0);
    setCleared([]);
    setLinesLeft(CHALLENGES_PER_LEVEL);
    setTarget(makeBinaryTarget(1));
    setBits(Array<number>(bitValues.length).fill(0));
    setTone("neutral");
    setMessage(
      "Fresh binary challenge. Switch on the columns that add up to the target.",
    );
  }

  return (
    <section
      className="binary-game flex min-w-0 flex-col gap-5 selection:bg-binary-switch selection:text-binary-ink"
      aria-label="Binary builder game"
    >
      <header>
        <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
          Binary Builder
        </h1>
        <p className="mt-2 max-w-prose leading-relaxed text-muted">
          {mode === "practice"
            ? "Switch the bits to match the decimal on the right. Clear eight lines to reach the next level — no timer, just practice."
            : "Convert in both directions and keep the queue from filling up."}
        </p>
      </header>
      <div role="group" aria-label="Binary Builder mode" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={mode === "practice"} onClick={() => setMode("practice")}
          className="min-h-11 rounded-sm border border-binary-guide/60 px-4 text-sm font-semibold text-foreground aria-pressed:border-binary-guide aria-pressed:bg-binary-guide aria-pressed:text-binary-ink">
          Practice
        </button>
        <button type="button" aria-pressed={mode === "arcade"} onClick={() => setMode("arcade")}
          className="min-h-11 rounded-sm border border-binary-guide/60 px-4 text-sm font-semibold text-foreground aria-pressed:border-binary-guide aria-pressed:bg-binary-guide aria-pressed:text-binary-ink">
          Arcade
        </button>
      </div>
      {mode === "arcade" ? <BinaryArcade preset={preset} /> : <>
      <div className="grid min-w-0 items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_180px]">
        <section
          aria-label="Binary playfield"
          className="min-w-0 overflow-clip rounded-sm bg-binary-board text-binary-paper"
        >
          <PlaceValueGuide position="Top" />
          <div className="relative flex min-h-[420px] flex-col justify-end gap-4 py-5">
            <div
              aria-hidden="true"
              className="binary-equation pointer-events-none absolute inset-0 hidden sm:grid"
            >
              <div className="grid grid-cols-8 gap-1.5">
                {bitValues.map((value) => (
                  <div
                    key={value}
                    className="border-x border-binary-paper/10"
                  />
                ))}
              </div>
            </div>
            {cleared.length ? (
              <ol
                aria-label="Cleared lines"
                className="relative mt-auto grid gap-3"
              >
                {cleared.map((line, index) => (
                  <li
                    key={index}
                    aria-label={`${line.binary} = ${line.decimal}`}
                    className="binary-equation flex min-h-11 items-center justify-between font-mono text-binary-paper sm:grid"
                  >
                    <span className="sm:hidden">{line.binary}</span>
                    <div
                      aria-hidden="true"
                      className="hidden grid-cols-8 gap-1.5 sm:grid"
                    >
                      {[...line.binary].map((bit, i) => (
                        <span
                          key={i}
                          className="grid min-h-11 place-items-center rounded-sm border border-binary-paper/35 bg-binary-paper/10 text-lg"
                        >
                          {bit}
                        </span>
                      ))}
                    </div>
                    <span aria-hidden="true" className="text-center">
                      =
                    </span>
                    <span className="min-w-18 text-center text-xl">
                      {line.decimal}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="relative flex flex-1 items-center justify-center px-5 py-10 text-center">
                <p className="max-w-xs text-base leading-relaxed text-binary-paper/85">
                  Each 1 adds its column value.
                  <br />
                  The decimal box is your target.
                </p>
              </div>
            )}
            <div
              className="binary-equation relative grid items-center gap-y-4"
              aria-label="Current binary line"
            >
              <div
                className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
                aria-label="Binary place values"
              >
                {bitValues.map((value, index) => (
                  <div key={value} className="min-w-0 text-center">
                    <span
                      aria-hidden="true"
                      className="mb-1.5 block font-mono text-sm text-binary-paper sm:hidden"
                    >
                      {value}
                    </span>
                    <button
                      type="button"
                      className={`binary-bit ${bits[index] ? "binary-bit-on" : ""}`}
                      onClick={() => toggleBit(index)}
                      aria-label={`Bit ${value}`}
                      aria-pressed={Boolean(bits[index])}
                    >
                      {bits[index]}
                    </button>
                  </div>
                ))}
              </div>
              <span
                aria-hidden="true"
                className="hidden text-center text-2xl font-bold text-binary-guide sm:block"
              >
                =
              </span>
              <div className="flex items-center justify-between gap-3 sm:block">
                <span className="text-sm text-binary-paper sm:sr-only">
                  Target decimal
                </span>
                <strong
                  className="flex min-h-14 min-w-18 items-center justify-center rounded-sm bg-binary-paper px-2 font-mono text-3xl font-medium text-binary-board sm:min-w-0"
                  id="binary-target"
                >
                  {target}
                </strong>
              </div>
            </div>
          </div>
          <PlaceValueGuide position="Bottom" />
          <div className="grid grid-cols-1 gap-4 bg-binary-ink px-4 py-4 sm:grid-cols-2">
            <BinaryMetric label="Your binary" value={binaryString} />
            <BinaryMetric label="Current total" value={total} />
          </div>
        </section>
        <aside
          className="flex min-w-0 flex-col rounded-sm bg-binary-board text-binary-paper"
          aria-label="Binary game score"
        >
          <div className="grid grid-cols-3 gap-px bg-binary-paper/20 xl:grid-cols-1">
            <ScoreRow label="Score" value={score} />
            <ScoreRow label="Level" value={level} />
            <ScoreRow label="Lines left" value={linesLeft} />
          </div>
          <div className="flex flex-1 flex-col justify-end gap-2 p-3">
            <button
              type="button"
              className="binary-action"
              onClick={checkAnswer}
            >
              Check
            </button>
            <button
              type="button"
              className="binary-action"
              onClick={useHint}
              title="Show hint"
            >
              Hint
            </button>
            <button
              type="button"
              className="binary-action"
              onClick={resetBinaryGame}
              title="Reset"
            >
              Reset
            </button>
          </div>
        </aside>
      </div>
      <StatusMessage tone={tone}>{message}</StatusMessage>
      <div className="grid min-w-0 gap-5 border-t border-accent/20 pt-5 md:grid-cols-2">
        <section aria-label="How to play Binary Builder">
          <h2 className="font-display text-xl font-bold text-foreground">
            Read, switch, clear
          </h2>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted">
            Read the target decimal. Switch on the biggest place value you need,
            then add smaller values until your current total matches. Press
            Check to clear the line. Hint fills in the bits when you need a
            worked example.
          </p>
        </section>
        <GlossaryPanel terms={GLOSSARY_TERMS} />
      </div>
      </>}
    </section>
  );
}

function PlaceValueGuide({ position }: { position: "Top" | "Bottom" }) {
  return (
    <div
      role="group"
      aria-label={`${position} place-value guide`}
      className="binary-equation hidden min-h-11 items-center bg-binary-guide py-2 font-mono text-sm font-bold text-binary-ink sm:grid"
    >
      <div className="grid grid-cols-8 gap-1.5 text-center">
        {bitValues.map((value) => (
          <span key={value}>{value}</span>
        ))}
      </div>
      <span aria-hidden="true" />
      <span className="text-center font-sans text-xs">Decimal</span>
    </div>
  );
}
function BinaryMetric({ label, value }: MetricProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="text-sm text-binary-paper/80">{label}</span>
      <strong className="font-mono text-xl font-bold text-binary-paper">
        {value}
      </strong>
    </div>
  );
}
function ScoreRow({ label, value }: MetricProps) {
  return (
    <div className="flex min-w-0 flex-col justify-between gap-2 bg-binary-score px-3 py-3 text-binary-ink sm:flex-row sm:items-center">
      <span className="text-sm font-semibold">{label}</span>
      <strong className="font-mono text-2xl font-bold">{value}</strong>
    </div>
  );
}
function StatusMessage({ children, tone }: StatusMessageProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-sm border bg-binary-board px-4 py-3 text-sm leading-relaxed text-binary-paper ${tone === "error" || tone === "hint" ? "border-binary-switch" : tone === "success" ? "border-binary-score" : "border-binary-guide/40"}`}
    >
      {children}
    </div>
  );
}
