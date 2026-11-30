import test from "node:test";
import assert from "node:assert/strict";

import { createNotesPrompt } from "../notes-prompt.js";

test("creates a notes prompt that preserves the transcript", () => {
  const transcript = "  Photosynthesis uses light energy.  ";
  const prompt = createNotesPrompt(transcript);

  assert.match(prompt, /clear, useful study notes/);
  assert.match(prompt, /label added explanations/);
  assert.ok(prompt.endsWith("Transcript:\nPhotosynthesis uses light energy."));
});

test("rejects an empty transcript", () => {
  assert.throws(() => createNotesPrompt("  \n "), /no transcript/);
});
