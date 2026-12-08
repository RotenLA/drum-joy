import { describe, expect, it } from "vitest";
import { pureSongTitle, singleAudioFileName } from "../tools/chart-tool/pipeline";

describe("合成伴奏命名", () => {
  it("使用大写 S 的 _Single 后缀", () => {
    expect(singleAudioFileName("Happy New Year")).toBe("Happy New Year_Single.mp3");
  });
});

describe("导出文件用的歌名不带歌手", () => {
  it("去掉文件名里的「歌手 - 」前缀", () => {
    expect(pureSongTitle("ABBA - Happy New Year", "ABBA")).toBe("Happy New Year");
  });
  it("本来就是纯歌名时保持不变", () => {
    expect(pureSongTitle("Happy New Year", "ABBA")).toBe("Happy New Year");
    expect(pureSongTitle("aLIEz", null)).toBe("aLIEz");
  });
  it("歌名只是以歌手名开头时不误删", () => {
    expect(pureSongTitle("ABBAcadabra", "ABBA")).toBe("ABBAcadabra");
  });
});
