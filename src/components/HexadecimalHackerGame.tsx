"use client";

import { useEffect, useId, useReducer, useRef, useSyncExternalStore } from "react";
import type { ChallengePreset } from "../utils/challengeLinks";
import {
  HEX_CHALLENGES,
  hexadecimalReducer,
  INITIAL_HEX_STATE,
  type NumberBase,
} from "../utils/hexadecimal";
import { recordLearningResult } from "../utils/learningProgress";
import { markGameComplete } from "../utils/progress";
import GlossaryPanel from "./GlossaryPanel";

const GAME_ID = "hex";
const subscribeToHydration = () => () => undefined;
const getHydratedSnapshot = () => true;
const getServerSnapshot = () => false;
const baseNames = { decimal: "Decimal", binary: "Binary", hexadecimal: "Hexadecimal" };
const inputGuide: Record<NumberBase, string> = {
  binary: "Use 0 and 1. Enter the digits without spaces.",
  decimal: "Use 0–9. Enter a whole number.",
  hexadecimal: "Use 0–9 and A–F. Lowercase letters and a 0x prefix are fine.",
};
const digitReference = [
  ["A", 10, "1010"],
  ["B", 11, "1011"],
  ["C", 12, "1100"],
  ["D", 13, "1101"],
  ["E", 14, "1110"],
  ["F", 15, "1111"],
] as const;
const channels = ["Red", "Green", "Blue"] as const;
const glossary = [
  { term: "Base", definition: "The number of possible digits in a number system. Binary uses base 2, decimal uses base 10 and hexadecimal uses base 16." },
  { term: "Nibble", definition: "Four binary bits. A nibble can represent 0 to 15, so it fits in one hex digit." },
  { term: "RGB", definition: "Red, green and blue. In a six-digit hex colour code each channel occupies two digits and ranges from 00 to FF (0 to 255 in decimal)." },
];

const secondaryButton = "min-h-11 rounded-lg border border-accent/25 px-3.5 text-sm font-semibold text-foreground enabled:hover:border-accent/60 disabled:opacity-50";
const primaryButton = "min-h-11 rounded-lg border border-accent bg-accent px-3.5 text-sm font-bold text-canvas enabled:hover:bg-foreground disabled:opacity-45";

export default function HexadecimalHackerGame({ preset }: { preset?: ChallengePreset }) {
  const set = preset === "stretch" ? "stretch" : "starter";
  return <HexadecimalSession key={set} preset={set} />;
}

