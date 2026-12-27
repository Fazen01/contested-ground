import type { BattleMap, LineFeature, MapScars, Surface, Vec2 } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import { Heap } from './paths.ts';

/** Large squares, as the commander thinks in them, and the small ones a driver needs. */
const CELL = 4;
const STEP = 2;

/** Width in metres, and whether it runs on tracks and pushes over hedges, garden walls and young trees. */
const BUILD: Record<string, { width: number; heavy: boolean; dozer?: boolean }> = {
  sherman: { width: 2.62, heavy: true }, shermanDozer: { width: 3.1, heavy: true, dozer: true }, stuart: { width: 2.29, heavy: true },
  m10: { width: 3.05, heavy: true }, halftrack: { width: 2.22, heavy: false }, sdkfz251: { width: 2.1, heavy: false },
  panther: { width: 3.27, heavy: true }, tiger: { width: 3.56, heavy: true }, panzer4: { width: 2.88, heavy: true },
  stug3: { width: 2.95, heavy: true }, t34: { width: 3, heavy: true }, su76: { width: 2.74, heavy: true },
};
const SLOW: Partial<Record<Surface, number>> = {
  dirtRoad: 0.6, pavedRoad: 0.55, track: 0.7, courtyard: 0.75, orchardFloor: 1.1, garden: 1.2, ploughed: 1.5, forestFloor: 1.5,
  mud: 2.8, marsh: 6, reeds: 6, shallowWater: 4, rubble: 2.2, sand: 1.4, snow: 1.3, deepSnow: 2.5, ice: 1.3,
};
/** Metres per second over a meadow. */
const PACE = 3;

/** What a driver can reach from where he stands. */
export interface Reach {
  /** Seconds to every large square, Infinity = he does not get there. */
  cost: Float32Array;
  /** The large squares he comes through, from the start to there. */
  way(cell: number): number[];
}

/**
 * Where a vehicle fits through. A tank needs three metres, and in hedge country everything depends on which gate is that wide. So the
 * ground is looked at square metre by square metre, with the width of the vehicle. The commander sees the same map as his drivers,
 * and they go by the same rules: what is open here is open for them.
 */
export class Wheels {
  /** Seconds per metre for every large square, Infinity = it cannot stand there. */
  readonly price: Float32Array;
  private readonly cols: number;
  private readonly rows: number;
  /** The same for the small squares. */
  private readonly fine: Float32Array;
  /** Pieces of ground that hang together. Two that only touch at a corner do not. */
  private readonly piece: Int32Array;
  private readonly fineCols: number;
  private readonly fineRows: number;

  constructor(map: BattleMap, scars: MapScars | undefined, type: string) {
    this.cols = Math.ceil(map.width / CELL);
    this.rows = Math.ceil(map.height / CELL);
    this.fineCols = Math.floor(map.width / STEP);
    this.fineRows = Math.floor(map.height / STEP);
    const W = Math.floor(map.width);
    const { shut, slow } = measure(map, scars, type);
    const pieces = hanging(shut, W);
    this.piece = new Int32Array(this.fineCols * this.fineRows);
    this.fine = new Float32Array(this.fineCols * this.fineRows).fill(Infinity);
    this.price = new Float32Array(this.cols * this.rows).fill(Infinity);
    const count = new Uint8Array(this.price.length);
    for (let r = 0; r < this.fineRows; r++) {
      for (let c = 0; c < this.fineCols; c++) {
        let sum = 0;
        let free = 0;
        for (const i of [r * STEP * W + c * STEP, r * STEP * W + c * STEP + 1, (r * STEP + 1) * W + c * STEP, (r * STEP + 1) * W + c * STEP + 1]) {
          if (shut[i]) continue;
          free++;
          sum += slow[i]!;
          this.piece[r * this.fineCols + c] = pieces[i]!;
        }
        if (free === 0) continue;
        const f = r * this.fineCols + c;
        this.fine[f] = (sum / free / PACE) * (free < 4 ? 1.35 : 1);
        const i = this.large(f);
        this.price[i] = (Number.isFinite(this.price[i]!) ? this.price[i]! : 0) + this.fine[f]!;
        count[i] = count[i]! + 1;
      }
    }
    for (let i = 0; i < count.length; i++) if (count[i]) this.price[i] = this.price[i]! / count[i]!;
  }

  private large(f: number): number {
    return Math.min(this.rows - 1, Math.floor((Math.floor(f / this.fineCols) * STEP) / CELL)) * this.cols + Math.min(this.cols - 1, Math.floor(((f % this.fineCols) * STEP) / CELL));
  }

