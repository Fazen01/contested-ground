import type { Recipe } from './sounds.ts';

export const RATE = 24000;
/** Puts samples made by `synth` into a buffer that can be played. */
export function toBuffer(ctx: BaseAudioContext, samples: Float32Array<ArrayBuffer>): AudioBuffer {
  const b = ctx.createBuffer(1, samples.length, RATE);
  b.copyToChannel(samples, 0);
  return b;
}
/**
 * Temporary sounds made with arithmetic, so that the game can be heard before the real recordings exist.
 * They are placeholders on purpose: right length, right place, right loudness, nothing more.
 */
export function synth(r: Recipe, loop: boolean, variant: number): Float32Array<ArrayBuffer> {
  const rate = RATE;
  let seed = 1 + variant * 7919;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  const white = () => rnd() * 2 - 1;
  const length = loop ? 8 : Math.max(0.08, 'length' in r ? r.length * 2.2 + 0.1 : r.of === 'aircraft' || r.of === 'whisper' || r.of === 'groan' ? r.seconds : r.of === 'voice' ? 0.25 + r.syllables * 0.17 : 1.6);
  const n = Math.floor(length * rate);
  const out = new Float32Array(n);
  /** One-pole low-pass filters as closures. */
  const low = (hz: number) => {
    let y = 0;
    const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
    return (x: number, f?: number) => (y += ((f === undefined ? k : 1 - Math.exp((-2 * Math.PI * f) / rate)) * (x - y)));
  };
  const v = 0.92 + rnd() * 0.16;
  if (r.of === 'shot') {
    const a = low(5200);
    const b = low(900);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const crack = a(white()) * Math.exp(-t / 0.011) * r.crack * 1.4;
      const air = b(white()) * Math.exp(-t / (r.length * 0.45)) * 1.5;
      phase += (2 * Math.PI * r.body * v * (0.45 + 0.55 * Math.exp(-t / 0.02))) / rate;
      out[i] = crack + air + Math.sin(phase) * Math.exp(-t / (r.length * 0.3)) * r.low * 0.8;
    }
  } else if (r.of === 'boom') {
    const a = low(3800);
    const b = low(r.low * 5);
    const c = low(2400);
    let phase = 0;
    let clod = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      phase += (2 * Math.PI * r.low * v * (0.6 + Math.exp(-t / 0.05))) / rate;
      if (t > 0.18 && rnd() < 0.0022 * r.debris * Math.exp(-t / r.length)) clod = 0.5;
      clod *= 0.994;
      out[i] = a(white()) * Math.exp(-t / 0.02) * r.crack * 1.5 + b(white()) * Math.exp(-t / (r.length * 0.5)) * 2.6
        + Math.sin(phase) * Math.exp(-t / (r.length * 0.35)) + c(white()) * clod * r.debris;
    }
  } else if (r.of === 'whoosh') {
    const a = low(1000);
    const b = low(300);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, i / rate / r.length);
      const f = r.from + (r.to - r.from) * t;
      phase += (2 * Math.PI * f) / rate;
      const x = a(white(), f) - b(white(), f * 0.4);
      const env = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8;
      out[i] = (x * 0.9 + Math.sin(phase) * (r.tone ?? 0) * 0.35) * env;
    }
  } else if (r.of === 'aircraft') {
    // It flies past at 130 m a second and 90 m away: louder, higher and clearer while it comes, and all of that at once the other way round.
    const a = low(1500);
    const b = low(1500);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const s = 130 * (i / rate - r.seconds * 0.62);
      const d = Math.hypot(90, s);
      phase += (2 * Math.PI * r.freq * v) / (1 + ((130 * s) / d) / 343) / rate;
      let engine = 0;
      for (let k = 1; k <= 9; k++) engine += Math.sin(phase * k + k * k) / k ** 0.6;
      const cut = 6500 * Math.exp(-d / 330) + 220;
      out[i] = b(a(engine * 0.5 + white() * 0.9, cut), cut) * (90 / d) * Math.min(1, i / rate / 0.6, (n - i) / rate / 0.6);
    }
  } else if (r.of === 'tick') {
    const a = low(r.freq * 1.6);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const again = r.length > 0.05 && r.noise < 0.9 ? Math.max(0, t - 0.11) : -1;
      const env = Math.exp(-t / (r.length * 0.4)) + (again > 0 ? Math.exp(-again / (r.length * 0.4)) : 0);
      out[i] = (Math.sin(2 * Math.PI * r.freq * v * t) * (1 - r.noise) + a(white()) * r.noise * 1.5) * env;
    }
  } else if (r.of === 'metal') {
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      let s = 0;
      for (const [k, m] of [[1, 1], [2.76, 0.6], [5.4, 0.35], [8.9, 0.2]] as const) s += Math.sin(2 * Math.PI * r.freq * v * k * t) * m * Math.exp((-t * (1 + k * 0.6)) / r.length * 2);
      out[i] = s * 0.5 + white() * Math.exp(-t / 0.006) * 0.4;
    }
  } else if (r.of === 'motor') {
    const a = low(700);
    const f = Math.round(r.freq * length) / length;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const wob = 1 + Math.sin(2 * Math.PI * (2 / length) * t) * 0.02;
      let s = 0;
      for (let k = 1; k <= 7; k++) s += Math.sin(2 * Math.PI * f * k * t * (k === 1 ? 1 : 1) + k * wob) / k;
      const clank = Math.max(0, Math.sin(2 * Math.PI * (Math.round(f / 6 * length) / length) * t)) ** 12;
      out[i] = a(s * 0.6 + white() * r.rough * (0.7 + clank)) * 1.3;
    }
  } else if (r.of === 'wind' || r.of === 'rain') {
    const f = r.of === 'wind' ? r.freq : 5200;
    const gust = r.of === 'wind' ? r.gust : 0.08;
    const a = low(f);
    const b = low(f * 0.35);
    for (let i = 0; i < n; i++) {
      const t = i / rate / length;
      const g = 1 - gust * 0.5 + gust * 0.5 * Math.sin(2 * Math.PI * t) * Math.sin(2 * Math.PI * 3 * t + 1);
      const x = white();
      out[i] = (a(x, f * (0.7 + g * 0.5)) - b(x) * 0.6) * g * (r.of === 'wind' ? 2.4 : 0.9);
      if (r.of === 'rain' && rnd() < 0.0016) out[i] = out[i]! + white() * 0.6;
    }
  } else if (r.of === 'birds') {
    const a = low(260);
    for (let i = 0; i < n; i++) out[i] = a(white()) * 0.35;
    const songs = Math.round(r.rate * length);
    for (let s = 0; s < songs; s++) {
      const from = Math.floor(rnd() * (n - rate));
      const base = r.low + rnd() * (r.high - r.low);
      const loud = 0.05 + rnd() ** 3 * 0.35;
      const notes = 2 + Math.floor(rnd() * 6);
      const step = 0.055 + rnd() * 0.08;
      for (let k = 0; k < notes; k++) {
        const f0 = base * (0.85 + rnd() * 0.3);
        const bend = (rnd() - 0.5) * 0.35;
        const len = Math.floor(step * 0.75 * rate);
        let phase = 0;
        for (let i = 0; i < len; i++) {
          const j = from + Math.floor(k * step * rate) + i;
          if (j >= n) break;
          phase += (2 * Math.PI * f0 * (1 + (bend * i) / len)) / rate;
          out[j] = out[j]! + Math.sin(phase) * Math.sin((Math.PI * i) / len) ** 2 * loud;
        }
      }
    }
  } else if (r.of === 'crickets') {
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const pulse = Math.max(0, Math.sin(2 * Math.PI * 17 * t)) ** 3 * (Math.sin(2 * Math.PI * 0.625 * t) > -0.2 ? 1 : 0);
      out[i] = Math.sin(2 * Math.PI * 4300 * t) * pulse * 0.16 + white() * 0.012;
    }
  } else if (r.of === 'fire') {
    const a = low(420);
    let snap = 0;
    for (let i = 0; i < n; i++) {
      if (rnd() < 0.0009) snap = 0.3 + rnd() * 0.6;
      snap *= 0.985;
      out[i] = a(white()) * 1.1 + white() * snap;
    }
  } else if (r.of === 'steps') {
    const a = low(900 + (1 - r.soft) * 2500);
    let env = 0;
    let next = 0;
    for (let i = 0; i < n; i++) {
      if (i >= next) {
        env = 0.4 + rnd() * 0.6;
        next = i + (rate / r.rate) * (0.6 + rnd() * 0.8);
      }
      env *= 1 - 1 / (0.045 * rate * (0.6 + r.soft));
      out[i] = a(white()) * env * 1.6 * (loop ? 1 : Math.exp((-i / n) * 3));
    }
  } else if (r.of === 'groan') {
    // A voice that sinks, trembles a little and ends in breath.
    const mouth = low(620);
    const chest = low(900);
    const air = low(1800);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const k = t / r.seconds;
      phase = (phase + (r.pitch * v * (1.12 - 0.3 * k) * (1 + 0.025 * Math.sin(t * 34 + variant))) / rate) % 1;
      const tone = chest(mouth(phase * 2 - 1, 560 - 200 * k));
      const env = Math.min(1, t / 0.16) * Math.max(0, 1 - k) ** 0.8;
      out[i] = (tone * (1 - 0.5 * k) + air(white()) * (0.1 + 0.3 * k)) * env * 1.5;
    }
  } else if (r.of === 'whisper') {
    // Breath without a voice: noise that opens and closes five times a second, brighter for the hissing sounds. The second man answers after a pause, further away.
    const parts = [{ from: 0.1, to: 1.35, loud: 1, dull: 1 }, { from: 1.85 + rnd() * 0.2, to: 2.8, loud: 0.6, dull: 0.75 }];
    const top = low(4200);
    const bottom = low(1100);
    const beats = Array.from({ length: 24 }, () => [0.35 + rnd() * 0.65, 1900 + rnd() * 3000, rnd()] as const);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const p = parts.find((q) => t >= q.from && t < q.to);
      const x = white();
      if (!p) { top(x, 2000); bottom(x); out[i] = 0; continue; }
      const at = (t - p.from) * 5.2 * v;
      const [loud, bright, gap] = beats[(Math.floor(at) + (p.loud < 1 ? 12 : 0)) % 24]!;
      const shape = Math.sin(Math.PI * (at % 1)) ** 1.3 * (gap < 0.16 ? 0.1 : 1);
      out[i] = (top(x, bright * p.dull) - bottom(x)) * shape * loud * p.loud * 2.2;
    }
  } else if (r.of === 'voice') {
    const a = low(1500);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      const s = Math.floor((t - 0.02) / 0.17);
      const in01 = ((t - 0.02) / 0.17) % 1;
      if (s < 0 || s >= r.syllables) { out[i] = 0; continue; }
      const f = r.pitch * v * (1 + r.urgency * 0.5) * (1 - 0.12 * s) * (1.08 - in01 * 0.16);
      phase = (phase + f / rate) % 1;
      const formant = 500 + ((s * 397 + variant * 211) % 700);
      out[i] = a((phase * 2 - 1) * 0.7 + white() * 0.12, formant) * Math.sin(Math.PI * in01) ** 0.6 * 1.6;
    }
  } else {
    const a = low(6000);
    const b = low(1200);
    for (let i = 0; i < n; i++) {
      const t = i / rate / r.length;
      const x = white();
      out[i] = t > 1 ? 0 : (a(x) - b(x)) * Math.sin(Math.PI * t) ** 1.4 * (0.6 + 0.4 * Math.sin(t * 31 + variant));
    }
  }
  let peak = 0;
  for (const x of out) peak = Math.max(peak, Math.abs(x));
  const k = peak > 0 ? 0.85 / peak : 0;
  const fade = loop ? Math.floor(0.4 * rate) : 0;
  const m = n - fade;
  const data = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    // Loops: the last part is mixed into the first, so that nothing clicks at the seam.
    const f = fade && i < fade ? i / fade : 1;
    data[i] = (out[i]! * f + (f < 1 ? out[m + i]! * (1 - f) : 0)) * k * (loop ? 1 : Math.min(1, (n - i) / 300));
  }
  return data;
}

/** The echo of open country: a few answers from hedges and houses, then a soft tail. */
export function countryEcho(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(2, Math.floor(rate * 2.4), rate);
  for (let c = 0; c < 2; c++) {
    const d = buffer.getChannelData(c);
    let seed = 99 + c * 31;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      y += 0.16 * Math.exp(-t * 0.8) * (rnd() * 2 - 1 - y);
      d[i] = y * Math.exp(-t / 0.55) * 0.5 * Math.min(1, t / 0.04);
    }
    for (let e = 0; e < 9; e++) {
      const at = Math.floor((0.07 + rnd() * 0.75) * rate);
      const loud = 0.5 * Math.exp((-at / rate) * 2.4);
      for (let i = 0; i < 700 && at + i < d.length; i++) d[at + i] = d[at + i]! + (rnd() * 2 - 1) * loud * Math.exp(-i / 160);
    }
  }
  return buffer;
}
