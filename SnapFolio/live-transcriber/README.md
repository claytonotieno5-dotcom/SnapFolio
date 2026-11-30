# Live System Audio Transcriber

A Windows desktop app that transcribes audio from the selected screen session's
system playback output. It does not capture microphone input or save raw audio.

## Run

1. Install Node.js 20.19 or newer.
2. From this folder, run `npm install`.
3. Run `npm start`.
4. On the first start, wait for the English Whisper model and ONNX runtime to
   download. These downloads do not contain meeting audio. Once cached, model
   inference runs locally and can work offline.
5. Select a screen, confirm that participants have agreed, and choose **Start
   transcription**. The app transcribes in short segments; choose **Stop** to
   end capture and **Save transcript** to export text.

Audio is handled locally by Transformers.js. The model downloads from Hugging
Face and the ONNX runtime downloads from jsDelivr; neither download contains or
transmits captured audio. Transcripts stay in the app until you choose to save
them. The app captures the Windows system playback mix, so
audio from wired or wireless output devices is included when that device is
playing through Windows. It does not capture the microphone.

After transcription, **Prepare notes in ChatGPT** copies the transcript and a
study-notes prompt, then opens ChatGPT in your browser. Paste the prompt yourself;
the app does not upload transcripts automatically. ChatGPT requires an internet
connection for this step.

## Notes

- The current model is English-only.
- Initial model download requires internet access; later inference is local.
- Transcription has a short processing delay and may be less accurate in noisy
  audio.
- Only capture a session when everyone whose speech may be heard has agreed.
