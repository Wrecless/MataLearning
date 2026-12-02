"use client";

import { useEffect, useReducer, useRef } from "react";
import type { ChallengePreset } from "../utils/challengeLinks";
import { recordLearningResult } from "../utils/learningProgress";
import { markGameComplete } from "../utils/progress";
import {
  getSubnetDetails,
  INITIAL_SUBNET_STATE,
  SUBNET_CHALLENGES,
  subnetReducer,
  type SubnetAction,
  type SubnetTarget,
} from "../utils/subnets";
import GlossaryPanel from "./GlossaryPanel";

const TARGETS: Record<SubnetTarget, { title: string; label: string; hint: string; skill: string }> = {
  network: {
    title: "Find the network address",
    label: "Network address",
    hint: "Keep the prefix bits and set every host bit to 0. That gives the start of the block.",
    skill: "network-address",
  },
  broadcast: {
    title: "Find the broadcast address",
    label: "Broadcast address",
    hint: "Keep the prefix bits and set every host bit to 1. That gives the end of the block.",
    skill: "broadcast-address",
  },
  firstHost: {
    title: "Find the first usable host",
    label: "First usable host",
    hint: "Find the network address first. It is reserved, so move up one address.",
    skill: "usable-host-range",
  },
  lastHost: {
    title: "Find the last usable host",
    label: "Last usable host",
    hint: "Find the broadcast address first. It is reserved, so move down one address.",
    skill: "usable-host-range",
  },
  usableHosts: {
    title: "Count the usable hosts",
    label: "Usable host count",
    hint: "Each host bit doubles the total address count. Take away two addresses for the reserved endpoints.",
    skill: "usable-host-count",
  },
};

const GLOSSARY = [
  { term: "CIDR prefix", definition: "The number after the slash, giving the number of leading network bits in an IPv4 address." },
  { term: "Subnet mask", definition: "A 32-bit value with 1s for the network bits and 0s for the host bits, usually written as four decimal octets." },
  { term: "Network address", definition: "The lowest address in the subnet, where all the host bits are zero." },
  { term: "Broadcast address", definition: "The highest address in the subnet, where all the host bits are one." },
  { term: "Usable host range", definition: "The addresses a device can use, from one above the network address through one below the broadcast address, inclusive in these examples." },
];

export default function SubnetChallengeGame({ preset = "starter" }: { preset?: ChallengePreset }) {
  return <SubnetRoundSet key={preset} preset={preset} />;
}