  /** From one or more large squares to everywhere. factor: how much dearer a large square is than its ground. */
  reach(starts: number[], factor: (i: number) => number = () => 1, limit = Infinity): Reach {
    const { fine, piece, fineCols: cols, fineRows: rows } = this;
    const cost = new Float32Array(fine.length).fill(Infinity);
    const from = new Int32Array(fine.length).fill(-1);
    const done = new Uint8Array(fine.length);
    const heap = new Heap();
    for (const s of starts) {
      for (const f of this.nearest(s)) {
        cost[f] = 0;
        heap.push(f, 0);
      }
    }
    const factors = new Float32Array(this.price.length).fill(-1);
    const out = new Float32Array(this.price.length).fill(Infinity);
    const best = new Int32Array(this.price.length).fill(-1);
    while (heap.size > 0) {
      const i = heap.pop();
      if (done[i]) continue;
      done[i] = 1;
      const base = cost[i]!;
      if (base > limit) break;
      const l = this.large(i);
      if (best[l]! < 0) {
        best[l] = i;
        out[l] = base;
      }
      const x = i % cols;
      const y = (i - x) / cols;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || x + dx < 1 || y + dy < 1 || x + dx >= cols - 1 || y + dy >= rows - 1) continue;
          const j = i + dy * cols + dx;
          if (done[j] || fine[j] === Infinity || piece[j] !== piece[i]) continue;
          const q = this.large(j);
          if (factors[q]! < 0) factors[q] = factor(q);
          const next = base + fine[j]! * factors[q]! * STEP * (dx !== 0 && dy !== 0 ? 1.4142 : 1);
          if (next < cost[j]!) {
            cost[j] = next;
            from[j] = i;
            heap.push(j, next);
          }
        }
      }
    }
    return {
      cost: out,
      way: (cell) => {
        const cells: number[] = [];
        for (let f = best[cell]!; f >= 0; f = from[f]!) {
          const l = this.large(f);
          if (cells[cells.length - 1] !== l) cells.push(l);
        }
        return cells.reverse();
      },
    };
  }

  /** The small squares it can stand on in a large one, or else the nearest one around. */
  private nearest(cell: number): number[] {
    const cx = ((cell % this.cols) + 0.5) * (CELL / STEP);
    const cy = (Math.floor(cell / this.cols) + 0.5) * (CELL / STEP);
    const found: { f: number; d: number }[] = [];
    for (let y = Math.max(1, Math.floor(cy - 4)); y < Math.min(this.fineRows - 1, cy + 4); y++) {
      for (let x = Math.max(1, Math.floor(cx - 4)); x < Math.min(this.fineCols - 1, cx + 4); x++) {
        const f = y * this.fineCols + x;
        if (this.fine[f] !== Infinity) found.push({ f, d: Math.hypot(x + 0.5 - cx, y + 0.5 - cy) });
      }
    }
    found.sort((a, b) => a.d - b.d || a.f - b.f);
    const inside = found.filter((x) => x.d < 1);
    return (inside.length > 0 ? inside : found.slice(0, 1)).map((x) => x.f);
  }
}

function hanging(shut: Uint8Array, W: number): Int32Array {
  const piece = new Int32Array(shut.length);
  const stack = new Int32Array(shut.length);
  let pieces = 0;
  for (let s = 0; s < shut.length; s++) {
    if (piece[s] || shut[s]) continue;
    pieces++;
    let n = 0;
    piece[s] = pieces;
    stack[n++] = s;
    while (n) {
      const i = stack[--n]!;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= shut.length || piece[j] || shut[j]) continue;
        piece[j] = pieces;
        stack[n++] = j;
      }
    }
  }
  return piece;
}

