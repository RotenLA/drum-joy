import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { packSongOutput, RESULT_DIR } from "../tools/chart-tool/pack";
import { sha1Hex } from "../tools/chart-tool/sha1";

describe("单曲导出布局", () => {
  const out = {
    title: "Happy New Year",
    bpm: 100,
    jsons: [
      { name: "Happy New Year.info.json", text: "{\"i\":1}" },
      { name: "Happy New Year - A - game.json", text: "{\"a\":1}" },
      { name: "Happy New Year - B - game.json", text: "{\"b\":1}" },
      { name: "Happy New Year - C - game.json", text: "{\"c\":1}" },
    ],
    audio: [{ name: "Happy New Year_Single.mp3", data: new Uint8Array([1, 2, 3]) }],
    pngName: "Happy New Year.png",
    png: new Uint8Array([9]),
  };

  it("结果放在 Result 下以歌名命名的文件夹", () => {
    expect(RESULT_DIR).toBe("Result");
    expect(packSongOutput(out).folder).toBe("Happy New Year");
  });

  it("info 和封面是单独文件，三份谱面和 mp3 在压缩包里", () => {
    const packed = packSongOutput(out);
    expect(packed.files.map((f) => f.name).sort()).toEqual(
      ["Happy New Year.info.json", "Happy New Year.png", "Happy New Year.zip"].sort(),
    );
    const zip = packed.files.find((f) => f.name.endsWith(".zip"))!.data as Uint8Array;
    const entries = unzipSync(zip);
    expect(Object.keys(entries).sort()).toEqual(
      [
        "Happy New Year - A - game.json",
        "Happy New Year - B - game.json",
        "Happy New Year - C - game.json",
        "Happy New Year_Single.mp3",
      ].sort(),
    );
    expect(strFromU8(entries["Happy New Year - B - game.json"]!)).toBe("{\"b\":1}");
    expect(Array.from(entries["Happy New Year_Single.mp3"]!)).toEqual([1, 2, 3]);
  });

  it("没有封面时不写封面文件", () => {
    const packed = packSongOutput({ ...out, png: null, pngName: null });
    expect(packed.files.some((f) => f.name.endsWith(".png"))).toBe(false);
  });
});

describe("歌曲 ID 哈希", () => {
  it("与标准 SHA-1 一致", () => {
    expect(sha1Hex("abc")).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(sha1Hex("新年快乐 Happy New Year ".repeat(5))).toBe("acff0dbeca12240d447d174e08a48bb4161d5a73");
  });
});
