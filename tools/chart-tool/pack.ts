/**
 * 单曲导出的落盘布局：
 *   Result/歌名/歌名.info.json   单独文件
 *   Result/歌名/歌名.png         单独文件（有封面时）
 *   Result/歌名/歌名.zip         三份谱面 + 合成伴奏 MP3
 */
import { zipSync, strToU8 } from "fflate";
import { safeExportFileStem } from "@/shared/chartExport";
import type { SongOutput } from "./pipeline";

export const RESULT_DIR = "Result";

export interface PackedSong {
  /** Result 下的歌曲文件夹名 */
  folder: string;
  files: { name: string; data: Uint8Array | string }[];
}

export function packSongOutput(out: SongOutput): PackedSong {
  const stem = safeExportFileStem(out.title);
  const files: PackedSong["files"] = [];
  const zipped: Record<string, [Uint8Array, { level: 0 | 6 }]> = {};
  for (const j of out.jsons) {
    if (j.name.endsWith(".info.json")) files.push({ name: j.name, data: j.text });
    else zipped[j.name] = [strToU8(j.text), { level: 6 }];
  }
  // MP3 本身已压缩，直接存储
  for (const a of out.audio) zipped[a.name] = [a.data, { level: 0 }];
  if (out.png && out.pngName) files.push({ name: out.pngName, data: out.png });
  files.push({ name: `${stem}.zip`, data: zipSync(zipped) });
  return { folder: stem, files };
}
