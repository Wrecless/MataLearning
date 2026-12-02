import assert from "node:assert/strict";
import test from "node:test";
import {
  cpuCycleReducer,
  createCpuCycle,
  getCpuPrompt,
  type CpuActionId,
  type CpuCycleState,
} from "../src/utils/cpuCycle";

function choose(state: CpuCycleState, choice: CpuActionId) {
  return cpuCycleReducer(state, { type: "choose", revision: state.revision, choice });
}

test("fetch uses the PC as a memory address, then latches the instruction into the CIR", () => {
  const initial = createCpuCycle();
  assert.equal(initial.pc, 0);
  assert.equal(initial.mar, null);
  assert.equal(initial.mdr, null);
  assert.equal(initial.cir, null);

  const addressed = choose(initial, "pc-to-mar");
  assert.equal(addressed.mar, 0);
  assert.equal(addressed.pc, 0);
  assert.equal(addressed.mdr, null);

  const read = choose(addressed, "read-instruction");
  assert.deepEqual(read.mdr, { op: "LOAD", address: 6 });
  assert.equal(read.pc, 1);
  assert.equal(read.cir, null);

  const latched = choose(read, "mdr-to-cir");
  assert.deepEqual(latched.cir, { op: "LOAD", address: 6 });
  assert.equal(latched.acc, 0);
  assert.equal(getCpuPrompt(latched)?.stage, "decode");
  assert.equal(initial.mar, null);
});

function fetchInstruction(state: CpuCycleState) {
  return (["pc-to-mar", "read-instruction", "mdr-to-cir"] as const).reduce(choose, state);
}

function runInstruction(state: CpuCycleState, op: CpuActionId) {
  return choose(choose(fetchInstruction(state), op), op);
}

test("decode names the operation without changing data registers or memory", () => {
  const fetched = fetchInstruction(createCpuCycle());
  const wrong = choose(fetched, "ADD");
  assert.equal(wrong.feedback?.kind, "error");
  assert.equal(wrong.step, "decode");
  const decoded = choose(wrong, "LOAD");
  assert.equal(getCpuPrompt(decoded)?.stage, "execute");
  assert.equal(decoded.acc, 0);
  assert.equal(decoded.mar, 0);
  assert.equal(decoded.mdr, fetched.mdr);
  assert.equal(decoded.memory, fetched.memory);
  assert.equal(decoded.lastResult?.outcome, "retry");
});

test("starter loads, adds, stores and halts with the expected register values", () => {
  const initial = createCpuCycle();
  const loaded = runInstruction(initial, "LOAD");
  assert.deepEqual([loaded.mar, loaded.mdr, loaded.acc, loaded.alu], [6, 4, 4, null]);
  const added = runInstruction(loaded, "ADD");
  assert.deepEqual([added.mar, added.mdr, added.acc, added.alu], [7, 3, 7, "4 + 3 = 7"]);
  const stored = runInstruction(added, "STORE");
  assert.deepEqual([stored.mar, stored.mdr, stored.acc, stored.memory[8]], [8, 7, 7, 7]);
  assert.equal(initial.memory[8], 0);
  const decodedHalt = choose(fetchInstruction(stored), "HALT");
  assert.equal(decodedHalt.step, "execute");
  assert.equal(choose(decodedHalt, "ADD").step, "execute");
  const halted = choose(decodedHalt, "HALT");
  assert.equal(halted.step, "halted");
  assert.equal(halted.pc, 4);
  assert.equal(halted.executed, 4);
  assert.equal(getCpuPrompt(halted), null);
});

test("stretch subtracts and exercises both taken and not-taken branches", () => {
  const start = createCpuCycle("stretch");
  const loaded = runInstruction(start, "LOAD");
  assert.equal(loaded.acc, 3);
  const visited: number[] = [];
  let state = loaded;
  for (const [expectedAcc, expectedPc] of [[2, 1], [1, 1], [0, 3]]) {
    visited.push(state.pc);
    state = runInstruction(state, "SUB");
    assert.equal(state.acc, expectedAcc);
    visited.push(state.pc);
    const decoded = choose(fetchInstruction(state), "JNZ");
    if (expectedAcc === 0) assert.equal(choose(decoded, "JNZ").pc, 3);
    state = choose(decoded, expectedAcc === 0 ? "fall-through" : "JNZ");
    assert.equal(state.pc, expectedPc);
  }
  assert.deepEqual(visited, [1, 2, 1, 2, 1, 2]);
  assert.equal(state.alu, "1 − 1 = 0");
  const stored = runInstruction(state, "STORE");
  assert.equal(stored.memory[8], 0);
  assert.equal(runInstruction(stored, "HALT").executed, 9);
});

test("a hint records assistance once and stale events cannot advance a fresh step or reset run", () => {
  const initial = createCpuCycle();
  const correct = { type: "choose", choice: "pc-to-mar", revision: initial.revision } as const;
  const toggle = { type: "hint", revision: initial.revision } as const;
  const shown = cpuCycleReducer(initial, toggle);
  assert.equal(shown.hintOpen, true);
  const hidden = cpuCycleReducer(shown, toggle);
  assert.equal(hidden.hintOpen, false);
  const next = cpuCycleReducer(hidden, correct);
  assert.equal(next.lastResult?.outcome, "assisted");
  assert.equal(next.hintOpen, false);
  assert.equal(cpuCycleReducer(next, correct), next);
  const reset = cpuCycleReducer(next, { type: "reset", preset: "stretch" });
  assert.equal(reset.preset, "stretch");
  assert.equal(reset.executed, 0);
  assert.equal(reset.lastResult, null);
  assert.equal(cpuCycleReducer(reset, correct), reset);
  assert.equal(choose(reset, "pc-to-mar").lastResult?.outcome, "independent");
});
