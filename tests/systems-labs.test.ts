import assert from "node:assert/strict";
import test from "node:test";
import { accessCache, bootMemory, cutPower, initialPaging, switchToApp } from "../src/utils/mainMemoryLab";
import { BASE_BUILD, CPU_BRIEFS, benchmarkBuild, priceBuild } from "../src/utils/cpuUpgrade";
import { createLabSession, stepLab } from "../src/utils/systemsLab";

test("unplugging removes volatile contents but preserves ROM and the saved file", () => {
  const off = cutPower(bootMemory());
  assert.deepEqual(off, { power: false, rom: "Start-up instructions", cache: null, ram: null, storage: "Saved file" });
  assert.equal(cutPower(off), off);
});

test("cache misses fill the hierarchy and a repeat is served from L1", () => {
  const first = accessCache([[], [], []], "Palette");
  assert.deepEqual(first.path, ["L1 miss", "L2 miss", "L3 miss", "RAM"]);
  const repeat = accessCache(first.levels, "Palette");
  assert.deepEqual(repeat.path, ["L1 hit"]);
  const next = accessCache(repeat.levels, "Image");
  assert.deepEqual(accessCache(next.levels, "Palette").path, ["L1 miss", "L2 hit"]);
  assert.deepEqual(first.levels, [["Palette"], ["Palette"], ["Palette"]]);
});

test("paging evicts an inactive page when RAM is full and restores it on use", () => {
  const initial = initialPaging();
  const open = switchToApp(initial, "Photo editor");
  assert.deepEqual(open.ram, ["Music player", "Photo editor"]);
  assert.deepEqual(open.onDisk, ["Text editor"]);
  assert.deepEqual(open.last, { loaded: "Photo editor", from: "App files", evicted: "Text editor" });
  const restored = switchToApp(open, "Text editor");
  assert.deepEqual(restored.ram, ["Photo editor", "Text editor"]);
  assert.deepEqual(restored.onDisk, ["Music player"]);
  assert.deepEqual(restored.last, { loaded: "Text editor", from: "Page file", evicted: "Music player" });
  const resident = switchToApp(restored, "Photo editor");
  assert.equal(resident.last?.from, "RAM");
  assert.equal(resident.last?.evicted, null);
});

test("extra cores help parallel tiles but cannot speed up the serial workload", () => {
  const [serial, parallel] = CPU_BRIEFS;
  assert.equal(benchmarkBuild(BASE_BUILD, serial.job).ticks, 27);
  const moreCores = { ...BASE_BUILD, cores: 8 } as const;
  assert.equal(benchmarkBuild(moreCores, serial.job).ticks, 27);
  assert.equal(benchmarkBuild(moreCores, parallel.job).coresUsed, 4);
  assert.equal(benchmarkBuild(moreCores, parallel.job).ticks, 11);
  assert.equal(benchmarkBuild({ ...BASE_BUILD, clock: 4 }, serial.job).ticks, 15);
});

test("reused blocks benefit from cache but a single-pass comparison does not", () => {
  const [, , cacheBrief] = CPU_BRIEFS;
  const upgraded = { ...BASE_BUILD, cache: 4 } as const;
  assert.deepEqual(benchmarkBuild(BASE_BUILD, cacheBrief.job), { ticks: 36, misses: 8, coresUsed: 1 });
  assert.deepEqual(benchmarkBuild(upgraded, cacheBrief.job), { ticks: 24, misses: 4, coresUsed: 1 });
  assert.equal(benchmarkBuild(upgraded, cacheBrief.comparison).ticks, 27);
  assert.equal(benchmarkBuild(BASE_BUILD, cacheBrief.comparison).ticks, 27);
  assert.equal(priceBuild({ clock: 4, cores: 8, cache: 4 }), 12);
});

test("each budget allows a solution and the base build misses each target", () => {
  const solutions = [{ clock: 4 }, { cores: 8 }, { cache: 4 }] as const;
  for (const [index, brief] of CPU_BRIEFS.entries()) {
    const build = { ...BASE_BUILD, ...solutions[index] };
    assert.ok(priceBuild(build) <= brief.budget);
    assert.ok(benchmarkBuild(build, brief.job).ticks <= brief.target);
    assert.ok(benchmarkBuild(BASE_BUILD, brief.job).ticks > brief.target);
  }
});

test("lab progression rejects premature, duplicate, and stale operations", () => {
  const start = createLabSession();
  assert.equal(stepLab(start, { type: "advance", index: 0, total: 2 }), start);
  assert.equal(stepLab(start, { type: "check", index: 0, correct: true }), start);
  const choice = stepLab(start, { type: "select", index: 0, choice: 1 });
  const correct = stepLab(choice, { type: "check", index: 0, correct: true });
  assert.equal(correct.result, "independent");
  assert.equal(stepLab(correct, { type: "check", index: 0, correct: true }), correct);
  const next = stepLab(correct, { type: "advance", index: 0, total: 2 });
  assert.equal(next.index, 1);
  assert.equal(stepLab(next, { type: "select", index: 0, choice: 0 }), next);
  const final = stepLab(stepLab(next, { type: "select", index: 1, choice: 0 }), { type: "check", index: 1, correct: true });
  const complete = stepLab(final, { type: "advance", index: 1, total: 2 });
  assert.equal(complete.complete, true);
  assert.equal(stepLab(complete, { type: "advance", index: 1, total: 2 }), complete);
});

test("a wrong attempt or opened hint records assisted understanding after correction", () => {
  const start = createLabSession();
  const choice = stepLab(start, { type: "select", index: 0, choice: 1 });
  const retry = stepLab(choice, { type: "check", index: 0, correct: false });
  assert.equal(retry.result, "retry");
  const redo = stepLab(retry, { type: "select", index: 0, choice: 2 });
  assert.equal(stepLab(redo, { type: "check", index: 0, correct: true }).result, "assisted");
  assert.equal(stepLab(stepLab(choice, { type: "hint", index: 0 }), { type: "check", index: 0, correct: true }).result, "assisted");
  assert.equal(stepLab(retry, { type: "check", index: 0, correct: false }), retry);
});