/** Every square metre: closed for this vehicle or not, and how slow it is there. */
function measure(map: BattleMap, scars: MapScars | undefined, type: string): { shut: Uint8Array; slow: Float32Array } {
  const { width, heavy, dozer } = BUILD[type] ?? { width: 3, heavy: true };
  const need = width / 2 + 0.05;
  const W = Math.floor(map.width);
  const H = Math.floor(map.height);
  const shut = new Uint8Array(W * H);
  const slow = new Float32Array(W * H);
  const kinds = SURFACES.map((s) => (s === 'deepWater' ? 2 : s === 'ice' && heavy ? 1 : 0));
  const pace = SURFACES.map((s) => SLOW[s] ?? 1);
  for (let i = 0; i < W * H; i++) {
    slow[i] = pace[map.surface[i]!]!;
    if (kinds[map.surface[i]!]) shut[i] = 1;
  }
  const box = (x0: number, y0: number, x1: number, y1: number, reach: number, fn: (i: number, x: number, y: number) => void) => {
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - reach)); y <= Math.min(H - 1, Math.max(y0, y1) + reach); y++) {
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - reach)); x <= Math.min(W - 1, Math.max(x0, x1) + reach); x++) fn(y * W + x, x + 0.5, y + 0.5);
    }
  };
  const post = (p: Vec2, r: number, c: number) => box(p.x, p.y, p.x, p.y, r + need, (i, x, y) => {
    const d = Math.hypot(x - p.x, y - p.y) - r;
    if (c === 0 ? d < need : d < 0.3) c === 0 ? (shut[i] = 1) : (slow[i] = Math.max(slow[i]!, c));
  });
  const wall = (a: Vec2, b: Vec2, half: number, c: number, gates: Gate[] = []) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 0.01;
    const ux = (b.x - a.x) / len;
    const uy = (b.y - a.y) / len;
    box(a.x, a.y, b.x, b.y, half + need, (i, x, y) => {
      const l = (x - a.x) * ux + (y - a.y) * uy;
      const q = Math.abs((x - a.x) * uy - (y - a.y) * ux) - half;
      const e = l < 0 ? -l : l > len ? l - len : 0;
      const d = e > 0 && q > 0 ? Math.hypot(e, q) : Math.max(e, q);
      if (c > 0) {
        if (d < 0.3) slow[i] = Math.max(slow[i]!, c);
      } else if (d < need && !gates.some((g) => Math.abs((x - g.x) * g.ny - (y - g.y) * g.nx) < 1.05 && Math.abs((x - g.x) * g.nx + (y - g.y) * g.ny) < 4.5)) shut[i] = 1;
    });
  };

  for (const l of map.lines) {
    const holes = scars?.gaps.filter((g) => g.lineId === l.id) ?? [];
    const c = l.kind === 'bocage' || l.kind === 'railway' ? (dozer ? 22 : 0) : l.kind === 'stoneWall' ? (heavy && l.height < 1.7 ? 9 : 0) : l.kind === 'hedge' ? (heavy ? 5 : 0) : l.kind === 'fence' ? 2.5 : -1;
    if (c < 0) continue;
    const all = [...l.gaps, ...holes].map((g) => ({ from: Math.min(g.from, g.to), to: Math.max(g.from, g.to) })).sort((a, b) => a.from - b.from);
    const gates = c === 0 ? all.filter((g) => g.to - g.from >= width - 0.1).map((g) => gateAt(l, (g.from + g.to) / 2)) : [];
    const half = l.kind === 'bocage' || l.kind === 'railway' ? Math.min(1, l.width * 0.33) : Math.min(0.5, l.width / 2);
    let done = 0;
    for (let k = 0; k + 1 < l.points.length; k++) {
      const a = l.points[k]!;
      const b = l.points[k + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len === 0) continue;
      const at = (s: number): Vec2 => ({ x: a.x + ((b.x - a.x) * s) / len, y: a.y + ((b.y - a.y) * s) / len });
      let from = 0;
      for (const g of all) {
        const s0 = clamp(g.from - done, 0, len);
        const s1 = clamp(g.to - done, 0, len);
        if (s1 <= from) continue;
        if (s0 - from > 0.05) wall(at(from), at(s0), half, c, gates);
        from = s1;
      }
      if (len - from > 0.05) wall(at(from), at(len), half, c, gates);
      done += len;
    }
  }
  for (const b of map.buildings) {
    const heap = heavy && Math.max(b.damage, scars?.buildings.find((x) => x.id === b.id)?.damage ?? 0) > 0.95;
    b.outline.forEach((p, k) => wall(p, b.outline[(k + 1) % b.outline.length]!, 0.2, heap ? 4 : 0));
    if (heap) continue;
    const xs = b.outline.map((p) => p.x);
    const ys = b.outline.map((p) => p.y);
    box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), 0, (i, x, y) => {
      if (within({ x, y }, b.outline)) shut[i] = 1;
    });
  }
  for (const t of map.trees) {
    if (t.kind === 'bush') post(t.at, 0.7, 2);
    else post(t.at, 0.25, heavy && t.height < 7 && t.kind !== 'oak' ? 6 : 0);
  }
  for (const p of map.props) if (p.solid && p.solid.height > 0.4) post(p.at, p.solid.radius, heavy && p.solid.height < 1.2 ? 4 : 0);
  for (const w of scars?.wrecks ?? []) post(w.at, 2, 0);
  steps(map, W, H, heavy ? 1 : 0.6, (i, high) => {
    if (high) post({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 }, 0.5, 0);
    else slow[i] = Math.max(slow[i]!, 2.5);
  });
  for (let i = 0; i < W * H; i++) {
    if (kinds[map.surface[i]!] === 2 && (i % W === 0 || i % W === W - 1 || kinds[map.surface[i - 1]!] !== 2 || kinds[map.surface[i + 1]!] !== 2 || kinds[map.surface[i - W]!] !== 2 || kinds[map.surface[i + W]!] !== 2)) {
      post({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 }, 0.5, 0);
    }
  }
  return { shut, slow };
}

