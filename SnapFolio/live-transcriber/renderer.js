import { resampleMono } from "./audio-utils.js";
import { createNotesPrompt } from "./notes-prompt.js";

const MODEL_ID = "onnx-community/whisper-tiny.en";
const OUTPUT_SAMPLE_RATE = 16000;
const SEGMENT_SECONDS = 8;

const screenSelect = document.querySelector("#screen");
const consentCheckbox = document.querySelector("#consent");
const refreshButton = document.querySelector("#refresh");
const startButton = document.querySelector("#start");
const stopButton = document.querySelector("#stop");
const saveButton = document.querySelector("#save");
const enhanceNotesButton = document.querySelector("#enhance-notes");
const statusMessage = document.querySelector("#status");
const transcriptField = document.querySelector("#transcript");
const recordingBadge = document.querySelector("#recording-badge");

let recognizer;
let captureStream;
let audioContext;
let processor;
let mutedOutput;
let sourceNode;
let audioBuffer = [];
let bufferedSamples = 0;
let segmentInProgress = false;
let stopped = true;
let activeTranscriptionPromise = Promise.resolve();
let stopPromise;

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function updateStartAvailability() {
  startButton.disabled =
    !stopped || !consentCheckbox.checked || screenSelect.value.length === 0;
}

async function refreshScreens() {
  refreshButton.disabled = true;
  screenSelect.replaceChildren(new Option("Loading screens…", ""));

  try {
    const screens = await window.transcriber.listScreens();
    screenSelect.replaceChildren(
      new Option(
        screens.length ? "Select a screen" : "No screens found",
        ""
      )
    );

    for (const screen of screens) {
      screenSelect.add(new Option(screen.name, screen.id));
    }

    setStatus(
      screens.length
        ? "Choose a screen and confirm the consent notice to begin."
        : "No screen sources are available. Close other capture sessions and refresh."
    );
  } catch (error) {
    screenSelect.replaceChildren(new Option("Could not list screens", ""));
    setStatus(`Could not list screens: ${error.message}`, true);
  } finally {
    refreshButton.disabled = false;
    updateStartAvailability();
  }
}

async function loadRecognizer() {
  if (recognizer) {
    return recognizer;
  }

  setStatus("Loading the local English model. Audio capture has not started yet.");
  const { pipeline } = await import("@huggingface/transformers");
  recognizer = await pipeline("automatic-speech-recognition", MODEL_ID, {
    dtype: "q8"
  });
  return recognizer;
}

function appendTranscript(text) {
  const cleanText = text.trim();
  if (!cleanText) {
    return;
  }

  const timestamp = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });
  const line = `[${timestamp}] ${cleanText}`;
  transcriptField.value += `${transcriptField.value ? "\n" : ""}${line}`;
  transcriptField.scrollTop = transcriptField.scrollHeight;
  saveButton.disabled = false;
  enhanceNotesButton.disabled = false;
}

async function transcribeSegment(segment) {
  segmentInProgress = true;
  setStatus(
    stopped
      ? "Processing the final audio segment locally…"
      : "Capturing system audio · transcribing the latest segment locally…"
  );

  try {
    const audio = resampleMono(segment, audioContext.sampleRate, OUTPUT_SAMPLE_RATE);
    const result = await recognizer(audio);
    appendTranscript(result.text);
  } catch (error) {
    setStatus(`Transcription failed: ${error.message}`, true);
  } finally {
    segmentInProgress = false;
    processBufferedAudio();
  }
}

function takeSegment(sampleCount) {
  const segment = new Float32Array(sampleCount);
  let offset = 0;

  while (offset < sampleCount && audioBuffer.length > 0) {
    const first = audioBuffer[0];
    const count = Math.min(first.length, sampleCount - offset);
    segment.set(first.subarray(0, count), offset);
    offset += count;
    bufferedSamples -= count;

    if (count === first.length) {
      audioBuffer.shift();
    } else {
      audioBuffer[0] = first.subarray(count);
    }
  }

  return segment;
}

function processBufferedAudio() {
  if (stopped || !audioContext) {
    return;
  }

  const segmentSize = Math.floor(audioContext.sampleRate * SEGMENT_SECONDS);
  if (segmentInProgress || bufferedSamples < segmentSize) {
    return;
  }

  activeTranscriptionPromise = transcribeSegment(takeSegment(segmentSize));
}

function collectAudio(event) {
  const input = event.inputBuffer;
  const channelCount = input.numberOfChannels;
  const frameCount = input.length;
  const mono = new Float32Array(frameCount);

  for (let channel = 0; channel < channelCount; channel += 1) {
    const channelData = input.getChannelData(channel);
    for (let index = 0; index < frameCount; index += 1) {
      mono[index] += channelData[index] / channelCount;
    }
  }

  audioBuffer.push(mono);
  bufferedSamples += mono.length;
  processBufferedAudio();

  for (let channel = 0; channel < event.outputBuffer.numberOfChannels; channel += 1) {
    event.outputBuffer.getChannelData(channel).fill(0);
  }
}

