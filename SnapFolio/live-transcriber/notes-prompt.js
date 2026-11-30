export function createNotesPrompt(transcript) {
  const cleanTranscript = transcript.trim();
  if (!cleanTranscript) {
    throw new Error("There is no transcript to prepare for notes.");
  }

  return `Turn this English lesson transcript into clear, useful study notes.

- Organize the material with short headings and concise bullet points.
- Keep important facts, definitions, examples, steps, and names from the transcript.
- Correct obvious transcription errors using context, but mark uncertain content instead of guessing.
- Add brief explanations for useful concepts; label added explanations so they are distinct from the speaker's words.
- End with key takeaways and any unanswered questions.

Transcript:
${cleanTranscript}`;
}
