import { useEffect, useState } from "react";
import { buildMusicXmlExport, parseMusicXmlDrums } from "@/shared/musicXmlChart";
import { chartFileName } from "@/shared/chartExport";
import type { Bridge } from "./bridge";

/** 是否额外生成 `原名.info.json`；默认只输出 `原名 - A - game.json` */
const WRITE_INFO_JSON = false;

interface XmlRow {
  name: string;
  path: string;
  dir: string;
  state: "wait" | "run" | "done" | "fail";
  step: string;
}

const XML_RE = /\.(musicxml|xml)$/i;

/** 遍历文件夹，把每个 MusicXML 就地转换为 `原名 - A - game.json` 并删除原 XML */
export function XmlTab({ bridge }: { bridge: Bridge }) {
  const [dir, setDir] = useState("");
  const [rows, setRows] = useState<XmlRow[]>([]);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    void bridge.getSettings().then((s) => { if (s.xmlDir) void scan(s.xmlDir); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function scan(folder: string) {
    setDir(folder);
    setFinished(false);
    try {
      const list = await bridge.listFiles(folder);
      setRows(
        list
          .filter((f) => XML_RE.test(f.name))
          .sort((a, b) => a.path.localeCompare(b.path, "zh-CN", { numeric: true }))
          .map((f) => ({ name: f.name, path: f.path, dir: f.dir, state: "wait", step: "等待" })),
      );
    } catch {
      setRows([]);
    }
  }

  async function pick() {
    const picked = await bridge.pickFolder({ title: "选择包含 XML 鼓谱的文件夹", defaultPath: dir });
    if (!picked) return;
    await bridge.setSettings({ xmlDir: picked });
    await scan(picked);
  }

  const update = (i: number, patch: Partial<XmlRow>) =>
    setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function run() {
    setRunning(true);
    setFinished(false);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      if (row.state === "done") continue;
      update(i, { state: "run", step: "转换中" });
      try {
        const base = row.name.replace(XML_RE, "");
        const xml = new TextDecoder().decode(await bridge.readFile(row.path));
        const chart = parseMusicXmlDrums(xml, base);
        const chartName = chartFileName(base, "A");
        const files = buildMusicXmlExport(chart, base).filter((f) => WRITE_INFO_JSON || f.name === chartName);
        if (!files.some((f) => f.name === chartName)) throw new Error("未生成谱面");
        for (const f of files) await bridge.writeFile(await bridge.joinPath(row.dir, f.name), f.text);
        // 只有 JSON 全部写入成功后才删除原 XML
        await bridge.deleteFile(row.path);
        update(i, { state: "done", step: `${chartName} · ${chart.notes.length} 个音符 · ${chart.measureCount} 小节 · ${chart.bpm} BPM · 已删除 XML` });
      } catch (e) {
        update(i, { state: "fail", step: `失败（XML 已保留）：${(e as Error).message}` });
      }
    }
    setRunning(false);
    setFinished(true);
  }

  const done = rows.filter((r) => r.state === "done").length;
  const failed = rows.filter((r) => r.state === "fail").length;
  const pending = rows.filter((r) => r.state !== "done").length;
  const rel = (p: string) => (p.startsWith(dir) ? p.slice(dir.length).replace(/^[\\/]/, "") : p) || ".";

  return (
    <>
      <div className="pick">
        <button disabled={running} onClick={() => void pick()}>选择文件夹</button>
        <span className="path">{dir || "未选择"}</span>
      </div>
      <div className="hint">
        会遍历所选文件夹及所有子文件夹，把每个 XML 转成同一文件夹下的「原名 - A - game.json」，转换成功后删除原 XML。
      </div>

      <div className="list">
        {rows.length === 0 && <div className="empty">{dir ? "这个文件夹里没有找到 XML 文件" : "选择文件夹后，这里会列出找到的 XML 鼓谱"}</div>}
        {rows.map((r, i) => (
          <div key={r.path} className={`row xml ${r.state}`}>
            <span className="idx">{i + 1}</span>
            <div className="title">{r.name}</div>
            <div className="files">{rel(r.dir)}</div>
            <div className="step">{r.step}</div>
          </div>
        ))}
      </div>

      <div className="foot">
        <span>共 {rows.length} 个 XML{running || finished ? `，完成 ${done}，失败 ${failed}` : ""}</span>
        {finished && dir && <button onClick={() => void bridge.openFolder(dir)}>打开文件夹</button>}
        <button className="primary" disabled={running || pending === 0} onClick={() => void run()}>
          {running ? "转换中…" : "开始转换并删除 XML"}
        </button>
      </div>
    </>
  );
}
