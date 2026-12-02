import assert from "node:assert/strict";
import test from "node:test";
import {
  challengePath,
  readChallengePreset,
} from "../src/utils/challengeLinks";

test("uses a known route and exact preset in teacher links", () => {
  assert.equal(
    challengePath("hexadecimal-hacker", "stretch"),
    "/games/hexadecimal-hacker?challenge=stretch",
  );
  assert.equal(
    challengePath("binary-builder", "starter"),
    "/games/binary-builder?challenge=starter",
  );
  assert.equal(challengePath("bubble-sort", "stretch"), null);
  assert.equal(challengePath("../network", "stretch"), null);
  assert.equal(challengePath("build-a-network", "unknown"), null);
});

test("unsupported, repeated and invalid presets fall back to ordinary play", () => {
  assert.equal(
    readChallengePreset(
      "subnet-challenge",
      new URLSearchParams("challenge=stretch"),
    ),
    "stretch",
  );
  assert.equal(
    readChallengePreset(
      "binary-builder",
      new URLSearchParams("challenge=starter"),
    ),
    "starter",
  );
  for (const [slug, query] of [
    ["binary-builder", ""],
    ["binary-builder", "challenge=Starter"],
    ["binary-builder", "challenge=starter&challenge=stretch"],
    ["bubble-sort", "challenge=stretch"],
  ]) {
    assert.equal(
      readChallengePreset(slug, new URLSearchParams(query)),
      undefined,
    );
  }
});
