import type { SoundDef } from './sounds.ts';
import { fallsShort } from './loud.ts';

/**
 * Listens to a new recording for the sound bench: what is wrong with it, said in plain words, and the repairs that a machine may do.
 * Only numbers in here, no browser, so that the tests can use it.
 */
/** `cuts`: places that were cut off flat in the file itself, counted before its rate was changed (that rounds them). */
export interface Take { parts: Float32Array[]; rate: number; cuts?: number }
/** `mended`: `tidy` takes care of it. */
export interface Remark { text: string; mended: boolean; about?: 'quiet before' | 'quiet after' }

/** Highest peak of a finished file: -1 dB. */
const PEAK = 0.89;
/** What counts as the beginning and the end of a sound, against its loudest moment. */
const BEGINS = 0.03;
const ENDS = 0.004;
const db = (v: number): string => `${Math.round(20 * Math.log10(v)) || 0} dB`.replace('-', '−');
const secs = (n: number): string => (n < 0.95 ? `${Math.round(n * 1000)} ms` : `${Number(n.toFixed(1))} s`);
export const lengthOf = (t: Take): number => (t.parts[0]?.length ?? 0) / t.rate;

/** "0.4 to 1" or "60 or more" as numbers. */
export function wantedLength(d: SoundDef): [number, number] {
  const [a, b] = [...d.seconds.matchAll(/[\d.]+/g)].map((m) => Number(m[0]));
  return [a ?? 0, /more/.test(d.seconds) ? Infinity : b ?? a ?? Infinity];
}
const mayBeWide = (d: SoundDef): boolean => Boolean(d.loop) && d.channel === 'ambient';

function peakOf(parts: Float32Array[]): number {
  let top = 0;
  for (const p of parts) for (const v of p) { const a = Math.abs(v); if (a > top) top = a; }
  return top;
}
/** First and last moment above a share of the loudest one, in samples. */
function span(parts: Float32Array[], begins: number, ends: number): [number, number] {
  const n = parts[0]!.length;
  let a = 0;
  let b = n;
  while (a < n && parts.every((p) => Math.abs(p[a]!) < begins)) a++;
  while (b > a && parts.every((p) => Math.abs(p[b - 1]!) < ends)) b--;
  return [a, b];
}
/** Places where the top of the wave is cut off flat. Then far more moments than usual are as loud as the loudest. A pure tone has some of that by nature. */
export function cutOff(parts: Float32Array[]): number {
  const top = peakOf(parts);
  let [high, below, places] = [0, 0, 0];
  for (const p of parts) {
    let was = false;
    for (const v of p) {
      const a = Math.abs(v);
      const is = a >= top * 0.985;
      if (is) { high++; if (!was) places++; } else if (a >= top * 0.955 && a < top * 0.97) below++;
      was = is;
    }
  }
  return high > 12 && high > (below + 1) * 8 ? places : 0;
}
const loudness = (p: Float32Array, from: number, to: number): number => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += p[i]! ** 2;
  return Math.sqrt(sum / Math.max(1, to - from));
};
/** After how many seconds nearly everything of a sound is over. */
function over(p: Float32Array, rate: number): number {
  let all = 0;
  for (const v of p) all += v * v;
  let sum = 0;
  for (let i = 0; i < p.length; i++) if ((sum += p[i]! * p[i]!) > all * 0.95) return i / rate;
  return 0;
}
/** Does one hear where the end meets the beginning? */
function seam(p: Float32Array, rate: number): boolean {
  const w = Math.min(Math.round(rate * 0.06), Math.floor(p.length / 4));
  const [a, b, all] = [loudness(p, 0, w), loudness(p, p.length - w, p.length), loudness(p, 0, p.length)];
  // The usual step from one sample to the next, against the step at the seam.
  let step = 0;
  for (let i = 1; i < w; i++) step += Math.abs(p[i]! - p[i - 1]!);
  step /= w;
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
  return Math.abs(p[0]! - p[p.length - 1]!) > step * 8 + all * 0.08 || lo < hi * 0.4;
}

