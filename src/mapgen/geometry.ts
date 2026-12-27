import type { Vec2 } from '../shared/index.ts';

/** Points in map descriptions are written short: [x, y] in metres. */
export type P = readonly [number, number];

/** Math.hypot is many times slower, and not guaranteed to round the same in every browser. */
export function dist(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export const vec = (p: P): Vec2 => ({ x: p[0], y: p[1] });
export const vecs = (ps: readonly P[]): Vec2[] => ps.map(vec);

export function length(line: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 1; i < line.length; i++) sum += dist(line[i - 1]!, line[i]!);
  return sum;
}

/** Point and direction (unit vector) at a distance along a line. */
export function pointAt(line: readonly Vec2[], along: number): { at: Vec2; dir: Vec2 } {
  let left = Math.max(0, along);
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const d = dist(a, b);
    if (d === 0) continue;
    if (left <= d || i === line.length - 1) {
      const t = Math.min(1, left / d);
      return { at: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, dir: { x: (b.x - a.x) / d, y: (b.y - a.y) / d } };
    }
    left -= d;
  }
  return { at: { ...line[0]! }, dir: { x: 0, y: 1 } };
}

/** Same line with a point about every `step` metres. Corners are kept. */
export function resample(line: readonly Vec2[], step: number): Vec2[] {
  const out: Vec2[] = [{ ...line[0]! }];
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const n = Math.max(1, Math.round(dist(a, b) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/** A soft curve through all points (centripetal Catmull-Rom), as roads run. */
export function curve(line: readonly Vec2[], step: number): Vec2[] {
  if (line.length < 3) return resample(line, step);
  const get = (i: number): Vec2 => {
    if (i < 0) return { x: 2 * line[0]!.x - line[1]!.x, y: 2 * line[0]!.y - line[1]!.y };
    const n = line.length;
    if (i >= n) return { x: 2 * line[n - 1]!.x - line[n - 2]!.x, y: 2 * line[n - 1]!.y - line[n - 2]!.y };
    return line[i]!;
  };
  const out: Vec2[] = [{ ...line[0]! }];
  for (let i = 0; i + 1 < line.length; i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const t1 = Math.sqrt(dist(p0, p1)) || 1e-3;
    const t2 = t1 + (Math.sqrt(dist(p1, p2)) || 1e-3);
    const t3 = t2 + (Math.sqrt(dist(p2, p3)) || 1e-3);
    const n = Math.max(1, Math.round(dist(p1, p2) / step));
    for (let k = 1; k <= n; k++) {
      const t = t1 + ((t2 - t1) * k) / n;
      const mix = (a: Vec2, b: Vec2, ta: number, tb: number): Vec2 => ({
        x: ((tb - t) * a.x + (t - ta) * b.x) / (tb - ta), y: ((tb - t) * a.y + (t - ta) * b.y) / (tb - ta),
      });
      const a1 = mix(p0, p1, 0, t1);
      const a2 = mix(p1, p2, t1, t2);
      const a3 = mix(p2, p3, t2, t3);
      out.push(mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2));
    }
  }
  return out;
}

/** Shifted sideways: positive = to the left of the direction of travel. */
export function offset(line: readonly Vec2[], by: number): Vec2[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    const d = dist(a, b) || 1;
    return { x: p.x - ((b.y - a.y) / d) * by, y: p.y + ((b.x - a.x) / d) * by };
  });
}

export interface Near {
  d: number;
  /** Distance along the line. */
  along: number;
  at: Vec2;
}

export function nearest(line: readonly Vec2[], p: Vec2): Near {
  // Called millions of times while a map is made: no objects inside the loop.
  let best = Infinity;
  let bestAlong = 0;
  let bx = line[0]!.x;
  let by = line[0]!.y;
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    const x = a.x + dx * t;
    const y = a.y + dy * t;
    const d2 = (x - p.x) * (x - p.x) + (y - p.y) * (y - p.y);
    const len = Math.sqrt(l2);
    if (d2 < best) {
      best = d2;
      bestAlong = along + len * t;
      bx = x;
      by = y;
    }
    along += len;
  }
  return { d: Math.sqrt(best), along: bestAlong, at: { x: bx, y: by } };
}

/** Piece of a line between two distances. */
export function slice(line: readonly Vec2[], from: number, to: number): Vec2[] {
  const out: Vec2[] = [pointAt(line, from).at];
  let along = 0;
  for (let i = 1; i < line.length; i++) {
    along += dist(line[i - 1]!, line[i]!);
    if (along > from + 0.05 && along < to - 0.05) out.push({ ...line[i]! });
  }
  out.push(pointAt(line, to).at);
  return out;
}

export function inside(shape: readonly Vec2[], p: Vec2): boolean {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i]!;
    const b = shape[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export const closed = (shape: readonly Vec2[]): Vec2[] => [...shape, shape[0]!];

/** Distance to the edge of a shape, negative inside. */
export function toEdge(shape: readonly Vec2[], p: Vec2): number {
  let best = Infinity;
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[j]!;
    const b = shape[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    const x = a.x + dx * t - p.x;
    const y = a.y + dy * t - p.y;
    best = Math.min(best, x * x + y * y);
    if (b.y > p.y !== a.y > p.y && p.x < ((a.x - b.x) * (p.y - b.y)) / (a.y - b.y) + b.x) hit = !hit;
  }
  return hit ? -Math.sqrt(best) : Math.sqrt(best);
}

export function bounds(ps: readonly Vec2[], grow = 0): { x0: number; y0: number; x1: number; y1: number } {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of ps) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x0: x0 - grow, y0: y0 - grow, x1: x1 + grow, y1: y1 + grow };
}

/** Rectangle around a point, counter-clockwise. Edge 0 is the front and looks along the heading (0 = north, clockwise). */
export function rectangle(at: Vec2, long: number, deep: number, heading: number): Vec2[] {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([u, v]) => {
    const lx = (u * long) / 2;
    const ly = (v * deep) / 2;
    return { x: at.x + lx * c + ly * s, y: at.y - lx * s + ly * c };
  });
}

/** Seeded smooth noise, -1 to 1. */
export function noise2(x: number, y: number, seed: number): number {
  const h = (ix: number, iy: number): number => {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v) + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v;
}

/** Several layers of noise, about -1 to 1. */
export function layers(x: number, y: number, seed: number, count = 3): number {
  let sum = 0;
  let amp = 0.55;
  let f = 1;
  for (let i = 0; i < count; i++) {
    sum += noise2(x * f, y * f, seed + i * 101) * amp;
    amp *= 0.5;
    f *= 2.1;
  }
  return sum;
}
