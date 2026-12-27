const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("a9", {
  version: () => ipcRenderer.invoke("app:version"),
  settings: {
    get: () => ipcRenderer.invoke("settings:get"),
    save: data => ipcRenderer.invoke("settings:save", data),
    test: data => ipcRenderer.invoke("provider:test", data)
  },
  ai: { ask: text => ipcRenderer.invoke("ai:ask", { text }) },
  tools: {
    systemInfo: () => ipcRenderer.invoke("tools:system-info"),
    openUrl: url => ipcRenderer.invoke("tools:open-url", url),
    chooseFolder: () => ipcRenderer.invoke("tools:choose-folder"),
    createTextFile: data => ipcRenderer.invoke("tools:create-text-file", data)
  },
  updates: {
    check: () => ipcRenderer.invoke("update:check"),
    download: () => ipcRenderer.invoke("update:download"),
    install: () => ipcRenderer.invoke("update:install"),
    on: (channel, callback) => {
      const allowed = ["update:status", "update:available", "update:progress", "update:downloaded", "update:error"];
      if (allowed.includes(channel)) ipcRenderer.on(channel, (_event, data) => callback(data));
    }
  }
});