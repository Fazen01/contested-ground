import type { Take } from './check.ts';

/** Packs a finished sound as a file: Opus in an Ogg box where the browser can do that, otherwise WAV. Used only by the sound bench. */
export async function pack(t: Take): Promise<{ bytes: Uint8Array<ArrayBuffer>; ending: 'ogg' | 'wav' }> {
  const ogg = t.rate === 48000 ? await opus(t).catch(() => null) : null;
  return ogg ? { bytes: ogg, ending: 'ogg' } : { bytes: wav(t), ending: 'wav' };
}

export function wav(t: Take): Uint8Array<ArrayBuffer> {
  const wide = t.parts.length;
  const n = t.parts[0]!.length;
  const bytes = new Uint8Array(44 + n * wide * 2);
  const v = new DataView(bytes.buffer);
  const word = (at: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  word(0, 'RIFF'); v.setUint32(4, bytes.length - 8, true); word(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, wide, true); v.setUint32(24, t.rate, true);
  v.setUint32(28, t.rate * wide * 2, true); v.setUint16(32, wide * 2, true); v.setUint16(34, 16, true);
  word(36, 'data'); v.setUint32(40, n * wide * 2, true);
  for (let i = 0, at = 44; i < n; i++) for (const p of t.parts) { v.setInt16(at, Math.round(Math.max(-1, Math.min(1, p[i]!)) * 32767), true); at += 2; }
  return bytes;
}

async function opus(t: Take): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const wide = t.parts.length;
  const config: AudioEncoderConfig = { codec: 'opus', sampleRate: 48000, numberOfChannels: wide, bitrate: wide > 1 ? 144000 : 96000 };
  if (!(await AudioEncoder.isConfigSupported(config)).supported) return null;
  const packets: { data: Uint8Array; samples: number }[] = [];
  let head: Uint8Array | null = null;
  let wrong: unknown = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const d = meta?.decoderConfig?.description;
      if (d) head = new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer : (d as ArrayBuffer).slice(0));
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      packets.push({ data, samples: Math.round(((chunk.duration ?? 20000) * 48000) / 1e6) });
    },
    error: (e) => { wrong = e; },
  });
  encoder.configure(config);
  const n = t.parts[0]!.length;
  // A little silence at the end, so that the last sound comes out of the encoder as well. The player cuts it off again.
  const all = new Float32Array((n + 960) * wide);
  t.parts.forEach((p, c) => all.set(p, c * (n + 960)));
  const data = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n + 960, numberOfChannels: wide, timestamp: 0, data: all });
  encoder.encode(data);
  data.close();
  await encoder.flush();
  encoder.close();
  if (wrong || !packets.length) return null;
  return box(head ?? opusHead(wide, 312), packets, n);
}

const opusHead = (wide: number, skip: number): Uint8Array => new Uint8Array([...'OpusHead'].map((c) => c.charCodeAt(0)).concat([1, wide, skip & 255, skip >> 8, 0x80, 0xbb, 0, 0, 0, 0, 0]));

/** An Ogg file: pages with a number, a time and a checksum. */
export function box(head: Uint8Array, packets: { data: Uint8Array; samples: number }[], length: number): Uint8Array<ArrayBuffer> {
  const skip = head[10]! | (head[11]! << 8);
  const text = new TextEncoder();
  const tags = new Uint8Array([...text.encode('OpusTags'), 5, 0, 0, 0, ...text.encode('bench'), 0, 0, 0, 0]);
  const pages: Uint8Array[] = [];
  const page = (inside: Uint8Array[], granule: number, kind: number): void => {
    const lacing = inside.flatMap((p) => [...Array<number>(Math.floor(p.length / 255)).fill(255), p.length % 255]);
    const out = new Uint8Array(27 + lacing.length + inside.reduce((a, p) => a + p.length, 0));
    const v = new DataView(out.buffer);
    out.set(text.encode('OggS'));
    out[5] = kind;
    v.setUint32(6, granule >>> 0, true);
    v.setUint32(10, Math.floor(granule / 2 ** 32), true);
    v.setUint32(14, 0x636f6e74, true);
    v.setUint32(18, pages.length, true);
    out[26] = lacing.length;
    out.set(lacing, 27);
    let at = 27 + lacing.length;
    for (const p of inside) { out.set(p, at); at += p.length; }
    v.setUint32(22, checksum(out), true);
    pages.push(out);
  };
  page([head], 0, 2);
  page([tags], 0, 0);
  // What the encoder needed to get going is skipped, and the silence at the end is cut off.
  const end = skip + length;
  let done = 0;
  for (let i = 0; i < packets.length && done < end;) {
    const inside: Uint8Array[] = [];
    while (i < packets.length && inside.length < 40 && done < end) { inside.push(packets[i]!.data); done += packets[i]!.samples; i++; }
    page(inside, Math.min(done, end), done >= end || i === packets.length ? 4 : 0);
  }
  const all = new Uint8Array(pages.reduce((a, p) => a + p.length, 0));
  pages.reduce((at, p) => { all.set(p, at); return at + p.length; }, 0);
  return all;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});
const checksum = (d: Uint8Array): number => d.reduce((crc, b) => ((crc << 8) ^ TABLE[((crc >>> 24) ^ b) & 255]!) >>> 0, 0);