function stopCapture(message = "Transcription stopped.") {
  if (stopPromise) {
    return stopPromise;
  }

  stopPromise = stopCaptureInternal(message).finally(() => {
    stopPromise = null;
  });
  return stopPromise;
}

async function stopCaptureInternal(message) {
  const shouldFlush = !stopped;
  stopped = true;
  stopButton.disabled = true;

  if (processor) {
    processor.onaudioprocess = null;
    processor.disconnect();
    processor = null;
  }
  if (sourceNode) {
    sourceNode.disconnect();
    sourceNode = null;
  }
  if (mutedOutput) {
    mutedOutput.disconnect();
    mutedOutput = null;
  }
  if (captureStream) {
    captureStream.getTracks().forEach((track) => track.stop());
    captureStream = null;
  }

  await activeTranscriptionPromise;
  if (shouldFlush && audioContext && bufferedSamples > 0) {
    activeTranscriptionPromise = transcribeSegment(takeSegment(bufferedSamples));
    await activeTranscriptionPromise;
  }

  if (audioContext && audioContext.state !== "closed") {
    await audioContext.close();
  }
  audioContext = null;
  audioBuffer = [];
  bufferedSamples = 0;
  segmentInProgress = false;
  activeTranscriptionPromise = Promise.resolve();
  recordingBadge.hidden = true;
  stopButton.disabled = true;
  refreshButton.disabled = false;
  await window.transcriber.revokeCapture();
  updateStartAvailability();
  consentCheckbox.disabled = false;
  screenSelect.disabled = false;
  setStatus(message);
}

async function startCapture() {
  if (!consentCheckbox.checked || !screenSelect.value) {
    setStatus("Choose a screen and confirm the consent notice before starting.", true);
    return;
  }

  startButton.disabled = true;
  refreshButton.disabled = true;

  try {
    await loadRecognizer();
    if (!consentCheckbox.checked) {
      throw new Error("Confirm the consent notice before starting capture.");
    }

    await window.transcriber.authorizeCapture(screenSelect.value, true);
    if (!consentCheckbox.checked) {
      await window.transcriber.revokeCapture();
      throw new Error("Confirm the consent notice before starting capture.");
    }

    consentCheckbox.disabled = true;
    screenSelect.disabled = true;
    captureStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true
    });

    const audioTrack = captureStream.getAudioTracks()[0];
    if (!audioTrack) {
      throw new Error("System audio was not available from the selected output.");
    }

    stopped = false;
    audioContext = new AudioContext();
    sourceNode = audioContext.createMediaStreamSource(
      new MediaStream([audioTrack])
    );
    processor = audioContext.createScriptProcessor(4096, 2, 1);
    mutedOutput = audioContext.createGain();
    mutedOutput.gain.value = 0;

    processor.onaudioprocess = collectAudio;
    sourceNode.connect(processor);
    processor.connect(mutedOutput);
    mutedOutput.connect(audioContext.destination);

    audioBuffer = [];
    bufferedSamples = 0;
    recordingBadge.hidden = false;
    stopButton.disabled = false;
    setStatus("Capturing system audio · transcription will appear in short segments.");
    captureStream.getTracks().forEach((track) => {
      track.addEventListener("ended", () => {
        if (!stopped) {
          void stopCapture("The screen/audio capture ended.");
        }
      }, { once: true });
    });
  } catch (error) {
    await stopCapture(`Could not start: ${error.message}`);
    setStatus(`Could not start: ${error.message}`, true);
  }
}

refreshButton.addEventListener("click", () => void refreshScreens());
screenSelect.addEventListener("change", updateStartAvailability);
consentCheckbox.addEventListener("change", updateStartAvailability);
startButton.addEventListener("click", () => void startCapture());
stopButton.addEventListener("click", () => void stopCapture());
saveButton.addEventListener("click", async () => {
  try {
    const saved = await window.transcriber.saveTranscript(transcriptField.value);
    if (saved) {
      setStatus("Transcript saved.");
    }
  } catch (error) {
    setStatus(`Could not save transcript: ${error.message}`, true);
  }
});

enhanceNotesButton.addEventListener("click", async () => {
  try {
    await window.transcriber.openNotes(createNotesPrompt(transcriptField.value));
    setStatus(
      "Transcript and prompt copied. ChatGPT opened—paste them there when ready."
    );
  } catch (error) {
    setStatus(`Could not prepare ChatGPT notes: ${error.message}`, true);
  }
});

void refreshScreens();
