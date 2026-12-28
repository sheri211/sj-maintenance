const { contextBridge, ipcRenderer } = require("electron");

if (ipcRenderer.sendSync("sj:secure")) {
  contextBridge.exposeInMainWorld("SJStore", {
    load: () => ipcRenderer.sendSync("sj:load"),
    save: text => ipcRenderer.sendSync("sj:save", text),
  });
}
