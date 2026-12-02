import assert from "node:assert/strict";
import test from "node:test";
import { NETWORK_PRESETS, checkNetwork, networkReducer, startNetwork } from "../src/utils/buildNetwork";

const first = NETWORK_PRESETS.starter[0];

test("two PCs on the same /24 need a shared switch, not a gateway", () => {
  const [left, right] = first.initial.hosts;
  assert.equal(checkNetwork(first, first.initial).code, "missing-cable");
  assert.equal(checkNetwork(first, {
    ...first.initial,
    hosts: [{ ...left, switchId: "a" }, { ...right, switchId: "a" }],
  }).code, "direct");
});

test("a physical connection cannot repair a duplicate or a wrong /24 setup", () => {
  const duplicate = NETWORK_PRESETS.starter[1];
  const [left, right] = duplicate.initial.hosts;
  assert.equal(checkNetwork(duplicate, duplicate.initial).code, "duplicate-address");
  for (const [changes, expected] of [
    [{ address: "192.168.10.256" }, "invalid-address"],
    [{ address: "192.168.10.0" }, "reserved-address"],
    [{ address: "192.168.10.255" }, "reserved-address"],
    [{ address: "192.168.10.99", mask: "255.255.0.0" }, "wrong-mask"],
    [{ address: "192.168.11.99" }, "different-subnets"],
    [{ address: " 192.168.10.99 " }, "direct"],
  ] as const) {
    assert.equal(checkNetwork(duplicate, { ...duplicate.initial, hosts: [left, { ...right, ...changes }] }).code, expected);
  }
});

test("two subnets need correctly cabled local router ports and gateways in both directions", () => {
  const routed = NETWORK_PRESETS.starter[2];
  const [left, right] = routed.initial.hosts;
  const fixed = {
    hosts: [{ ...left, gateway: "192.168.10.1" }, { ...right, gateway: "192.168.20.1" }],
    portCables: ["a", "b"],
  } as const;
  assert.equal(checkNetwork(routed, routed.initial).code, "missing-router-cable");
  assert.equal(checkNetwork(routed, { ...fixed, portCables: ["b", "a"] }).code, "wrong-router-cable");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [fixed.hosts[0], { ...right, gateway: "192.168.10.1" }] }).code, "wrong-gateway");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [fixed.hosts[0], { ...right, gateway: "192.168.20.99" }] }).code, "wrong-gateway");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [{ ...fixed.hosts[0], address: "192.168.30.20" }, fixed.hosts[1]] }).code, "missing-router-subnet");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [{ ...fixed.hosts[0], address: "192.168.10.1" }, fixed.hosts[1]] }).code, "duplicate-address");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [fixed.hosts[0], { ...fixed.hosts[1], switchId: "a" }] }).code, "same-switch");
  assert.equal(checkNetwork(routed, { ...fixed, hosts: [fixed.hosts[0], { ...fixed.hosts[1], address: "192.168.10.22" }] }).code, "same-subnet");
  assert.equal(checkNetwork(routed, fixed).code, "routed");
  assert.equal(checkNetwork(routed, {
    hosts: [{ ...fixed.hosts[0], switchId: "b" }, { ...fixed.hosts[1], switchId: "a" }],
    portCables: ["b", "a"],
  }).code, "routed");
});

test("checks unlock only the current puzzle and feedback-assisted retries count as assisted", () => {
  let state = startNetwork("starter");
  assert.strictEqual(networkReducer(state, { type: "next", index: 0 }), state);
  state = networkReducer(state, { type: "check", index: 0 });
  assert.equal(state.result?.ok, false);
  state = networkReducer(state, { type: "host", index: 0, slot: 0, changes: { switchId: "a" } });
  assert.equal(state.result, null);
  state = networkReducer(state, { type: "host", index: 0, slot: 1, changes: { switchId: "a" } });
  state = networkReducer(state, { type: "check", index: 0 });
  assert.equal(state.result?.ok, true);
  assert.equal(state.result?.outcome, "assisted");
  assert.strictEqual(networkReducer(state, { type: "check", index: 0 }), state);
  assert.strictEqual(networkReducer(state, { type: "host", index: 0, slot: 1, changes: { switchId: "" } }), state);
  state = networkReducer(state, { type: "next", index: 0 });
  assert.equal(state.index, 1);
  assert.equal(state.result, null);
  assert.equal(state.hintUsed, false);
  assert.equal(state.hadFailure, false);
  assert.strictEqual(networkReducer(state, { type: "next", index: 0 }), state);
  assert.strictEqual(networkReducer(state, { type: "check", index: 0 }), state);
  assert.deepEqual(networkReducer(state, { type: "reset" }), startNetwork("starter"));
});

test("a first-time solution is independent unless a hint was opened", () => {
  for (const withHint of [false, true]) {
    let state = startNetwork("starter");
    if (withHint) {
      state = networkReducer(state, { type: "hint", index: 0 });
      state = networkReducer(state, { type: "hint", index: 0 });
    }
    state = networkReducer(state, { type: "host", index: 0, slot: 0, changes: { switchId: "a" } });
    state = networkReducer(state, { type: "host", index: 0, slot: 1, changes: { switchId: "a" } });
    state = networkReducer(state, { type: "check", index: 0 });
    assert.equal(state.result?.outcome, withHint ? "assisted" : "independent");
  }
});
