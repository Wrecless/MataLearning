"use client";

import { Cable, Monitor, Network, Router } from "lucide-react";
import { useEffect, useId, useReducer, useRef } from "react";
import GlossaryPanel from "./GlossaryPanel";
import {
  NETWORK_PRESETS, PC_NAMES, PORT_NAMES, SWITCH_NAMES, networkReducer, startNetwork,
  type HostSettings, type NetworkConfig, type NetworkPreset, type SwitchId,
} from "../utils/buildNetwork";
import { recordLearningResult } from "../utils/learningProgress";
import { markGameComplete } from "../utils/progress";

const GAME_ID = "network-builder";
const SLOTS = [0, 1] as const;
const FIELD_CLASS = "min-h-11 min-w-0 w-full rounded-lg border border-accent/35 bg-canvas px-3 text-base text-foreground caret-accent outline-offset-2 disabled:opacity-75";
const ACTION_CLASS = "icon-button min-h-11 disabled:cursor-not-allowed disabled:opacity-55";
const GLOSSARY = [
  { term: "LAN", definition: "A local area network connects devices in a small area such as a school or home." },
  { term: "Switch", definition: "Connects devices on a local network and forwards frames to the right port." },
  { term: "Router", definition: "Connects IP networks and forwards packets between them." },
  { term: "IP address", definition: "Identifies a network interface so other devices can send packets to it." },
  { term: "Subnet mask", definition: "Splits an IP address into a network part and a host part. With /24 (255.255.255.0), the first three octets mark the subnet." },
  { term: "Default gateway", definition: "The router address a device uses to send packets to a different network. The gateway itself must be reachable on the device’s local network." },
];

function WiringDiagram({ switches, router, config }: {
  switches: readonly SwitchId[];
  router: boolean;
  config: NetworkConfig;
}) {
  const descriptionId = useId();
  const titleId = useId();
  const pcX = [72, 248];
  const switchX = { a: switches.length === 1 ? 160 : 72, b: 248 };
  const description = [
    ...PC_NAMES.map((name, i) => [name, config.hosts[i].switchId] as const),
    ...(router ? PORT_NAMES.map((name, i) => [`Router ${name}`, config.portCables[i]] as const) : []),
  ].map(([name, id]) => id ? `${name} to ${SWITCH_NAMES[id]}` : `${name} unplugged`).join(". ");

  return (
    <figure className="min-w-0 rounded-lg border border-accent/25 bg-canvas p-2 sm:p-4">
      <figcaption className="flex items-center gap-2 px-1 text-sm font-semibold text-muted">
        <Cable size={16} aria-hidden="true" /> Wiring diagram
      </figcaption>
      <svg viewBox={`0 0 320 ${router ? 220 : 146}`} role="img" aria-labelledby={titleId} aria-describedby={descriptionId} className="mx-auto block h-auto w-full max-w-[26rem]">
        <title id={titleId}>Current network wiring</title>
        <desc id={descriptionId}>{description}.</desc>
        {SLOTS.map((i) => {
          const id = config.hosts[i].switchId;
          const offset = config.hosts[0].switchId === config.hosts[1].switchId ? (i === 0 ? -7 : 7) : 0;
          return <path key={PC_NAMES[i]} d={id ? `M${pcX[i]} 57 L${switchX[id] + offset} 96` : `M${pcX[i]} 57v18`}
            className={id ? "stroke-accent" : "stroke-muted"} strokeDasharray={id ? undefined : "3 4"} strokeWidth={2.5} />;
        })}
        {router && SLOTS.map((i) => {
          const id = config.portCables[i];
          // Offset the two cables on a switch so both remain visible if they share it.
          const offset = i === 0 ? -7 : 7;
          return <path key={PORT_NAMES[i]} d={id ? `M${pcX[i]} 177 L${switchX[id] + offset} 132` : `M${pcX[i]} 177v-18`}
            className={id ? "stroke-accent" : "stroke-muted"} strokeDasharray={id ? undefined : "3 4"} strokeWidth={2.5} />;
        })}
        {PC_NAMES.map((name, i) => (
          <g key={name} transform={`translate(${pcX[i]} 39)`}>
            <rect x="-46" y="-18" width="92" height="36" rx="5" className="fill-panel stroke-accent/60" />
            <Monitor x="-32" y="-9" size={18} className="text-accent" />
            <text x="-6" y="1" dominantBaseline="middle" className="fill-foreground text-[16px] font-semibold">{name}</text>
          </g>
        ))}
        {switches.map((id) => (
          <g key={id} transform={`translate(${switchX[id]} 114)`}>
            <rect x="-55" y="-18" width="110" height="36" rx="5" className="fill-panel stroke-accent/60" />
            <Network x="-42" y="-9" size={18} className="text-accent" />
            <text x="-16" y="1" dominantBaseline="middle" className="fill-foreground text-[16px] font-semibold">{SWITCH_NAMES[id]}</text>
          </g>
        ))}
        {router && (
          <g>
            <rect x="22" y="177" width="276" height="36" rx="5" className="fill-panel stroke-accent/60" />
            <text x="72" y="196" textAnchor="middle" dominantBaseline="middle" className="fill-muted text-[15px]">Port 1</text>
            <text x="248" y="196" textAnchor="middle" dominantBaseline="middle" className="fill-muted text-[15px]">Port 2</text>
            <Router x="121" y="186" size={18} className="text-accent" />
            <text x="147" y="196" dominantBaseline="middle" className="fill-foreground text-[16px] font-semibold">Router</text>
          </g>
        )}
      </svg>
      <p className="px-1 pb-1 text-sm text-muted">Solid line: cabled. Dashed stub: unplugged.</p>
    </figure>
  );
}