function SubnetRoundSet({ preset }: { preset: ChallengePreset }) {
  const questions = SUBNET_CHALLENGES[preset];
  const [state, dispatch] = useReducer(
    (current, action: SubnetAction) => subnetReducer(current, action, questions),
    INITIAL_SUBNET_STATE,
  );
  const heading = useRef<HTMLHeadingElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const focusQuestion = useRef(false);
  const { index, feedback, outcome } = state;
  const question = questions[index];
  const { title, label, hint, skill } = TARGETS[question.target];
  const hostBits = 32 - question.prefix;
  const complete = feedback === "complete";
  const locked = feedback === "correct" || complete;
  const count = question.target === "usableHosts";
  const format = count ? "Enter a whole decimal number." : "Enter four decimal octets from 0 to 255, separated by dots, without leading zeroes.";
  const invalid = feedback === "empty" || feedback === "invalid" || feedback === "incorrect";
  const details = locked ? getSubnetDetails(question.address, question.prefix) : null;

  useEffect(() => {
    if (!outcome) return;
    recordLearningResult("subnets", skill, outcome);
    if (complete) markGameComplete("subnets");
    if (locked) continueButton.current?.focus();
  }, [complete, index, locked, outcome, skill]);

  useEffect(() => {
    if (!focusQuestion.current) return;
    focusQuestion.current = false;
    heading.current?.focus();
  }, [index]);

  function reset() {
    if (index === 0) heading.current?.focus();
    else focusQuestion.current = true;
    dispatch({ type: "reset" });
  }

  function next() {
    if (feedback !== "correct") return;
    focusQuestion.current = true;
    dispatch({ type: "next", index });
  }

  const message = feedback === "empty"
    ? "Enter an answer first."
    : feedback === "invalid"
      ? format
      : feedback === "incorrect"
        ? "Not quite. Check which bits belong to the host, then try again."
        : details
          ? complete
            ? `Correct. ${label}: ${details[question.target]}. All ${questions.length} challenges complete.`
            : `Correct. ${label}: ${details[question.target]}.`
          : "Check your answer when you’re ready.";

  return (
    <section aria-label="Subnet game" className="flex min-w-0 flex-col gap-5">
      <header className="panel flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0 max-w-prose">
          <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Subnet Challenge</h1>
          <p className="mt-3 leading-relaxed text-muted">Use the prefix to find where a subnet starts, where it ends and which addresses a device can use.</p>
        </div>
        <button type="button" onClick={reset} className="icon-button min-h-11 shrink-0">Reset</button>
      </header>

      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Current challenge" className="panel min-w-0 p-4 sm:p-6">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
            <p>Challenge {index + 1} / {questions.length}</p>
            <p>Solved {index + (locked ? 1 : 0)} / {questions.length}</p>
          </div>
          <h2 ref={heading} tabIndex={-1} className="mt-4 font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h2>
          <div className="my-5 rounded-lg border border-accent/25 bg-canvas p-3 sm:p-4">
            <p className="text-sm text-muted">IPv4 address and prefix</p>
            <code className="mt-1 block break-all text-xl font-bold text-foreground sm:text-2xl">{question.address}/{question.prefix}</code>
            <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
              <div className="bg-accent" style={{ flexGrow: question.prefix }} />
              <div className="bg-warning" style={{ flexGrow: hostBits }} />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs sm:text-sm">
              <span className="text-accent">Network: {question.prefix} bits</span>
              <span className="text-warning">Host: {hostBits} bits</span>
            </div>
          </div>

          <form onSubmit={(event) => { event.preventDefault(); dispatch({ type: "check", index }); }}>
            <label htmlFor="subnet-answer" className="block font-semibold text-foreground">{label}</label>
            <p id="subnet-format" className="mt-1 text-sm leading-relaxed text-muted">{format}</p>
            <input
              id="subnet-answer"
              type="text"
              inputMode={count ? "numeric" : undefined}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={invalid || undefined}
              aria-describedby={invalid && feedback !== "invalid" ? "subnet-format subnet-feedback" : "subnet-format"}
              readOnly={locked}
              value={state.answer}
              onChange={(event) => dispatch({ type: "edit", index, value: event.target.value })}
              className="mt-3 block min-h-12 w-full min-w-0 max-w-md rounded-lg border border-accent/45 bg-canvas px-3 py-2 font-mono text-base text-foreground aria-invalid:border-warning"
            />
            <div
              id="subnet-feedback"
              role="status"
              aria-label="Answer feedback"
              aria-atomic="true"
              className={`mt-4 rounded-lg border p-3 text-sm leading-relaxed ${locked ? "border-accent/40 bg-accent/10 text-foreground" : invalid ? "border-warning/50 bg-warning/10 text-warning" : "border-accent/20 text-muted"}`}
            >
              {message}
            </div>
            {details && (
              <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 border-l-2 border-accent/40 pl-3 text-sm sm:grid-cols-2">
                <div><dt className="text-muted">Subnet mask</dt><dd className="break-all font-mono text-foreground">{details.mask}</dd></div>
                <div><dt className="text-muted">Network address</dt><dd className="break-all font-mono text-foreground">{details.network}</dd></div>
                <div><dt className="text-muted">Broadcast address</dt><dd className="break-all font-mono text-foreground">{details.broadcast}</dd></div>
                <div><dt className="text-muted">Usable host range ({details.usableHosts} addresses)</dt><dd className="font-mono text-foreground"><span className="inline-block break-all">{details.firstHost}</span> to <span className="inline-block break-all">{details.lastHost}</span></dd></div>
              </dl>
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="submit" disabled={locked} className="icon-button min-h-11 border-accent/50 bg-accent/15 text-foreground disabled:opacity-50">Check answer</button>
              {complete ? (
                <button type="button" ref={continueButton} onClick={reset} className="icon-button min-h-11">Play again</button>
              ) : (
                <button type="button" ref={continueButton} disabled={!locked} onClick={next} className="icon-button min-h-11 disabled:opacity-50">Next challenge</button>
              )}
            </div>
          </form>

          {!locked && (
            <div className="mt-5 border-t border-accent/20 pt-4">
              <button
                type="button"
                aria-controls="subnet-hint"
                aria-expanded={state.hintOpen}
                onClick={() => dispatch({ type: "toggleHint", index })}
                className="icon-button min-h-11"
              >
                {state.hintOpen ? "Hide hint" : "Show hint"}
              </button>
              <p id="subnet-hint" hidden={!state.hintOpen} className="mt-3 text-sm leading-relaxed text-warning">{hint}</p>
            </div>
          )}
        </section>

        <aside aria-label="Subnet reference" className="panel min-w-0 p-4 sm:p-6">
          <h2 className="font-display text-xl font-bold text-foreground">Read the prefix</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            IPv4 has 32 bits. The number after the slash tells you how many bits identify the network. The remaining bits identify addresses within that subnet.
          </p>
          <h3 className="mt-5 font-semibold text-foreground">Worked example</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <code className="inline-block text-accent">10.0.4.77/24</code> has 8 host bits, so the subnet has 2<sup>8</sup> = 256 addresses. Its network is <code className="inline-block">10.0.4.0</code> and its broadcast is <code className="inline-block">10.0.4.255</code>.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Reserve both ends. The 254 usable addresses run from <code className="inline-block">10.0.4.1</code> to <code className="inline-block">10.0.4.254</code>, including both.
          </p>
          <h3 className="mt-5 font-semibold text-foreground">When the prefix splits an octet</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            A /25 leaves 7 host bits, so there are 128 addresses per block. The last octet falls in either 0–127 or 128–255. For <code className="inline-block text-accent">10.0.4.170/25</code>, 170 is in the second block, so the network ends in 128 and the broadcast ends in 255.
          </p>
          <div className="mt-5 [&_summary]:min-h-11">
            <GlossaryPanel terms={GLOSSARY} />
          </div>
        </aside>
      </div>
    </section>
  );
}
