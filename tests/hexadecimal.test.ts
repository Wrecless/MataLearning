import assert from "node:assert/strict";
import test from "node:test";
import {
  HEX_CHALLENGES,
  hexadecimalReducer,
  INITIAL_HEX_STATE,
  parseConversionAnswer,
  type HexState,
} from "../src/utils/hexadecimal";

test("reads answers only in the requested base", () => {
  assert.equal(parseConversionAnswer(" 0x1a ", "hexadecimal"), 26);
  assert.equal(parseConversionAnswer("00011010", "binary"), 26);
  assert.equal(parseConversionAnswer(" 026 ", "decimal"), 26);
  assert.equal(parseConversionAnswer("0000", "binary"), 0);
  assert.equal(parseConversionAnswer("FFFF", "hexadecimal"), 65535);
  for (const [answer, base] of [
    ["", "decimal"], ["+26", "decimal"], ["2.6", "decimal"],
    ["2e1", "decimal"], ["0x1a", "decimal"], ["２６", "decimal"],
    ["0x", "hexadecimal"], ["1G", "hexadecimal"], ["1 A", "hexadecimal"],
    ["0b102", "binary"], ["102", "binary"], ["10 01", "binary"],
    ["9007199254740992", "decimal"],
  ] as const) assert.equal(parseConversionAnswer(answer, base), null, answer);
});

test("Starter and Stretch practise every conversion direction, then match a colour", () => {
  for (const preset of ["starter", "stretch"] as const) {
    const questions = HEX_CHALLENGES[preset];
    assert.deepEqual(questions.map((q) => q.kind === "colour" ? "rgb-colours" : q.skill), [
      "decimal-to-hexadecimal", "hexadecimal-to-decimal",
      "decimal-to-binary", "binary-to-decimal",
      "binary-to-hexadecimal", "hexadecimal-to-binary", "rgb-colours",
    ]);
    for (const question of questions) {
      assert.ok(question.hint && question.explanation);
    }
  }
  assert.notDeepEqual(HEX_CHALLENGES.starter, HEX_CHALLENGES.stretch);
});

test("empty and malformed answers do not advance or count as learning results", () => {
  const questions = HEX_CHALLENGES.starter;
  const reduce = (state: HexState, action: Parameters<typeof hexadecimalReducer>[2]) =>
    hexadecimalReducer(questions, state, action);
  const empty = reduce(INITIAL_HEX_STATE, { type: "check", index: 0 });
  assert.equal(empty.notice, "empty");
  assert.equal(empty.result, null);
  const typed = reduce(empty, { type: "edit", index: 0, answer: "1G" });
  const invalid = reduce(typed, { type: "check", index: 0 });
  assert.equal(invalid.notice, "invalid");
  assert.equal(invalid.result, null);
  assert.strictEqual(reduce(invalid, { type: "next", index: 0 }), invalid);
});

test("wrong checks record retry and subsequent success is assisted", () => {
  const questions = HEX_CHALLENGES.starter;
  let state = hexadecimalReducer(questions, INITIAL_HEX_STATE, { type: "edit", index: 0, answer: "26" });
  state = hexadecimalReducer(questions, state, { type: "check", index: 0 });
  assert.equal(state.phase, "incorrect");
  assert.deepEqual(state.result, { skill: "decimal-to-hexadecimal", outcome: "retry" });
  assert.strictEqual(hexadecimalReducer(questions, state, { type: "check", index: 0 }), state);
  assert.strictEqual(hexadecimalReducer(questions, state, { type: "next", index: 0 }), state);
  state = hexadecimalReducer(questions, state, { type: "edit", index: 0, answer: "0x1a" });
  state = hexadecimalReducer(questions, state, { type: "check", index: 0 });
  assert.deepEqual(state.result, { skill: "decimal-to-hexadecimal", outcome: "assisted" });
  assert.equal(state.phase, "correct");
});

test("closing a revealed hint still counts as assistance, and Next clears it", () => {
  const questions = HEX_CHALLENGES.starter;
  let state = hexadecimalReducer(questions, INITIAL_HEX_STATE, { type: "hint", index: 0 });
  state = hexadecimalReducer(questions, state, { type: "hint", index: 0 });
  assert.equal(state.hintOpen, false);
  state = hexadecimalReducer(questions, state, { type: "edit", index: 0, answer: "1A" });
  state = hexadecimalReducer(questions, state, { type: "check", index: 0 });
  assert.equal(state.result?.outcome, "assisted");
  state = hexadecimalReducer(questions, state, { type: "next", index: 0 });
  assert.equal(state.hintUsed, false);
  assert.equal(state.answer, "");
  assert.strictEqual(hexadecimalReducer(questions, state, { type: "next", index: 0 }), state);
  assert.strictEqual(hexadecimalReducer(questions, state, { type: "check", index: 0 }), state);
});

const solutions = {
  starter: ["1A", "12", "100101", "10", "C", "00110110", "180,40,100"],
  stretch: ["BE", "907", "10110110", "173", "157", "001111111101", "48,122,192"],
} as const;

for (const preset of ["starter", "stretch"] as const) {
  test(`${preset} completes only with the final RGB match and can replay`, () => {
    const questions = HEX_CHALLENGES[preset];
    let state = INITIAL_HEX_STATE;
    for (const [index, answer] of solutions[preset].entries()) {
      assert.equal(state.index, index);
      if (index === 6) {
        // The symmetric distractors catch swapping pairs, not guessing from colour alone.
        const swapped = preset === "starter" ? "100,40,180" : "192,122,48";
        state = hexadecimalReducer(questions, state, { type: "edit", index, answer: swapped });
        state = hexadecimalReducer(questions, state, { type: "check", index });
        assert.equal(state.phase, "incorrect");
        assert.equal(state.result?.outcome, "retry");
        assert.strictEqual(hexadecimalReducer(questions, state, { type: "next", index }), state);
      }
      state = hexadecimalReducer(questions, state, { type: "edit", index, answer });
      state = hexadecimalReducer(questions, state, { type: "check", index });
      assert.equal(state.result?.outcome, index < 6 ? "independent" : "assisted");
      assert.equal(state.phase, index < 6 ? "correct" : "complete");
      assert.strictEqual(hexadecimalReducer(questions, state, { type: "check", index }), state);
      assert.strictEqual(hexadecimalReducer(questions, state, { type: "edit", index, answer: "" }), state);
      if (index < 6) state = hexadecimalReducer(questions, state, { type: "next", index });
    }
    assert.strictEqual(hexadecimalReducer(questions, state, { type: "reset" }), INITIAL_HEX_STATE);
  });
}
