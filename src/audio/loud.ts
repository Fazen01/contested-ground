import { clamp } from '../shared/index.ts';
import { SOUNDS } from './sounds.ts';
import { RATE as TEMPORARY, synth } from './synth.ts';

/**
 * How loud a sound is for an ear, so that a finished recording takes the place of a temporary sound without upsetting the balance of all
 * others. Peaks say nothing about that: a click and an explosion can have the same peak.
 */

/** The ear hears little of the deepest tones and a bit more of the high ones: the two filters of ITU-R BS.1770, for any rate. */
function weighted(x: Float32Array, rate: number): Float32Array<ArrayBuffer> {
  const stage = (from: Float32Array, b: readonly [number, number, number], a: readonly [number, number, number]) => {
    const out = new Float32Array(from.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < from.length; i++) {
      const v = from[i]!;
      const y = (b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0];
      [x2, x1, y2, y1] = [x1, v, y1, y];
      out[i] = y;
    }
    return out;
  };
  const shelf = () => {
    const k = Math.tan((Math.PI * 1681.974) / rate);
    const [h, q] = [10 ** (3.99984 / 20), 0.70717];
    const m = h ** 0.49967;
    return [[h + (m * k) / q + k * k, 2 * (k * k - h), h - (m * k) / q + k * k], [1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k]] as const;
  };
  const deep = () => {
    const k = Math.tan((Math.PI * 38.135) / rate);
    const q = 0.50033;
    return [[1, -2, 1], [1 + k / q + k * k, 2 * (k * k - 1), 1 - k / q + k * k]] as const;
  };
  const [[b1, a1], [b2, a2]] = [shelf(), deep()];
  return stage(stage(x, b1, a1), b2, a2);
}

/** In seconds. As long as an ear needs to judge a short sound. A shot of a hundredth of a second is quieter than one of a tenth, at the same peak. */
const EAR = 0.125;
/** So much of a long recording is enough. */
const ENOUGH = 90;

/** Decibels. A sound that ends: its loudest eighth of a second. One that goes on (`loop`): all of it, without its silent parts. */
export const loudness = (x: Float32Array, rate: number, loop: boolean): number => { const { top, mean } = listen(x, rate, loop); return loop ? mean : top; };

/** The loudest moment and the average, in decibels. */
function listen(x: Float32Array, rate: number, loop: boolean): { top: number; mean: number } {
  const y = weighted(x.subarray(0, Math.floor((loop ? ENOUGH : 6) * rate)), rate);
  const n = Math.max(1, Math.round(EAR * rate));
  const step = Math.max(1, Math.round(n / 8));
  const sums: number[] = [];
  for (let i = 0; i < y.length; i += step) { let s = 0; for (let k = i; k < Math.min(y.length, i + step); k++) s += y[k]! * y[k]!; sums.push(s); }
  // Windows of eight steps. A shorter sound still gets the whole window: silence after it counts.
  const means: number[] = [];
  let run = 0;
  for (let i = 0; i < sums.length; i++) { run += sums[i]! - (sums[i - 8] ?? 0); means.push(Math.max(0, run) / n); }
  const top = Math.max(1e-12, ...means);
  const heard = means.filter((m) => m > top / 1000);
  return { top: 10 * Math.log10(top), mean: 10 * Math.log10(heard.reduce((a, b) => a + b, 0) / Math.max(1, heard.length) || 1e-12) };
}

export interface Weighing { name: string; parts: Float32Array[]; rate: number }
/** Never more than four times louder or quieter than the file is. What needs more than that should be recorded again. */
const MOST = 4;
const wanted = new Map<string, { top: number; mean: number }>();
/**
 * What the game multiplies each recording of a sound with, so that it is as loud as the temporary sound it replaces. `level` in sounds.ts
 * was chosen with that one, and stays what it is: the place of a sound among all the others. Nothing is made so loud that it is cut off.
 */
export function weigh({ name, parts, rate }: Weighing): number[] {
  return parts.map((x) => scale(name, x, rate).trim);
}
/** So many decibels are still missing after that. */
export const fallsShort = (name: string, x: Float32Array, rate: number): number => scale(name, x, rate).missing;

function scale(name: string, x: Float32Array, rate: number): { trim: number; missing: number } {
  const d = SOUNDS.find((s) => s.name === name);
  if (!d) return { trim: 1, missing: 0 };
  if (!wanted.has(name)) wanted.set(name, listen(synth(d.temp, Boolean(d.loop), 0), TEMPORARY, Boolean(d.loop)));
  let peak = 1e-6;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  const [want, is] = [wanted.get(name)!, listen(x, rate, Boolean(d.loop))];
  // A morning with three birds in a minute is quiet on average. Made as loud as a morning full of them, each of the three would shout. So its loudest moment counts too.
  const needs = 10 ** ((d.loop ? Math.min(want.mean - is.mean, want.top - is.top) : want.top - is.top) / 20);
  const trim = Math.min(clamp(needs, 1 / MOST, MOST), Math.max(1, 1 / (d.level * peak)));
  return { trim, missing: 20 * Math.log10(needs / trim) };
}
