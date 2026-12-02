import assert from "node:assert/strict";
import test from "node:test";
import {
  CIRCUIT_PRESETS,
  checkCircuit,
  type CircuitBuild,
} from "../src/utils/logicCircuitBuilder";

const [alarm, quiet] = CIRCUIT_PRESETS.starter;

const and: CircuitBuild = { gates: [{ gate: "AND", a: "A", b: "B" }], output: "G1" };

test("checks the whole truth table, not just the first matching row", () => {
  const wrong: CircuitBuild = { gates: [{ gate: "OR", a: "A", b: "B" }], output: "G1" };
  assert.deepEqual(checkCircuit(alarm, wrong), {
    kind: "mismatch", row: { A: 0, B: 1 }, expected: 0, actual: 1,
    outputs: [0, 1, 1, 1],
  });
  assert.deepEqual(checkCircuit(alarm, and), { kind: "match", outputs: [0, 0, 0, 1] });
});

test("accepts equivalent multi-gate wiring with the inputs swapped", () => {
  const quietCircuit: CircuitBuild = {
    gates: [{ gate: "NOT", a: "B", b: null }, { gate: "AND", a: "A", b: "G1" }],
    output: "G2",
  };
  const alternative: CircuitBuild = {
    gates: [{ gate: "NOT", a: "B", b: null }, { gate: "AND", a: "G1", b: "A" }],
    output: "G2",
  };
  for (const circuit of [quietCircuit, alternative]) {
    assert.deepEqual(checkCircuit(quiet, circuit), { kind: "match", outputs: [0, 0, 1, 0] });
  }
});

test("reports missing connections and rejects self or forward wires", () => {
  assert.deepEqual(checkCircuit(alarm, { ...and, output: null }), {
    kind: "incomplete", message: "Connect output Y to a gate.",
  });
  for (const source of [null, "G1", "G2", "C"] as const) {
    assert.deepEqual(checkCircuit(alarm, { ...and, gates: [{ gate: "AND", a: "A", b: source }] }), {
      kind: "incomplete", message: "Connect Gate 1 input 2 to an available source.",
    });
  }
});

test("stretch respects the palette even when a disallowed gate would match every row", () => {
  const [oneSensor] = CIRCUIT_PRESETS.stretch;
  const shortcut: CircuitBuild = { gates: [{ gate: "XOR", a: "A", b: "B" }], output: "G1" };
  assert.deepEqual(checkCircuit(oneSensor, shortcut), { kind: "incomplete", message: "Choose a gate for Gate 1." });
});

test("stretch checks all eight rows when a third input is present", () => {
  const [, backup] = CIRCUIT_PRESETS.stretch;
  assert.deepEqual(checkCircuit(backup, {
    gates: [{ gate: "OR", a: "B", b: "C" }, { gate: "AND", a: "A", b: "G1" }, { gate: null, a: null, b: null }],
    output: "G2",
  }), { kind: "match", outputs: [0, 0, 0, 0, 0, 1, 1, 1] });
});
