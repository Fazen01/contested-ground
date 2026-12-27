/**
 * A shot from three hundred metres, made from the same shot close by, for as long as nobody has recorded the far one. The air swallows
 * the high tones, and the sound comes several times, over the ground, off the hedges and the houses, each time a little later and duller.
 * The long echo over the country is added by the game itself.
 */
export function fromNear(x: Float32Array, rate: number): Float32Array<ArrayBuffer> {
  /** Seconds, share. No two of them are multiples of each other, or it would ring. */
  const ways = [[0, 1], [0.0071, 0.62], [0.0163, 0.5], [0.0297, 0.36], [0.0473, 0.25], [0.0739, 0.16], [0.1117, 0.09]] as const;
  const out = new Float32Array(x.length + Math.ceil(0.2 * rate));
  const dull = (from: Float32Array, hz: number): Float32Array<ArrayBuffer> => {
    const k = 1 - Math.exp((-2 * Math.PI * hz) / rate);
    const y = new Float32Array(from.length);
    let v = 0;
    for (let i = 0; i < from.length; i++) y[i] = v += (from[i]! - v) * k;
    return y;
  };
  const straight = dull(dull(x, 1900), 2600);
  const around = dull(straight, 700);
  for (const [late, share] of ways) {
    const at = Math.round(late * rate);
    const way = late ? around : straight;
    for (let i = 0; i < way.length && i + at < out.length; i++) out[i + at]! += way[i]! * share;
  }
  let peak = 1e-6;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i]! *= 0.89 / peak;
  return out;
}
