import { loudness } from './loud.ts';

/**
 * A shell of nearly nothing but deep tones shakes a room, and a laptop plays none of it: its speakers begin at about 200 Hz, so a grenade
 * would be louder there than a howitzer. But an ear that hears the overtones of a deep tone hears the deep tone as well. So sounds that
 * would lose too much get overtones made from their own deep part, as a violent bang has them anyway. Everything else stays as it was recorded.
 */

/** So many decibels a sound may lose on small speakers. */
const MAY_LOSE = 5;

type Kind = 'low' | 'high';
function pass(x: Float32Array, rate: number, hz: number, kind: Kind): Float32Array<ArrayBuffer> {
  const w = (2 * Math.PI * hz) / rate;
  const [a, c] = [Math.sin(w) / 1.414, Math.cos(w)];
  const b1 = kind === 'low' ? 1 - c : -(1 + c);
  const b0 = Math.abs(b1) / 2;
  const [a0, a1, a2] = [1 + a, -2 * c, 1 - a];
  const y = new Float32Array(x.length);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i]! + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0;
    [x2, x1, y2, y1] = [x1, x[i]!, y1, v];
    y[i] = v;
  }
  return y;
}
/** What is left of a sound on the speakers of a laptop. */
export const onSmallSpeakers = (x: Float32Array, rate: number): Float32Array<ArrayBuffer> => pass(pass(x, rate, 250, 'high'), rate, 180, 'high');
/** Decibels that it loses there. */
export const losesOnSmall = (x: Float32Array, rate: number): number => loudness(x, rate, false) - loudness(onSmallSpeakers(x, rate), rate, false);

export const needsOvertones = (x: Float32Array, rate: number): boolean => losesOnSmall(x, rate) > MAY_LOSE + 0.5;

/** The sound with overtones where it needs them, or null when it is fine as it is. */
export function withOvertones(x: Float32Array, rate: number): Float32Array<ArrayBuffer> | null {
  if (!needsOvertones(x, rate)) return null;
  const small = loudness(onSmallSpeakers(x, rate), rate, false);
  const deep = pass(pass(x, rate, 250, 'low'), rate, 250, 'low');
  // Bent by the same amount whether it is loud or dying away, so that the overtones die away with it.
  const rich = new Float32Array(x.length);
  const [up, down] = [1 - Math.exp(-1 / (0.002 * rate)), 1 - Math.exp(-1 / (0.03 * rate))];
  let high = 0;
  for (let i = 0; i < x.length; i++) {
    const v = deep[i]!;
    high += (Math.abs(v) - high) * (Math.abs(v) > high ? up : down);
    const bent = Math.tanh((v / (high + 1e-5)) * 5);
    // Bent the same way up and down gives the odd overtones, folded over the even ones.
    rich[i] = high * (0.7 * bent + 0.6 * Math.abs(bent));
  }
  const more = pass(pass(rich, rate, 230, 'high'), rate, 2600, 'low');
  // As much as is needed and no more: a step at a time, because what is added partly cancels what is there.
  let share = 10 ** ((small - loudness(onSmallSpeakers(more, rate), rate, false)) / 20);
  let out = x.slice();
  for (let step = 0; step < 9; step++, share *= 1.32) {
    out = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) out[i] = soft(x[i]! + more[i]! * share);
    if (losesOnSmall(out, rate) <= MAY_LOSE) break;
  }
  return out;
}
/** Peaks are rounded off instead of cut. */
const soft = (v: number): number => { const a = Math.abs(v); return a < 0.6 ? v : Math.sign(v) * (0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37)); };