/** A shot that is over at once is a click. After how many seconds, or null when it is a real shot. The game does not play such a file as long as there is another one. */
export function onlyClick(parts: Float32Array[], rate: number, d: SoundDef): number | null {
  if (d.temp.of !== 'shot' || (d.temp.crack <= 0.1 && d.heard !== 'far')) return null;
  const top = peakOf(parts);
  const [a] = span(parts, top * BEGINS, top * ENDS);
  const body = over(parts[0]!.subarray(a), rate);
  return body < Math.min(d.heard === 'far' ? 0.04 : 0.016, d.temp.length * 0.2) ? body : null;
}
/** Everything that is worth saying about a file, the worst first. */
export function examine(t: Take, d: SoundDef): Remark[] {
  const out: Remark[] = [];
  const say = (text: string, mended: boolean, about?: Remark['about']) => { out.push({ text, mended, ...(about ? { about } : {}) }); };
  const top = peakOf(t.parts);
  if (top < 0.002) return [{ text: 'There is nothing to hear in it', mended: false }];
  const cuts = t.cuts ?? cutOff(t.parts);
  if (cuts > 2) say(`The loudest moments are cut off flat in ${cuts > 20 ? 'many' : cuts} places. Record it again, further away or quieter`, false);
  const [least, most] = wantedLength(d);
  if (d.loop) {
    const long = lengthOf(t);
    if (long < least * 0.5) say(`Only ${secs(long)} long. It comes round again so soon that one notices it. ${least} s or more would be good`, false);
    if (t.parts.some((p) => seam(p, t.rate))) say('One hears where the end meets the beginning', true);
  } else {
    const [a, b] = span(t.parts, top * BEGINS, top * ENDS);
    const late = a / t.rate;
    const rest = (t.parts[0]!.length - b) / t.rate;
    const long = (b - a) / t.rate;
    if (late > 0.006) say(`Starts ${secs(late)} late`, true, 'quiet before');
    if (rest > 0.2) say(`${secs(rest)} of silence at the end`, true, 'quiet after');
    if (long > most * 1.6) say(`${secs(long)} long, and the game would like ${d.seconds} s`, false);
    if (long < least * 0.45) say(`Only ${secs(long)} long, and the game would like ${d.seconds} s`, false);
  }
  // Behind the crack of a shot there is a body, even when everything is over in a tenth of a second.
  const click = onlyClick(t.parts, t.rate, d);
  if (click !== null) say(`Nearly all of it is over after ${secs(click)}. That is heard as a click and not as a shot: it needs a low body behind the crack`, false);
  const less = fallsShort(d.name, t.parts[0]!, t.rate);
  if (less > 4) say(`Too thin for its place. The game turns it up as far as it can, and it is still ${Math.round(less)} dB quieter than it should be`, false);
  if (t.parts.length > 1 && !mayBeWide(d)) say('Two channels. The game puts it in its place by itself, so one is enough', true);
  if (top < 0.6) say(`Quiet, its loudest moment is ${db(top)}`, true);
  return out;
}

/** Both channels as one. When they cancel each other out, only the first is used. */
function asOne(parts: Float32Array[]): Float32Array {
  const [l, r] = parts;
  if (!r) return l!.slice();
  const mid = l!.map((v, i) => (v + r[i]!) / 2);
  return loudness(mid, 0, mid.length) < loudness(l!, 0, l!.length) * 0.35 ? l!.slice() : mid;
}

/** The repairs: starts at once, ends when it is over, one channel, the right peak, and loops that join. */
export function tidy(t: Take, d: SoundDef): Take {
  let parts = mayBeWide(d) ? t.parts.slice(0, 2).map((p) => p.slice()) : [asOne(t.parts)];
  for (const p of parts) {
    let mean = 0;
    for (const v of p) mean += v;
    mean /= p.length || 1;
    if (Math.abs(mean) > 0.0005) for (let i = 0; i < p.length; i++) p[i]! -= mean;
  }
  const top = peakOf(parts);
  if (top < 0.002) return { parts, rate: t.rate };
  if (d.loop) {
    if (parts.some((p) => seam(p, t.rate))) {
      // The end is laid over the beginning, one fading out while the other fades in.
      const n = parts[0]!.length;
      const f = Math.min(Math.round(t.rate * 0.5), Math.floor(n / 5));
      parts = parts.map((p) => {
        const q = p.slice(0, n - f);
        for (let i = 0; i < f; i++) q[i] = p[i]! * Math.sin((i / f) * (Math.PI / 2)) + p[n - f + i]! * Math.cos((i / f) * (Math.PI / 2));
        return q;
      });
    }
  } else {
    const [a, b] = span(parts, top * BEGINS, top * ENDS);
    const from = Math.max(0, a - Math.round(t.rate * 0.002));
    const to = Math.min(parts[0]!.length, b + Math.round(t.rate * 0.02));
    parts = parts.map((p) => {
      const q = p.slice(from, to);
      const [i0, i1] = [Math.min(Math.round(t.rate * 0.001), q.length), Math.min(Math.round(t.rate * 0.02), q.length)];
      if (from > 0) for (let i = 0; i < i0; i++) q[i]! *= i / i0;
      for (let i = 0; i < i1; i++) q[q.length - 1 - i]! *= i / i1;
      return q;
    });
  }
  const gain = PEAK / peakOf(parts);
  for (const p of parts) for (let i = 0; i < p.length; i++) p[i]! *= gain;
  return { parts, rate: t.rate };
}

/** Several shots or shouts in one recording, with quiet between them, are several files. */
export function split(t: Take, d: SoundDef): Take[] {
  const [, most] = wantedLength(d);
  if (d.loop || lengthOf(t) < Math.max(0.8, most * 1.3)) return [t];
  const top = peakOf(t.parts);
  const block = Math.round(t.rate * 0.01);
  const n = Math.floor(t.parts[0]!.length / block);
  const loud = Array.from({ length: n }, (_, i) => t.parts.some((p) => { for (let k = i * block; k < (i + 1) * block; k++) if (Math.abs(p[k]!) > top * 0.05) return true; return false; }));
  const found: [number, number][] = [];
  loud.forEach((v, i) => {
    if (!v) return;
    const last = found.at(-1);
    // Less than three tenths of a second apart belongs together: a bolt, a shout of two words.
    if (last && i - last[1] < 30) last[1] = i;
    else found.push([i, i]);
  });
  if (found.length < 2 || found.length > 12) return [t];
  return found.map(([a, b], i) => {
    const from = Math.max(0, (a - 5) * block);
    const to = Math.min(t.parts[0]!.length, (Math.min(b + 60, (found[i + 1]?.[0] ?? n) - 5)) * block);
    return { ...t, parts: t.parts.map((p) => p.slice(from, to)) };
  });
}
