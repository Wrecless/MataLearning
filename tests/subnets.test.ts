import assert from "node:assert/strict";
import test from "node:test";
import {
  getSubnetDetails,
  INITIAL_SUBNET_STATE,
  SUBNET_CHALLENGES,
  subnetReducer,
  type SubnetAction,
} from "../src/utils/subnets";

test("/24 retains the first three octets above the signed IPv4 boundary", () => {
  assert.deepEqual(getSubnetDetails("203.0.113.172", 24), {
    mask: "255.255.255.0",
    network: "203.0.113.0",
    broadcast: "203.0.113.255",
    firstHost: "203.0.113.1",
    lastHost: "203.0.113.254",
    usableHosts: 254,
  });
});

test("/25 starts a new block at .128 and reserves both endpoints", () => {
  assert.deepEqual(getSubnetDetails("198.51.100.128", 25), {
    mask: "255.255.255.128",
    network: "198.51.100.128",
    broadcast: "198.51.100.255",
    firstHost: "198.51.100.129",
    lastHost: "198.51.100.254",
    usableHosts: 126,
  });
  assert.equal(getSubnetDetails("198.51.100.127", 25)?.network, "198.51.100.0");
});

test("/26 covers .64 through .127 inclusively, including a broadcast input", () => {
  assert.deepEqual(getSubnetDetails("192.0.2.127", 26), {
    mask: "255.255.255.192",
    network: "192.0.2.64",
    broadcast: "192.0.2.127",
    firstHost: "192.0.2.65",
    lastHost: "192.0.2.126",
    usableHosts: 62,
  });
});

test("/27 and /23 handle partial octets anywhere in the address", () => {
  assert.deepEqual(getSubnetDetails("203.0.113.228", 27), {
    mask: "255.255.255.224",
    network: "203.0.113.224",
    broadcast: "203.0.113.255",
    firstHost: "203.0.113.225",
    lastHost: "203.0.113.254",
    usableHosts: 30,
  });
  assert.deepEqual(getSubnetDetails("10.0.3.0", 23), {
    mask: "255.255.254.0",
    network: "10.0.2.0",
    broadcast: "10.0.3.255",
    firstHost: "10.0.2.1",
    lastHost: "10.0.3.254",
    usableHosts: 510,
  });
});

test("unsigned arithmetic covers the entire space and a two-host subnet", () => {
  assert.deepEqual(getSubnetDetails("255.255.255.255", 0), {
    mask: "0.0.0.0",
    network: "0.0.0.0",
    broadcast: "255.255.255.255",
    firstHost: "0.0.0.1",
    lastHost: "255.255.255.254",
    usableHosts: 4294967294,
  });
  assert.equal(getSubnetDetails("255.255.255.255", 30)?.usableHosts, 2);
});

test("subnet details reject malformed addresses and unsupported prefixes", () => {
  for (const value of ["192.0.2", "192.0.2.256", "192.0.02.5", "192.0.2.5\n"]) {
    assert.equal(getSubnetDetails(value, 24), null);
  }
  for (const prefix of [-1, 24.5, 31, 32, 33, NaN]) {
    assert.equal(getSubnetDetails("192.0.2.5", prefix), null);
  }
});

const check = { type: "check", index: 0 } as const;

function play(...actions: SubnetAction[]) {
  return actions.reduce(
    (state, action) => subnetReducer(state, action, SUBNET_CHALLENGES.starter),
    INITIAL_SUBNET_STATE,
  );
}

test("blank and malformed inputs receive format feedback without costing a try", () => {
  assert.equal(play(check).feedback, "empty");
  const invalid = { type: "edit", index: 0, value: "192.0.2.256" } as const;
  const correct = { type: "edit", index: 0, value: " 192.0.2.0 " } as const;
  assert.equal(play(invalid, check).feedback, "invalid");
  assert.equal(play(check, invalid, check, correct, check).outcome, "independent");
});

test("a hint remains evidence of assistance after it is closed", () => {
  const hint = { type: "toggleHint", index: 0 } as const;
  const answer = { type: "edit", index: 0, value: "192.0.2.0" } as const;
  const state = play(hint, hint, answer, check);
  assert.equal(state.hintOpen, false);
  assert.equal(state.outcome, "assisted");
});

test("a well-formed wrong answer records retry and a correction records assisted success", () => {
  const wrong = { type: "edit", index: 0, value: "192.0.2.255" } as const;
  const next = { type: "next", index: 0 } as const;
  const answer = { type: "edit", index: 0, value: "192.0.2.0" } as const;
  assert.equal(play(wrong, check, next).index, 0);
  assert.equal(play(wrong, check).feedback, "incorrect");
  assert.equal(play(wrong, check).outcome, "retry");
  assert.equal(play(wrong, check, answer).feedback, null);
  assert.equal(play(wrong, check, answer, check).outcome, "assisted");
});

test("checks are idempotent and stale actions cannot carry answers to the next round", () => {
  const answer = { type: "edit", index: 0, value: "192.0.2.0" } as const;
  const next = { type: "next", index: 0 } as const;
  const solved = play(answer, check);
  assert.equal(solved.feedback, "correct");
  assert.strictEqual(subnetReducer(solved, check, SUBNET_CHALLENGES.starter), solved);
  assert.deepEqual(play(answer, check, next, next, answer, check), {
    ...INITIAL_SUBNET_STATE,
    index: 1,
  });
});

test("the count requires a whole decimal number before the final correct check completes a set", () => {
  const questions = [{ address: "198.51.100.127", prefix: 25, target: "usableHosts" }] as const;
  for (const value of ["126.0", "0x7e", "1.26e2", "-126", "2".repeat(18)]) {
    const candidate = subnetReducer(INITIAL_SUBNET_STATE, { type: "edit", index: 0, value }, questions);
    assert.equal(subnetReducer(candidate, check, questions).feedback, "invalid");
  }
  const candidate = subnetReducer(INITIAL_SUBNET_STATE, { type: "edit", index: 0, value: "126" }, questions);
  const complete = subnetReducer(candidate, check, questions);
  assert.equal(complete.feedback, "complete");
  assert.strictEqual(subnetReducer(complete, { type: "next", index: 0 }, questions), complete);
  assert.strictEqual(subnetReducer(complete, { type: "reset" }, questions), INITIAL_SUBNET_STATE);
});
