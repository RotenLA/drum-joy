const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("chartTool", {
  pickFolder: (opts) => ipcRenderer.invoke("pick-folder", opts),
  listFiles: (dir) => ipcRenderer.invoke("list-files", dir),
  readFile: (p) => ipcRenderer.invoke("read-file", p),
  writeFile: (p, data) => ipcRenderer.invoke("write-file", p, data),
  deleteFile: (p) => ipcRenderer.invoke("delete-file", p),
  joinPath: (dir, name) => ipcRenderer.invoke("join-path", dir, name),
  openFolder: (dir) => ipcRenderer.invoke("open-folder", dir),
  getSettings: () => ipcRenderer.invoke("get-settings"),
  setSettings: (s) => ipcRenderer.invoke("set-settings", s),
});