function CableSelect({ name, value, switches, onChange }: {
  name: string;
  value: HostSettings["switchId"];
  switches: readonly SwitchId[];
  onChange: (value: HostSettings["switchId"]) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm text-muted">
      {name} cable
      <select className={FIELD_CLASS} value={value} onChange={(event) => {
        const selected = switches.find((id) => id === event.target.value);
        onChange(selected ?? "");
      }}>
        <option value="">Unplugged</option>
        {switches.map((id) => <option key={id} value={id}>{SWITCH_NAMES[id]}</option>)}
      </select>
    </label>
  );
}

const FIELDS = [
  ["address", "IPv4 address"],
  ["mask", "subnet mask"],
  ["gateway", "default gateway"],
] as const;

export default function BuildNetworkGame({ preset = "starter" }: { preset?: NetworkPreset }) {
  const [state, dispatch] = useReducer(networkReducer, preset, startNetwork);
  const challenges = NETWORK_PRESETS[state.preset];
  const challenge = challenges[state.index];
  const result = state.result;
  const solved = result?.ok === true;
  const complete = solved && state.index === challenges.length - 1;
  const heading = useRef<HTMLHeadingElement>(null);
  const nextAction = useRef<HTMLButtonElement>(null);
  const hintId = useId();

  // Record the checked board once, even if the hint is toggled after success.
  const checkedResult = useRef<typeof result>(null);
  useEffect(() => {
    if (!result || checkedResult.current === result) return;
    checkedResult.current = result;
    recordLearningResult(GAME_ID, challenge.skill, result.outcome);
    if (complete) markGameComplete(GAME_ID);
    if (result.ok) nextAction.current?.focus();
  }, [challenge.skill, complete, result]);

  function reset() {
    dispatch({ type: "reset" });
    heading.current?.focus();
  }

  return (
    <section aria-label="Build a Network game" className="flex min-w-0 flex-col gap-5">
      <header className="panel flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">Build a Network</h1>
          <p className="mt-2 max-w-prose leading-relaxed text-muted">Plug in cables, set IPv4 addresses and find out whether two computers can talk.</p>
        </div>
        <button type="button" className={`${ACTION_CLASS} self-start`} onClick={reset}>Reset</button>
      </header>
      <section aria-label="Current challenge" className="panel min-w-0 p-4 sm:p-6">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-muted">
          <span>Challenge {state.index + 1} / {challenges.length}</span>
          <span>Solved {state.index + (solved ? 1 : 0)} / {challenges.length}</span>
        </div>
        <h2 ref={heading} tabIndex={-1} className="mt-4 font-display text-2xl font-bold text-foreground sm:text-3xl">{challenge.title}</h2>
        <p className="mt-2 max-w-prose leading-relaxed text-muted">{challenge.goal}</p>
        <div className="mt-5 grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
          <WiringDiagram switches={challenge.switches} router={Boolean(challenge.router)} config={state.config} />
          <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
            {SLOTS.map((slot) => (
              <fieldset key={slot} disabled={solved} className="min-w-0 border-t border-accent/25">
                <legend className="pr-2 font-semibold text-foreground">{PC_NAMES[slot]}</legend>
                <div className="mt-2 grid min-w-0 gap-3">
                  <CableSelect name={PC_NAMES[slot]} value={state.config.hosts[slot].switchId} switches={challenge.switches}
                    onChange={(switchId) => dispatch({ type: "host", index: state.index, slot, changes: { switchId } })} />
                  {FIELDS.filter(([key]) => key !== "gateway" || challenge.router).map(([key, label]) => (
                    <label key={key} className="grid min-w-0 gap-1.5 text-sm text-muted">
                      <span className="sr-only">{PC_NAMES[slot]} </span>{label}
                      <input type="text" inputMode="decimal" spellCheck={false} autoComplete="off" className={`${FIELD_CLASS} font-mono`} value={state.config.hosts[slot][key]}
                        onChange={(event) => dispatch({ type: "host", index: state.index, slot, changes: { [key]: event.target.value } })} />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            {challenge.router && (
              <fieldset disabled={solved} className="min-w-0 border-t border-accent/25 sm:col-span-2">
                <legend className="pr-2 font-semibold text-foreground">Router</legend>
                <div className="mt-2 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                  {challenge.router.map((address, slot) => (
                    <div key={address} className="min-w-0">
                      <p className="mb-1.5 break-words font-mono text-sm text-accent">{address}/24</p>
                      <CableSelect name={`Router ${PORT_NAMES[slot]}`} value={state.config.portCables[slot]} switches={challenge.switches}
                        onChange={(switchId) => dispatch({ type: "port", index: state.index, slot: slot === 0 ? 0 : 1, switchId })} />
                    </div>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        </div>
        <div role="status" aria-label="Connection test" aria-atomic="true"
          className={`mt-5 rounded-lg border p-3 leading-relaxed ${solved ? "border-accent/50 bg-accent/10 text-foreground" : result ? "border-warning/50 bg-warning/10 text-warning" : "border-accent/25 text-muted"}`}>
          {result ? `${result.ok ? "Connected." : "Not connected."} ${result.message}` : "Test the connection to see whether the PCs can exchange messages."}
          {complete && <p className="mt-1 font-semibold">All {challenges.length} challenges complete.</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" disabled={solved} className={`${ACTION_CLASS} border-accent/60 bg-accent/15 text-foreground`}
            onClick={() => dispatch({ type: "check", index: state.index })}>Test connection</button>
          {complete ? (
            <button type="button" ref={nextAction} className={ACTION_CLASS} onClick={reset}>Play again</button>
          ) : (
            <button type="button" ref={nextAction} disabled={!solved} className={ACTION_CLASS} onClick={() => {
              dispatch({ type: "next", index: state.index });
              heading.current?.focus();
            }}>Next challenge</button>
          )}
        </div>
        <div className="mt-5 border-t border-accent/25 pt-4">
          <button type="button" className={ACTION_CLASS} aria-expanded={state.hintOpen} aria-controls={hintId}
            onClick={() => dispatch({ type: "hint", index: state.index })}>{state.hintOpen ? "Hide hint" : "Show hint"}</button>
          <p id={hintId} hidden={!state.hintOpen} className="mt-3 max-w-prose text-sm leading-relaxed text-warning">{challenge.hint}</p>
        </div>
      </section>
      <div className="[&_summary]:min-h-11 [&_summary]:normal-case [&_summary]:tracking-normal">
        <GlossaryPanel terms={GLOSSARY} />
      </div>
    </section>
  );
}