interface Gate { x: number; y: number; nx: number; ny: number }

function gateAt(l: LineFeature, mid: number): Gate {
  let done = 0;
  for (let k = 0; ; k++) {
    const a = l.points[k]!;
    const b = l.points[k + 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (mid <= done + len || k + 2 === l.points.length) {
      const t = clamp((mid - done) / len, 0, 1);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx: -(b.y - a.y) / len, ny: (b.x - a.x) / len };
    }
    done += len;
  }
}

/** Calls back where the ground goes up or down too steeply within a metre: sides of a sunken lane, deep ditches, quarries. */
function steps(map: BattleMap, W: number, H: number, climb: number, fn: (i: number, high: boolean) => void): void {
  const g = new Float32Array(W * H);
  const { cell, cols, rows, h } = map.ground;
  for (let y = 0; y < H; y++) {
    const cy = clamp((y + 0.5) / cell, 0, rows - 1.001);
    const r = Math.floor(cy);
    const fy = cy - r;
    for (let x = 0; x < W; x++) {
      const cx = clamp((x + 0.5) / cell, 0, cols - 1.001);
      const c = Math.floor(cx);
      const fx = cx - c;
      const i = r * cols + c;
      g[y * W + x] = (h[i]! * (1 - fx) + h[i + 1]! * fx) * (1 - fy) + (h[i + cols]! * (1 - fx) + h[i + cols + 1]! * fx) * fy;
    }
  }
  const lanes = new Map<number, number>();
  for (const l of map.lines) {
    if (l.kind !== 'ditch' && l.kind !== 'sunkenLane' && l.kind !== 'stream' && l.kind !== 'trench') continue;
    const half = Math.max(0.6, l.width / 2);
    const depth = l.kind === 'sunkenLane' ? lanes : new Map<number, number>();
    for (let k = 0; k + 1 < l.points.length; k++) {
      const a = l.points[k]!;
      const b = l.points[k + 1]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len === 0) continue;
      const deep = l.heights?.length === l.points.length ? [l.heights[k]!, l.heights[k + 1]!] as const : [l.height, l.height] as const;
      for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y) - half)); y <= Math.min(H - 1, Math.max(a.y, b.y) + half); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x) - half)); x <= Math.min(W - 1, Math.max(a.x, b.x) + half); x++) {
          const t = clamp(((x + 0.5 - a.x) * dx + (y + 0.5 - a.y) * dy) / (len * len), 0, 1);
          const d = Math.hypot(x + 0.5 - a.x - dx * t, y + 0.5 - a.y - dy * t);
          if (d > half) continue;
          const slope = l.kind === 'trench' ? 1 : clamp((half - d) / Math.min(0.8, half * 0.5) + 0.35, 0, 1);
          depth.set(y * W + x, Math.max(depth.get(y * W + x) ?? 0, (deep[0] + (deep[1] - deep[0]) * t) * slope));
        }
      }
    }
    if (depth !== lanes) for (const [i, d] of depth) g[i] = g[i]! - d;
  }
  for (const [i, d] of lanes) g[i] = g[i]! - d;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const step = Math.max(Math.abs(g[i + 1]! - g[i]!), Math.abs(g[i + W]! - g[i]!), Math.abs(g[i - 1]! - g[i]!), Math.abs(g[i - W]! - g[i]!));
      if (step > climb * 0.5) fn(i, step > climb);
    }
  }
}

function within(p: Vec2, outline: Vec2[]): boolean {
  let odd = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!;
    const b = outline[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
}
