import type { Vec2 } from '../shared/index.ts';
import { dist } from '../shared/index.ts';
import type { Terrain } from './terrain.ts';
import { CELL } from './terrain.ts';

/** Shortest ways over the ground from one or more starts, with the cost the caller chooses per cell. */
export interface Field {
  cost: Float32Array;
  from: Int32Array;
}

/** price(i) = cost per metre in this cell. Infinity = closed. */
export function spread(t: Terrain, starts: number[], price: (i: number) => number, limit = Infinity): Field {
  const cost = new Float32Array(t.size).fill(Infinity);
  const from = new Int32Array(t.size).fill(-1);
  const done = new Uint8Array(t.size);
  const heap = new Heap();
  for (const s of starts) {
    cost[s] = 0;
    heap.push(s, 0);
  }
  const { cols, rows } = t;
  const prices = new Float32Array(t.size).fill(-1);
  const priceOf = (i: number): number => {
    if (prices[i]! < 0) prices[i] = price(i);
    return prices[i]!;
  };
  while (heap.size > 0) {
    const i = heap.pop();
    if (done[i]) continue;
    done[i] = 1;
    const base = cost[i]!;
    if (base > limit) break;
    const c = i % cols;
    const r = (i - c) / cols;
    const here = priceOf(i);
    const mine = Number.isFinite(here) ? here : 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows) continue;
        const j = i + dr * cols + dc;
        if (done[j]) continue;
        const p = priceOf(j);
        if (!Number.isFinite(p)) continue;
        const slant = dr !== 0 && dc !== 0;
        // No squeezing diagonally between two closed or two slow cells.
        const side = slant ? Math.max(priceOf(i + dr * cols), priceOf(i + dc)) : 0;
        if (side === Infinity) continue;
        const next = base + CELL * (slant ? 1.4142 * Math.max((mine + p) / 2, side * 0.7) : (mine + p) / 2);
        if (next < cost[j]!) {
          cost[j] = next;
          from[j] = i;
          heap.push(j, next);
        }
      }
    }
  }
  return { cost, from };
}

/** Best way from one cell to another, or null. Faster than spread when the goal is close. */
export function route(t: Terrain, start: number, goal: number, price: (i: number) => number, floor = 0.3): number[] | null {
  const { cols, rows } = t;
  const cost = new Map<number, number>([[start, 0]]);
  const from = new Map<number, number>();
  const done = new Set<number>();
  const heap = new Heap();
  const gc = goal % cols;
  const gr = (goal - gc) / cols;
  const rest = (i: number): number => Math.hypot((i % cols) - gc, Math.floor(i / cols) - gr) * CELL * floor;
  heap.push(start, rest(start));
  while (heap.size > 0) {
    const i = heap.pop();
    if (i === goal) {
      const cells = [i];
      for (let j = from.get(i); j !== undefined; j = from.get(j)) cells.push(j);
      return cells.reverse();
    }
    if (done.has(i)) continue;
    done.add(i);
    const base = cost.get(i)!;
    const c = i % cols;
    const r = (i - c) / cols;
    const own = price(i);
    const mine = Number.isFinite(own) ? own : 1;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows) continue;
        const j = i + dr * cols + dc;
        if (done.has(j)) continue;
        const p = price(j);
        if (!Number.isFinite(p)) continue;
        const slant = dr !== 0 && dc !== 0;
        const side = slant ? Math.max(price(i + dr * cols), price(i + dc)) : 0;
        if (side === Infinity) continue;
        const next = base + CELL * (slant ? 1.4142 * Math.max((mine + p) / 2, side * 0.7) : (mine + p) / 2);
        if (next < (cost.get(j) ?? Infinity)) {
          cost.set(j, next);
          from.set(j, i);
          heap.push(j, next + rest(j));
        }
      }
    }
  }
  return null;
}

/** Cells from the start of the field to the goal, or null if there is no way. */
export function trace(f: Field, goal: number): number[] | null {
  if (!Number.isFinite(f.cost[goal]!)) return null;
  const cells: number[] = [];
  for (let i = goal; i >= 0; i = f.from[i]!) cells.push(i);
  return cells.reverse();
}

/** Few way points that still follow the same way closely, so that the men do not cut the corner across open ground. */
export function wayPoints(t: Terrain, cells: number[], tolerance = 2, longest = 45): Vec2[] {
  if (cells.length === 0) return [];
  const pts = cells.map((c) => t.footing(c));
  const keep = new Set<number>([pts.length - 1]);
  const split = (a: number, b: number): void => {
    if (b - a < 2) return;
    let worst = 0;
    let at = -1;
    const p = pts[a]!;
    const q = pts[b]!;
    const len = Math.max(dist(p, q), 0.001);
    for (let i = a + 1; i < b; i++) {
      const s = pts[i]!;
      const off = Math.abs((q.x - p.x) * (p.y - s.y) - (p.x - s.x) * (q.y - p.y)) / len;
      if (off > worst) {
        worst = off;
        at = i;
      }
    }
    if (worst > tolerance || len > longest) {
      const mid = worst > tolerance ? at : (a + b) >> 1;
      keep.add(mid);
      split(a, mid);
      split(mid, b);
    }
  };
  split(0, pts.length - 1);
  return [...keep].sort((a, b) => a - b).map((i) => pts[i]!);
}

export function pathLength(points: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i + 1 < points.length; i++) sum += dist(points[i]!, points[i + 1]!);
  return sum;
}

export class Heap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size(): number {
    return this.ids.length;
  }
  push(id: number, key: number): void {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up]! <= key) break;
      ids[i] = ids[up]!;
      keys[i] = keys[up]!;
      i = up;
    }
    ids[i] = id;
    keys[i] = key;
  }
  pop(): number {
    const { ids, keys } = this;
    const top = ids[0]!;
    const id = ids.pop()!;
    const key = keys.pop()!;
    const n = ids.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let kid = i * 2 + 1;
        if (kid >= n) break;
        if (kid + 1 < n && keys[kid + 1]! < keys[kid]!) kid++;
        if (keys[kid]! >= key) break;
        ids[i] = ids[kid]!;
        keys[i] = keys[kid]!;
        i = kid;
      }
      ids[i] = id;
      keys[i] = key;
    }
    return top;
  }
}
