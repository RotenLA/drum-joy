export interface ToolSettings { input?: string; output?: string; xmlDir?: string }

export interface Bridge {
  pickFolder(opts?: { title?: string; defaultPath?: string }): Promise<string | null>;
  listFiles(dir: string): Promise<{ name: string; path: string; dir: string }[]>;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: Uint8Array | string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  joinPath(dir: string, name: string): Promise<string>;
  openFolder(dir: string): Promise<void>;
  getSettings(): Promise<ToolSettings>;
  /** 与已保存的设置合并，只需传要改的项 */
  setSettings(s: ToolSettings): Promise<void>;
}

// ---- JUCE 桌面程序（native/chart-tool）：原生函数走 __juce__invoke / __juce__complete，
// 读文件直接从资源提供器取原始字节（/__fs/<路径>），写二进制用 base64。
type JuceBackend = {
  emitEvent(id: string, payload: unknown): void;
  addEventListener(id: string, fn: (payload: never) => void): unknown;
};

function toBase64(u8: Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const r = fr.result as string;
      resolve(r.slice(r.indexOf(",") + 1));
    };
    fr.onerror = () => reject(fr.error ?? new Error("编码失败"));
    fr.readAsDataURL(new Blob([u8 as BlobPart]));
  });
}

function juceBridge(): Bridge | undefined {
  const backend = (window as unknown as { __JUCE__?: { backend?: JuceBackend } }).__JUCE__?.backend;
  if (!backend) return undefined;
  const pending = new Map<number, (r: unknown) => void>();
  let next = 1;
  backend.addEventListener("__juce__complete", ((p: { promiseId: number; result: unknown }) => {
    const done = pending.get(p.promiseId);
    if (done) {
      pending.delete(p.promiseId);
      done(p.result);
    }
  }) as (payload: never) => void);
  const call = <T>(name: string, ...params: unknown[]): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const id = next++;
      pending.set(id, (r) => {
        if (r && typeof r === "object" && "__error" in r) reject(new Error(String((r as { __error: unknown }).__error)));
        else resolve(r as T);
      });
      backend.emitEvent("__juce__invoke", { name, params, resultId: id });
    });
  return {
    pickFolder: async (opts) => (await call<string | null>("pickFolder", opts?.title ?? "", opts?.defaultPath ?? "")) || null,
    listFiles: (dir) => call("listFiles", dir),
    readFile: async (path) => {
      const r = await fetch(new URL("/__fs/" + encodeURIComponent(path), location.href));
      if (!r.ok) throw new Error(`读不到文件：${path}`);
      return new Uint8Array(await r.arrayBuffer());
    },
    writeFile: async (path, data) => {
      if (typeof data === "string") await call("writeText", path, data);
      else await call("writeFile", path, await toBase64(data));
    },
    deleteFile: async (path) => { await call("deleteFile", path); },
    joinPath: (dir, name) => call("joinPath", dir, name),
    openFolder: async (dir) => { await call("openFolder", dir); },
    getSettings: async () => (await call<ToolSettings | null>("getSettings")) ?? {},
    setSettings: async (s) => { await call("setSettings", s); },
  };
}

export const bridge = (window as unknown as { chartTool?: Bridge }).chartTool ?? juceBridge();
