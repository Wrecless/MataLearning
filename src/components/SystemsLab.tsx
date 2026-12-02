"use client";

import { useCallback, useEffect, useId, useReducer, useRef, type ReactNode } from "react";
import GlossaryPanel from "./GlossaryPanel";
import type { GameId } from "../data/games";
import type { GlossaryTerm } from "../types/game";
import { recordLearningResult } from "../utils/learningProgress";
import { markGameComplete } from "../utils/progress";
import { createLabSession, solvedLabStage, stepLab } from "../utils/systemsLab";

export const labPrimary = "min-h-11 rounded-lg border border-accent bg-accent px-4 py-2 text-center text-sm font-bold text-canvas hover:bg-accent/90 disabled:cursor-not-allowed disabled:border-accent/20 disabled:bg-canvas disabled:text-muted";
export const labSecondary = "min-h-11 rounded-lg border border-accent/30 bg-canvas px-4 py-2 text-center text-sm font-semibold text-foreground hover:border-accent disabled:cursor-not-allowed disabled:opacity-65";
export const labBoard = "min-w-0 rounded-lg border border-accent/25 bg-canvas p-3 sm:p-4";
export const labChoice = "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-accent/25 bg-canvas px-3 py-2 text-sm leading-snug has-checked:border-accent has-checked:bg-accent/10 has-disabled:cursor-default hover:border-accent/70";

export function useSystemsLab(game: GameId, skills: readonly string[]) {
  const [state, dispatch] = useReducer(stepLab, undefined, createLabSession);
  const heading = useRef<HTMLHeadingElement>(null);
  const setHeading = useCallback((node: HTMLHeadingElement | null) => { heading.current = node; }, []);
  const position = state.complete ? skills.length : state.index;
  const previous = useRef(position);
  useEffect(() => {
    if (position !== previous.current) heading.current?.focus();
    previous.current = position;
  }, [position]);
  const { complete, result, index } = state;
  useEffect(() => {
    if (complete) markGameComplete(game);
    else if (result) recordLearningResult(game, skills[index], result);
  }, [complete, result, game, skills, index]);
  return { state, dispatch, setHeading, solved: solvedLabStage(state), total: skills.length };
}

type Lab = ReturnType<typeof useSystemsLab>;

export function SystemsLabFrame({ lab, label, title, description, stages, glossary, finishTitle, finishCopy, replay, children }: {
  lab: Lab;
  label: string;
  title: string;
  description: string;
  stages: readonly string[];
  glossary: readonly GlossaryTerm[];
  finishTitle: string;
  finishCopy: string;
  replay: string;
  children: ReactNode;
}) {
  const { state, setHeading, dispatch } = lab;
  return (
    <section aria-label={label} className="space-y-4">
      <header className="panel px-4 py-5 sm:px-6">
        <h1 className="break-words font-display text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-muted sm:text-base">{description}</p>
      </header>
      <div className="panel min-w-0 p-3 sm:p-5">
        <ol aria-label="Lesson stages" className="grid grid-cols-3 gap-1 border-b border-accent/25 pb-3 text-xs sm:gap-2 sm:text-sm">
          {stages.map((stage, index) => {
            const done = state.complete || index < state.index;
            const current = !state.complete && index === state.index;
            return (
              <li key={stage} aria-current={current ? "step" : undefined} className={`flex min-w-0 items-center gap-1.5 rounded-md px-1.5 py-2 font-semibold sm:px-3 ${current ? "bg-accent/15 text-accent" : done ? "text-foreground" : "text-muted"}`}>
                <span aria-hidden="true" className="font-mono tabular-nums">{index + 1}</span>
                <span className="min-w-0">{stage}{done && <span className="sr-only"> (complete)</span>}</span>
              </li>
            );
          })}
        </ol>
        {state.complete ? (
          <div className="py-5 sm:py-8">
            <h2 ref={setHeading} tabIndex={-1} className="font-display text-3xl font-bold text-accent">{finishTitle}</h2>
            <p className="mt-2 max-w-[65ch] leading-relaxed text-muted">{finishCopy}</p>
            <button type="button" className={`${labPrimary} mt-5`} onClick={() => dispatch({ type: "reset" })}>{replay}</button>
          </div>
        ) : children}
      </div>
      <GlossaryPanel terms={glossary} />
    </section>
  );
}

export function LabTask({ lab: { setHeading }, title, children }: { lab: Lab; title: string; children: ReactNode }) {
  return (
    <div className="py-4 sm:py-5">
      <h2 ref={setHeading} tabIndex={-1} className="font-display text-2xl font-bold text-balance sm:text-3xl">{title}</h2>
      <p className="mt-1.5 max-w-[65ch] text-sm leading-relaxed text-muted sm:text-base">{children}</p>
    </div>
  );
}

type Question = { readonly question: string; readonly options: readonly string[]; readonly answer: number; readonly hint: string; readonly explanation: string };

export function LabCheckpoint({ lab, question, ready, notReady, checkLabel = "Check explanation", nextLabel, onCheck }: {
  lab: Lab;
  question: Question;
  ready: boolean;
  notReady?: string;
  checkLabel?: string;
  nextLabel: string;
  onCheck?: () => void;
}) {
  const { state, dispatch, solved, total } = lab;
  const { index, choice, result, usedHint } = state;
  const group = useId();
  return (
    <div className="min-w-0">
      <fieldset disabled={!ready || solved} className="min-w-0">
        <legend className="mb-2 text-base font-bold leading-snug">{question.question}</legend>
        {!ready && notReady && <p className="mb-2 text-sm text-muted">{notReady}</p>}
        <div className="grid gap-1.5">
          {question.options.map((option, answer) => (
            <label key={option} className={labChoice}>
              <input type="radio" name={group} className="size-4 shrink-0 accent-accent" checked={choice === answer} onChange={() => dispatch({ type: "select", index, choice: answer })} />
              <span className="min-w-0">{option}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <button type="button" className={labPrimary} disabled={!ready || choice === null || result !== null} onClick={() => {
          if (!ready || choice === null || result !== null) return;
          onCheck?.();
          dispatch({ type: "check", index, correct: choice === question.answer });
        }}>{checkLabel}</button>
        <button type="button" className={labSecondary} disabled={!ready || solved || usedHint} onClick={() => dispatch({ type: "hint", index })}>Show hint</button>
      </div>
      {usedHint && <p role="status" className="mt-2 text-sm leading-relaxed text-warning">Hint: {question.hint}</p>}
      <p role="status" aria-label="Answer feedback" className={`mt-3 min-h-5 text-sm leading-relaxed ${solved ? "text-accent" : "text-warning"}`}>
        {solved ? `Correct. ${question.explanation}` : result === "retry" ? "Not quite. Use the result on the board and try a different answer." : ""}
      </p>
      <button type="button" className={`${labPrimary} mt-2 w-full sm:w-auto`} disabled={!solved} onClick={() => dispatch({ type: "advance", index, total })}>{nextLabel}</button>
    </div>
  );
}
