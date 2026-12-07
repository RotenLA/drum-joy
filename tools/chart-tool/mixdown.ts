/**
 * 把 Bass / Other / Vocals 三条分轨合成一条伴奏（不含鼓），编码为 128kbps MP3。
 * 不裁切开头：三条轨都从 0ms 对齐相加，谱面时间轴保持不变。
 */
import { Mp3Encoder } from "@breezystack/lamejs";

const SAMPLE_RATE = 44100;
const KBPS = 128;
const FRAME = 1152;
const CODEC_DELAY = 1105;

function toInt16(src: Float32Array, gain: number): Int16Array {
  const out = new Int16Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const v = Math.max(-1, Math.min(1, (src[i] ?? 0) * gain));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

export async function mixToMp3(files: File[]): Promise<Uint8Array> {
  const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
  let left = new Float32Array(0);
  let right = new Float32Array(0);
  try {
    for (const file of files) {
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      if (buf.length > left.length) {
        const l = new Float32Array(buf.length);
        const r = new Float32Array(buf.length);
        l.set(left);
        r.set(right);
        left = l;
        right = r;
      }
      const cl = buf.getChannelData(0);
      const cr = buf.numberOfChannels > 1 ? buf.getChannelData(1) : cl;
      for (let i = 0; i < buf.length; i++) {
        left[i] = (left[i] ?? 0) + (cl[i] ?? 0);
        right[i] = (right[i] ?? 0) + (cr[i] ?? 0);
      }
    }
  } finally {
    void ctx.close();
  }
  if (!left.length) throw new Error("分轨解码失败，无法合成伴奏");

  // 相加后若超出满幅，整体等比压低，避免削波失真
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    const a = Math.abs(left[i] ?? 0);
    const b = Math.abs(right[i] ?? 0);
    if (a > peak) peak = a;
    if (b > peak) peak = b;
  }
  const gain = peak > 0.99 ? 0.99 / peak : 1;
  // MP3 编码+解码固有 1105 个采样（约 25ms）的延迟，这里预先抵掉，
  // 让解码后的伴奏与原分轨逐采样对齐（开头是预留小节，不会丢内容）
  const l16 = toInt16(left.subarray(CODEC_DELAY), gain);
  const r16 = toInt16(right.subarray(CODEC_DELAY), gain);

  const encoder = new Mp3Encoder(2, SAMPLE_RATE, KBPS);
  const parts: Uint8Array[] = [];
  let size = 0;
  const push = (chunk: Uint8Array) => {
    if (!chunk.length) return;
    const copy = new Uint8Array(chunk);
    parts.push(copy);
    size += copy.length;
  };
  for (let i = 0, n = 0; i < l16.length; i += FRAME, n++) {
    push(encoder.encodeBuffer(l16.subarray(i, i + FRAME), r16.subarray(i, i + FRAME)));
    if (n % 400 === 399) await new Promise((r) => setTimeout(r)); // 让界面有机会刷新
  }
  push(encoder.flush());
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
