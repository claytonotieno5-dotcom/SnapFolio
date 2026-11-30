const path = require("node:path");
const {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  ipcMain,
  session,
  shell
} = require("electron");
const fs = require("node:fs/promises");

let authorizedSourceId = null;

async function getScreenSources() {
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: { width: 0, height: 0 }
  });

  return sources.map(({ id, name }) => ({ id, name }));
}

function createWindow() {
  const window = new BrowserWindow({
    width: 820,
    height: 720,
    minWidth: 640,
    minHeight: 560,
    title: "Live System Audio Transcriber",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  window.loadFile(path.join(__dirname, "dist", "index.html"));
  window.on("closed", () => {
    authorizedSourceId = null;
  });
}

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
    const sourceId = authorizedSourceId;
    authorizedSourceId = null;

    if (!request.videoRequested || !request.audioRequested || !sourceId) {
      callback(null);
      return;
    }

    try {
      const source = (await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width: 0, height: 0 }
      })).find((item) => item.id === sourceId);

      if (!source) {
        callback(null);
        return;
      }

      callback({ video: source, audio: "loopback" });
    } catch (error) {
      console.error("Could not start system audio capture:", error);
      callback(null);
    }
  });

  ipcMain.handle("screens:list", getScreenSources);
  ipcMain.handle("capture:authorize", async (_event, sourceId, consentGiven) => {
    if (consentGiven !== true || typeof sourceId !== "string") {
      throw new Error("Choose a screen and confirm the recording consent notice.");
    }

    const sources = await getScreenSources();
    if (!sources.some((source) => source.id === sourceId)) {
      throw new Error("The selected screen is no longer available. Refresh the screen list.");
    }

    authorizedSourceId = sourceId;
    return true;
  });
  ipcMain.handle("capture:revoke", () => {
    authorizedSourceId = null;
  });
  ipcMain.handle("transcript:save", async (_event, transcript) => {
    if (typeof transcript !== "string" || transcript.trim().length === 0) {
      throw new Error("There is no transcript to save yet.");
    }

    const result = await dialog.showSaveDialog({
      title: "Save lesson transcript",
      defaultPath: `lesson-transcript-${new Date().toISOString().slice(0, 10)}.txt`,
      filters: [{ name: "Text files", extensions: ["txt"] }]
    });

    if (!result.canceled && result.filePath) {
      await fs.writeFile(result.filePath, transcript, "utf8");
    }

    return !result.canceled;
  });
  ipcMain.handle("notes:open", async (_event, prompt) => {
    if (typeof prompt !== "string" || prompt.trim().length === 0) {
      throw new Error("There is no transcript to prepare for ChatGPT.");
    }

    await shell.openExternal("https://chatgpt.com/");
    clipboard.writeText(prompt);
    return true;
  });

  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
