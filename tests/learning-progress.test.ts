import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import * as learningProgress from "../src/utils/learningProgress";

const {
  getLearningProgress,
  LEARNING_PROGRESS_STORAGE_KEY,
  recordLearningResult,
} = learningProgress;

function installStorage(t: TestContext) {
  const state = { raw: null as string | null, blockReads: false, blockWrites: false };
  const browser = Object.assign(new EventTarget(), {
    localStorage: {
      getItem(key: string) {
        assert.equal(key, LEARNING_PROGRESS_STORAGE_KEY);
        if (state.blockReads) throw new Error("Storage access denied");
        return state.raw;
      },
      setItem(key: string, raw: string) {
        assert.equal(key, LEARNING_PROGRESS_STORAGE_KEY);
        if (state.blockWrites) throw new Error("Storage quota exceeded");
        state.raw = raw;
      },
    },
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: browser });
  getLearningProgress();
  t.after(() => {
    state.blockReads = false;
    state.raw = null;
    getLearningProgress();
    Reflect.deleteProperty(globalThis, "window");
  });
  return Object.assign(state, {
    notify(key: string | null, storageArea: object = browser.localStorage) {
      browser.dispatchEvent(Object.assign(new Event("storage"), { key, storageArea }));
    },
  });
}

test("records the latest result without losing the best evidence for each skill", (t) => {
  const state = installStorage(t);
  recordLearningResult("binary", "place-values", "retry");
  assert.deepEqual(getLearningProgress(), [
    { gameId: "binary", skill: "place-values", latest: "retry", best: "retry" },
  ]);
  recordLearningResult("binary", "place-values", "assisted");
  assert.deepEqual(getLearningProgress(), [
    { gameId: "binary", skill: "place-values", latest: "assisted", best: "assisted" },
  ]);
  recordLearningResult("binary", "place-values", "independent");
  recordLearningResult("binary", "place-values", "retry");
  recordLearningResult("binary", "conversion", "independent");
  recordLearningResult("hex", "place-values", "assisted");
  const expected = [
    { gameId: "binary", skill: "place-values", latest: "retry", best: "independent" },
    { gameId: "binary", skill: "conversion", latest: "independent", best: "independent" },
    { gameId: "hex", skill: "place-values", latest: "assisted", best: "assisted" },
  ];
  assert.deepEqual(getLearningProgress(), expected);
  assert.strictEqual(getLearningProgress(), getLearningProgress());
  assert.ok(state.raw);
  const raw = state.raw;
  state.raw = null;
  assert.deepEqual(getLearningProgress(), []);
  state.raw = raw;
  assert.deepEqual(getLearningProgress(), expected);
});

test("ignores malformed, invalid, and unsupported stored values without losing valid skills", (t) => {
  const state = installStorage(t);
  const valid = { gameId: "binary", skill: "place-values", latest: "assisted", best: "assisted" };
  for (const raw of ["not json", "null", "[]", "{}", '{"version":2,"skills":[]}']) {
    state.raw = raw;
    assert.deepEqual(getLearningProgress(), []);
  }
  state.raw = JSON.stringify({
    version: 1,
    skills: [
      null,
      { ...valid, gameId: 1 },
      { ...valid, skill: " " },
      { ...valid, latest: "toString" },
      { ...valid, best: "retry" },
      valid,
    ],
  });
  assert.deepEqual(getLearningProgress(), [valid]);
});

test("retains results in memory when storage is blocked and saves them when it recovers", (t) => {
  const state = installStorage(t);
  state.blockReads = state.blockWrites = true;
  recordLearningResult("binary", "place-values", "assisted");
  assert.equal(getLearningProgress()[0]?.latest, "assisted");
  state.blockReads = false;
  recordLearningResult("binary", "place-values", "independent");
  assert.equal(getLearningProgress()[0]?.latest, "independent");
  assert.equal(state.raw, null);
  state.blockWrites = false;
  recordLearningResult("hex", "conversion", "retry");
  assert.ok(state.raw);
  assert.deepEqual(JSON.parse(state.raw).skills, [
    { gameId: "binary", skill: "place-values", latest: "independent", best: "independent" },
    { gameId: "hex", skill: "conversion", latest: "retry", best: "retry" },
  ]);
});

test("subscribers see same-tab writes and cross-tab changes, including clearing storage", (t) => {
  const state = installStorage(t);
  const seen: string[][] = [];
  const unsubscribe = learningProgress.subscribeToLearningProgress(() => {
    seen.push(getLearningProgress().map((entry) => entry.skill));
  });
  t.after(unsubscribe);
  recordLearningResult("binary", "place-values", "retry");
  state.notify("mata-hub:completed-games");
  state.notify(null, {});
  state.raw = JSON.stringify({
    version: 1,
    skills: [{ gameId: "hex", skill: "conversion", latest: "independent", best: "independent" }],
  });
  state.notify(LEARNING_PROGRESS_STORAGE_KEY);
  state.raw = null;
  state.notify(null);
  unsubscribe();
  state.notify(LEARNING_PROGRESS_STORAGE_KEY);
  assert.deepEqual(seen, [["place-values"], ["conversion"], []]);
});
