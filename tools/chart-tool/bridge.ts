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

export const bridge = (window as unknown as { chartTool?: Bridge }).chartTool;