function HexadecimalSession({ preset }: { preset: ChallengePreset }) {
  const questions = HEX_CHALLENGES[preset];
  const [state, dispatch] = useReducer(
    (current: typeof INITIAL_HEX_STATE, action: Parameters<typeof hexadecimalReducer>[2]) =>
      hexadecimalReducer(questions, current, action),
    INITIAL_HEX_STATE,
  );
  const hydrated = useSyncExternalStore(subscribeToHydration, getHydratedSnapshot, getServerSnapshot);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const advanceRef = useRef<HTMLButtonElement>(null);
  const focusHeading = useRef(false);
  const inputId = useId();
  const guideId = useId();
  const hintId = useId();
  const feedbackId = useId();
  const { index, phase, result } = state;
  const question = questions[index];
  const complete = phase === "complete";
  const locked = phase === "correct" || complete;
  const solved = index + Number(locked);
  const wrong = phase === "incorrect" || state.notice !== null;
  const title = question.kind === "conversion"
    ? `Convert ${question.from} to ${question.to}`
    : "Match the RGB colour";
  const guidance = question.kind === "conversion"
    ? inputGuide[question.to]
    : "Match the hex pairs to decimal values in red, green, blue order.";

  useEffect(() => {
    if (result) recordLearningResult(GAME_ID, result.skill, result.outcome);
    if (complete) markGameComplete(GAME_ID);
  }, [complete, result]);

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      titleRef.current?.focus();
    } else if (locked) {
      advanceRef.current?.focus({ preventScroll: true });
    }
  }, [locked, state]);

  function reset() {
    if (state === INITIAL_HEX_STATE) {
      titleRef.current?.focus();
      return;
    }
    focusHeading.current = true;
    dispatch({ type: "reset" });
  }

  function next() {
    if (phase !== "correct") return;
    focusHeading.current = true;
    dispatch({ type: "next", index });
  }

  return (
    <section aria-label="Hexadecimal Hacker game" className="grid min-w-0 gap-5">
      <header className="panel flex min-w-0 flex-wrap items-start justify-between gap-4 p-4 sm:p-6">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Hexadecimal Hacker</h1>
          <p className="mt-2 max-w-prose leading-relaxed text-muted">
            Convert between decimal, binary and hexadecimal, then use hex values to match a colour.
          </p>
        </div>
        <button type="button" disabled={!hydrated} onClick={reset} className={secondaryButton}>Reset</button>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(270px,320px)]">
        <section aria-label="Current challenge" className="panel min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted tabular-nums">
            <p>Challenge {index + 1} / {questions.length}</p>
            <p>Solved {solved} / {questions.length}</p>
          </div>
          <div aria-hidden="true" className="mt-2 flex gap-1">
            {questions.map(({ skill }, i) => (
              <span key={skill} className={`h-1 flex-1 rounded-full ${i < solved ? "bg-accent" : i === index ? "bg-foreground/60" : "bg-accent/15"}`} />
            ))}
          </div>
          <h2 ref={titleRef} tabIndex={-1} className="mt-6 font-display text-2xl font-bold text-foreground sm:text-3xl">
            {title}
          </h2>
          <p id={guideId} className="mt-2 leading-relaxed text-muted">{guidance}</p>

          <div className="my-5 flex min-w-0 flex-wrap items-stretch gap-4 border-y border-accent/20 py-4 sm:py-5">
            <div className="min-w-0">
              <p className="text-sm text-muted">{question.kind === "conversion" ? baseNames[question.from] : "Hex colour code"}</p>
              <code className="block break-all text-3xl font-semibold tracking-tight text-accent sm:text-4xl">{question.source}</code>
            </div>
            {question.kind === "colour" && (
              <span aria-hidden="true" className="min-h-12 min-w-16 flex-1 rounded-md" style={{ backgroundColor: question.source }} />
            )}
          </div>

          <form onSubmit={(event) => { event.preventDefault(); dispatch({ type: "check", index }); }}>
            <fieldset disabled={!hydrated || locked} className="min-w-0">
              <legend className={question.kind === "conversion" ? "sr-only" : "font-semibold text-foreground"}>
                {question.kind === "conversion" ? "Write a conversion" : "Choose a decimal RGB match"}
              </legend>
              {question.kind === "conversion" ? (
                <>
                  <label htmlFor={inputId} className="block font-semibold text-foreground">Your {question.to} answer</label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode={question.to === "hexadecimal" ? "text" : "numeric"}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    maxLength={64}
                    aria-invalid={wrong && state.notice !== "empty"}
                    aria-describedby={`${guideId} ${feedbackId}`}
                    value={state.answer}
                    onChange={(event) => dispatch({ type: "edit", index, answer: event.target.value })}
                    className="mt-2 min-h-12 w-full max-w-sm rounded-lg border border-accent/40 bg-canvas px-3 font-mono text-xl text-foreground caret-accent selection:bg-accent selection:text-canvas"
                  />
                </>
              ) : (
                <div className="mt-2 grid gap-2 sm:max-w-sm">
                  {question.choices.map((values) => {
                    const answer = values.join(",");
                    const selected = answer === state.answer;
                    return (
                      <button
                        key={answer}
                        type="button"
                        aria-pressed={selected}
                        className={`grid min-h-12 grid-cols-3 gap-2 rounded-lg border px-3 text-left text-sm ${selected ? "border-accent bg-accent/15 text-foreground" : "border-accent/25 bg-canvas text-muted enabled:hover:border-accent/60"}`}
                        onClick={() => dispatch({ type: "edit", index, answer })}
                      >
                        {channels.map((channel, i) => (
                          <span key={channel} className="flex flex-wrap items-center gap-x-1.5">
                            {channel} <strong className="font-mono text-base text-foreground">{values[i]}</strong>
                          </span>
                        ))}
                      </button>
                    );
                  })}
                </div>
              )}
            </fieldset>

            <div
              id={feedbackId}
              role="status"
              aria-label="Answer feedback"
              aria-atomic="true"
              className={`mt-4 text-sm leading-relaxed ${wrong ? "text-warning" : "text-muted"}`}
            >
              {locked ? (
                <>
                  <p><strong className="text-accent">Correct.</strong> {question.explanation}</p>
                  {complete && <p className="mt-2 font-semibold text-foreground">All {questions.length} challenges complete. You converted numbers and matched an RGB colour.</p>}
                </>
              ) : state.notice === "empty" ? (
                <p>{question.kind === "conversion" ? "Enter an answer before checking." : "Choose an RGB match before checking."}</p>
              ) : state.notice === "invalid" ? (
                <p>{guidance}</p>
              ) : phase === "incorrect" ? (
                <p>Not quite. {question.kind === "conversion" ? "Check your place values" : "Check each pair in red, green, blue order"}, or show the hint and try again.</p>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" disabled={!hydrated || locked} className={primaryButton}>Check answer</button>
              {complete ? (
                <button ref={advanceRef} type="button" onClick={reset} className={secondaryButton}>Play again</button>
              ) : (
                <button ref={advanceRef} type="button" disabled={phase !== "correct"} onClick={next} className={secondaryButton}>Next challenge</button>
              )}
            </div>
          </form>

          {!locked && (
            <div className="mt-5 border-t border-accent/20 pt-3">
              <button
                type="button"
                disabled={!hydrated}
                aria-expanded={state.hintOpen}
                aria-controls={hintId}
                onClick={() => dispatch({ type: "hint", index })}
                className={secondaryButton}
              >
                {state.hintOpen ? "Hide hint" : "Show hint"}
              </button>
              <p id={hintId} hidden={!state.hintOpen} className="mt-2 text-sm leading-relaxed text-warning">{question.hint}</p>
            </div>
          )}
        </section>

        <aside aria-label="Hexadecimal reference" className="panel min-w-0 p-4 sm:p-6">
          <h2 className="font-display text-xl font-bold text-foreground">Hex reference</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Hex starts with 0–9, then uses A–F for the last six digits. Each place is worth 16 times the place to its right.
          </p>
          <p className="mt-3 text-sm text-muted"><code className="text-foreground">2F = 2 × 16 + 15 = 47</code> in decimal.</p>
          <table className="my-4 w-full text-center text-sm">
            <caption className="sr-only">Hex letters in decimal and binary</caption>
            <thead className="border-b border-accent/30 text-foreground">
              <tr><th scope="col" className="pb-2">Hex</th><th scope="col" className="pb-2">Decimal</th><th scope="col" className="pb-2">Binary</th></tr>
            </thead>
            <tbody className="divide-y divide-accent/15 font-mono text-muted">
              {digitReference.map(([hex, decimal, binary]) => (
                <tr key={hex}>
                  <th scope="row" className="py-1.5 text-accent">{hex}</th>
                  <td>{decimal}</td><td>{binary}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm leading-relaxed text-muted">
            Four bits fit in one hex digit. Hex colour codes use <code className="text-foreground">#RRGGBB</code>: two digits each for red, green and blue.
          </p>
          <div className="mt-4 [&_summary]:min-h-11 [&_summary]:normal-case [&_summary]:tracking-normal">
            <GlossaryPanel terms={glossary} />
          </div>
        </aside>
      </div>
    </section>
  );
}
