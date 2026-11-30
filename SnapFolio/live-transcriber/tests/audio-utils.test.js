import test from "node:test";
import assert from "node:assert/strict";

import { resampleMono } from "../audio-utils.js";

test("resamples a constant signal to the requested sample count", () => {
  const input = new Float32Array(48000).fill(0.25);
  const output = resampleMono(input, 48000, 16000);

  assert.equal(output.length, 16000);
  assert.ok(output.every((sample) => Math.abs(sample - 0.25) < 0.00001));
});

test("returns an empty buffer for empty input", () => {
  assert.equal(resampleMono(new Float32Array(), 48000, 16000).length, 0);
});

test("rejects invalid sample rates", () => {
  assert.throws(() => resampleMono(new Float32Array(4), 0, 16000), /sample rates/);
});
