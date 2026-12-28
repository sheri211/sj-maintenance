const { contextBridge, ipcRenderer } = require("electron");

if (ipcRenderer.sendSync("sj:secure")) {
  contextBridge.exposeInMainWorld("SJStore", {
    load: () => ipcRenderer.sendSync("sj:load"),
    save: text => ipcRenderer.sendSync("sj:save", text),
    // Auth refresh tokens use a separate encrypted file, never the core-record JSON file.
    loadSession: () => ipcRenderer.sendSync("sj:session-load"),
    saveSession: text => ipcRenderer.sendSync("sj:session-save", text),
  });
  contextBridge.exposeInMainWorld("SJSessionStore", {
    load: () => ipcRenderer.sendSync("sj:session-load"),
    save: text => ipcRenderer.sendSync("sj:session-save", text),
  });
}
