const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("transcriber", {
  listScreens: () => ipcRenderer.invoke("screens:list"),
  authorizeCapture: (sourceId, consentGiven) =>
    ipcRenderer.invoke("capture:authorize", sourceId, consentGiven),
  revokeCapture: () => ipcRenderer.invoke("capture:revoke"),
  saveTranscript: (transcript) => ipcRenderer.invoke("transcript:save", transcript),
  openNotes: (prompt) => ipcRenderer.invoke("notes:open", prompt)
});
