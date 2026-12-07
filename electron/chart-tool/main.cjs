const { app, BrowserWindow, ipcMain, dialog, shell } = require("electron");
const path = require("path");
const fs = require("fs");

const settingsFile = () => path.join(app.getPath("userData"), "settings.json");
const SKIP_DIRS = new Set(["node_modules", ".git"]);

function listFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) listFiles(full, out);
    } else if (entry.isFile()) {
      out.push({ name: entry.name, path: full, dir });
    }
  }
  return out;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    backgroundColor: "#14161b",
    title: "AeroGame 谱面导出工具",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, "dist", "index.html"));
}

// 每次都明确告诉系统对话框「从哪个文件夹打开」，并挂在主窗口上：
// 不给起始位置时 Windows 会沿用上一次的位置和上一次的文件夹名，容易选回上一个文件夹。
ipcMain.handle("pick-folder", async (e, opts) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const options = { properties: ["openDirectory", "createDirectory"] };
  if (opts && typeof opts.title === "string") options.title = opts.title;
  const start = opts && typeof opts.defaultPath === "string" ? opts.defaultPath : "";
  try {
    if (start && fs.statSync(start).isDirectory()) options.defaultPath = start;
  } catch { /* 文件夹已不存在：让系统自己决定起始位置 */ }
  const r = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options);
  const picked = r.canceled ? null : r.filePaths[0] ?? null;
  return picked ? path.normalize(picked) : null;
});
ipcMain.handle("list-files", (_e, dir) => listFiles(dir));
ipcMain.handle("read-file", (_e, p) => new Uint8Array(fs.readFileSync(p)));
ipcMain.handle("write-file", (_e, p, data) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, typeof data === "string" ? data : Buffer.from(data));
});
ipcMain.handle("delete-file", (_e, p) => fs.rmSync(p));
ipcMain.handle("join-path", (_e, dir, name) => path.join(dir, name));
ipcMain.handle("open-folder", (_e, dir) => shell.openPath(dir));
const readSettings = () => {
  try { return JSON.parse(fs.readFileSync(settingsFile(), "utf8")); } catch { return {}; }
};
ipcMain.handle("get-settings", readSettings);
// 合并写入：两个标签页各存各的文件夹，互不覆盖
ipcMain.handle("set-settings", (_e, s) => {
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify({ ...readSettings(), ...s }));
});

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
