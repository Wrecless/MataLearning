import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceArcade,
  arcadeLevel,
  checkArcadeRow,
  pauseArcade,
  resumeArcade,
  startArcade,
} from "../src/utils/binaryArcade";

test("a run queues alternating conversion directions and ends on the first overflow", () => {
  const initial = startArcade(100, 123);
  assert.deepEqual(initial.rows.map((row) => row.direction), ["build"]);
  const beforeArrival = advanceArcade(initial, 12_099);
  assert.equal(beforeArrival, initial);
  const firstArrival = advanceArcade(initial, 12_100);
  assert.deepEqual(firstArrival.rows.map((row) => row.direction), ["build", "decode"]);
  const full = advanceArcade(firstArrival, 48_100);
  assert.equal(full.rows.length, 5);
  assert.equal(full.phase, "running");
  const ended = advanceArcade(full, 60_100);
  assert.equal(ended.phase, "ended");
  assert.equal(ended.rows.length, 5);
  assert.equal(advanceArcade(ended, 1_000_000), ended);
});

test("pausing freezes the time until the next row", () => {
  const run = startArcade(0, 123);
  const paused = pauseArcade(run, 5_000);
  assert.equal(paused.phase, "paused");
  assert.equal(advanceArcade(paused, 50_000), paused);
  const resumed = resumeArcade(paused, 50_000);
  assert.equal(advanceArcade(resumed, 56_999).rows.length, 1);
  assert.equal(advanceArcade(resumed, 57_000).rows.length, 2);
});

test("only a correct answer removes its selected row and scores once", () => {
  const run = advanceArcade(startArcade(0, 123), 12_000);
  assert.deepEqual(run.rows.map(({ decimal }) => decimal), [18, 28]);
  assert.equal(checkArcadeRow(run, 12_000, 2, "0x1c").outcome, "invalid");
  assert.equal(checkArcadeRow(run, 12_000, 2, "256").outcome, "invalid");
  const decoded = checkArcadeRow(run, 12_000, 2, "028");
  assert.equal(decoded.outcome, "independent");
  assert.deepEqual(decoded.state.rows.map(({ id }) => id), [1]);
  assert.equal(decoded.state.score, 10);
  assert.equal(checkArcadeRow(decoded.state, 12_000, 2, "28").state, decoded.state);
  const built = checkArcadeRow(decoded.state, 12_000, 1, [0, 0, 0, 1, 0, 0, 1, 0]);
  assert.equal(built.outcome, "independent");
  assert.equal(built.state.score, 20);
  assert.equal(built.state.rows.length, 0);
});

test("a real wrong answer marks only that row as assisted on correction", () => {
  const run = advanceArcade(startArcade(0, 123), 12_000);
  const wrong = checkArcadeRow(run, 12_000, 2, "27");
  assert.equal(wrong.outcome, "retry");
  assert.equal(wrong.state.rows.length, 2);
  const built = checkArcadeRow(wrong.state, 12_000, 1, [0, 0, 0, 1, 0, 0, 1, 0]);
  assert.equal(built.outcome, "independent");
  assert.equal(checkArcadeRow(built.state, 12_000, 2, "28").outcome, "assisted");
});

test("overflow takes precedence over a late correct answer", () => {
  const full = advanceArcade(startArcade(0, 123), 48_000);
  const checked = checkArcadeRow(full, 60_000, 2, "28");
  assert.equal(checked.state.phase, "ended");
  assert.equal(checked.state.score, 0);
  assert.equal(checked.outcome, undefined);
});

test("clearing four rows unlocks a higher level and faster arrivals", () => {
  let run = advanceArcade(startArcade(0, 123), 36_000);
  const answers = [[0, 0, 0, 1, 0, 0, 1, 0], "28", [0, 0, 0, 0, 0, 0, 1, 1], "14"];
  for (const [index, answer] of answers.entries()) {
    run = checkArcadeRow(run, 36_000, index + 1, answer).state;
  }
  assert.equal(run.score, 40);
  assert.equal(arcadeLevel(run.cleared), 2);
  const next = advanceArcade(run, 48_000);
  assert.equal(advanceArcade(next, 58_199).rows.length, 1);
  assert.equal(advanceArcade(next, 58_200).rows.length, 2);
});

test("Starter gets more time and smaller targets than Stretch", () => {
  const starter = startArcade(0, 123, "starter");
  const stretch = startArcade(0, 123, "stretch");
  assert.deepEqual(starter.rows.map(({ decimal }) => decimal), [9]);
  assert.deepEqual(stretch.rows.map(({ decimal }) => decimal), [164]);
  assert.equal(advanceArcade(starter, 8_000), starter);
  assert.equal(advanceArcade(stretch, 8_000).rows.length, 2);
  assert.equal(advanceArcade(starter, 18_000).rows.length, 2);
});
