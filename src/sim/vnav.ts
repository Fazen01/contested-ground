import type { Vec2, VehicleDef } from '../shared/index.ts';
import { SURFACES, clamp } from '../shared/index.ts';
import type { World } from './world.ts';

/**
 * Ways for vehicles. The ground is measured once for every kind of vehicle: where it cannot go at all, how far the next obstacle is,
 * and what is slow. A way is only used if the vehicle fits through with its real width, so it can never get stuck halfway.
 */
const STEP = 2;
const NEAR: readonly (readonly [number, number])[] = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

export interface Blocker { x: number; y: number; r: number }

interface Measured {
  version: number;
  /** Metres to the nearest thing it cannot cross. */
  room: Float32Array;
  /** Slowness per square metre, 1 = meadow. */
  cost: Float32Array;
  /** Which connected piece of ground every square belongs to, and how large the pieces are. */
  region: Int32Array;
  sizes: number[];
  gates: Gate[];
}

/** An opening that is wide enough. Vehicles drive straight through the middle. */
interface Gate { x: number; y: number; nx: number; ny: number; line: number }

const FAR = 6;

const tracked = (d: VehicleDef): boolean => d.kind === 'tank' || d.kind === 'assaultGun' || d.kind === 'tankDestroyer';

const SLOW: Record<string, number> = {
  dirtRoad: 0.6, pavedRoad: 0.55, track: 0.7, courtyard: 0.75, grass: 1, stubble: 1, orchardFloor: 1.1, garden: 1.2, crops: 1.05, wheat: 1.05, tallGrass: 1.05, ploughed: 1.5, forestFloor: 1.5,
  mud: 2.8, marsh: 6, shallowWater: 4, rubble: 2.2, sand: 1.4, snow: 1.3, deepSnow: 2.5, ice: 1.3, deepWater: 0,
};

export class VehicleNav {
  private readonly w: World;
  private readonly known = new Map<string, Measured>();
  private readonly cols: number;
  private readonly rows: number;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  private readonly mark: Int32Array;
  private round = 0;

  constructor(world: World) {
    this.w = world;
    this.cols = Math.floor(world.W / STEP);
    this.rows = Math.floor(world.H / STEP);
    const n = this.cols * this.rows;
    this.cost = new Float32Array(n);
    this.from = new Int32Array(n);
    this.mark = new Int32Array(n);
  }

  /** What this vehicle can cross: tanks push through garden walls, hedges and young trees, the dozer through banks too. */
  measure(def: VehicleDef): Measured {
    const clean = this.w.version === this.w.cleanVersion;
    const old = clean ? (this.w.shared.get(`vehicle ${def.id}`) as Measured | undefined) : this.known.get(def.id);
    if (old && old.version === this.w.version) return old;
    const w = this.w;
    const { W, H, map } = w;
    const heavy = tracked(def);
    const cost = new Float32Array(W * H);
    const room = new Float32Array(W * H).fill(FAR);
    for (let i = 0; i < W * H; i++) {
      cost[i] = SLOW[SURFACES[w.surface[i]!] ?? 'grass'] ?? 1;
      if (cost[i] === 0) room[i] = 0;
    }
    const gates = this.gatesFor(def);
    const ofLine = new Map<number, Gate[]>();
    for (const g of gates) ofLine.set(g.line, [...(ofLine.get(g.line) ?? []), g]);
    /** A straight wall of some thickness with square ends. c = 0 blocks, otherwise it is only slow. */
    const wall = (ax: number, ay: number, bx: number, by: number, half: number, c: number, line: number) => {
      const len = Math.hypot(bx - ax, by - ay) || 0.01;
      const ux = (bx - ax) / len;
      const uy = (by - ay) / len;
      const reach = c === 0 ? FAR : half + 0.2;
      const mine = c === 0 && line >= 0 ? ofLine.get(line) : undefined;
      for (let y = Math.max(0, Math.floor(Math.min(ay, by) - reach)); y <= Math.min(H - 1, Math.max(ay, by) + reach); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(ax, bx) - reach)); x <= Math.min(W - 1, Math.max(ax, bx) + reach); x++) {
          const px = x + 0.5 - ax;
          const py = y + 0.5 - ay;
          const l = px * ux + py * uy;
          const q = Math.abs(px * uy - py * ux) - half;
          const e = l < 0 ? -l : l > len ? l - len : 0;
          const d = Math.max(0, e > 0 && q > 0 ? Math.hypot(e, q) : Math.max(e, q));
          const i = y * W + x;
          if (c > 0) {
            if (d < 0.3 && cost[i]! > 0) cost[i] = Math.max(cost[i]!, c);
          } else if (d < room[i]! && !mine?.some((g) => Math.abs((x + 0.5 - g.x) * g.ny - (y + 0.5 - g.y) * g.nx) < 1.05 && Math.abs((x + 0.5 - g.x) * g.nx + (y + 0.5 - g.y) * g.ny) < 4.5)) room[i] = d;
        }
      }
    };
    const post = (px: number, py: number, r: number, c: number) => {
      const reach = c === 0 ? r + FAR : r + 0.3;
      for (let y = Math.max(0, Math.floor(py - reach)); y <= Math.min(H - 1, py + reach); y++) {
        for (let x = Math.max(0, Math.floor(px - reach)); x <= Math.min(W - 1, px + reach); x++) {
          const d = Math.max(0, Math.hypot(x + 0.5 - px, y + 0.5 - py) - r);
          const i = y * W + x;
          if (c > 0) {
            if (d < 0.3 && cost[i]! > 0) cost[i] = Math.max(cost[i]!, c);
          } else if (d < room[i]!) room[i] = d;
        }
      }
    };
    for (const s of w.segs) {
      if (s.kind === 'inner') continue;
      if (s.kind === 'house') {
        const ruin = w.houses[s.building]!.damage > 0.95 && heavy;
        wall(s.ax, s.ay, s.bx, s.by, 0.2, ruin ? 4 : 0, -1);
        continue;
      }
      const c = s.kind === 'bank' ? (def.hedgeCutter ? 22 : 0) : s.kind === 'wall' ? (heavy && s.solid < 1.7 ? 9 : 0) : s.kind === 'hedge' ? (heavy ? 5 : 0) : 2.5;
      wall(s.ax, s.ay, s.bx, s.by, s.kind === 'bank' ? Math.min(1, s.width * 0.33) : Math.min(0.5, s.width / 2), c, s.line);
    }
    for (let i = 0; i < W * H; i++) if (w.bld[i]! >= 0 && !(w.houses[w.bld[i]!]!.damage > 0.95 && heavy)) room[i] = 0;
    for (const t of map.trees) {
      if (t.kind === 'bush') post(t.at.x, t.at.y, 0.7, 2);
      else post(t.at.x, t.at.y, 0.25, heavy && t.height < 7 && t.kind !== 'oak' ? 6 : 0);
    }
    for (const p of map.props) if (p.solid && p.solid.height > 0.4) post(p.at.x, p.at.y, p.solid.radius, heavy && p.solid.height < 1.2 ? 4 : 0);
    // Steep steps: the sides of a sunken lane, a deep ditch, a quarry. And water that is too deep.
    const climb = heavy ? 1.0 : 0.6;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (w.bld[i]! >= 0) continue;
        const g = w.g[i]!;
        const step = Math.max(Math.abs(w.g[i + 1]! - g), Math.abs(w.g[i + W]! - g), Math.abs(w.g[i - 1]! - g), Math.abs(w.g[i - W]! - g));
        if (step > climb || cost[i] === 0) post(x + 0.5, y + 0.5, 0.5, 0);
        else if (step > climb * 0.5) cost[i] = Math.max(cost[i]!, 2.5);
      }
    }
    const m: Measured = { version: w.version, room, cost, region: new Int32Array(W * H), sizes: [0], gates };
    const need = this.need(def);
    const stack: number[] = [];
    for (let start = 0; start < W * H; start++) {
      if (m.region[start] || room[start]! < need) continue;
      const id = m.sizes.length;
      let n = 0;
      m.region[start] = id;
      stack.push(start);
      while (stack.length) {
        const i = stack.pop()!;
        n++;
        const x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
          if (j < 0 || j >= W * H || m.region[j] || room[j]! < need) continue;
          m.region[j] = id;
          stack.push(j);
        }
      }
      m.sizes.push(n);
    }
    if (clean) this.w.shared.set(`vehicle ${def.id}`, m);
    else this.known.set(def.id, m);
    return m;
  }

  private gatesFor(def: VehicleDef): Gate[] {
    const out: Gate[] = [];
    const w = this.w;
    w.map.lines.forEach((l, line) => {
      if (l.kind !== 'bocage' && l.kind !== 'hedge' && l.kind !== 'stoneWall' && l.kind !== 'railway') return;
      for (const g of [...l.gaps, ...w.newGaps.filter((x) => x.line === line)]) {
        if (Math.abs(g.to - g.from) < def.size.width - 0.1) continue;
        const mid = (g.from + g.to) / 2;
        let done = 0;
        for (let k = 0; k + 1 < l.points.length; k++) {
          const a = l.points[k]!;
          const b = l.points[k + 1]!;
          const len = Math.hypot(b.x - a.x, b.y - a.y);
          if (mid <= done + len || k + 2 === l.points.length) {
            const t = clamp((mid - done) / (len || 1), 0, 1);
            out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx: -(b.y - a.y) / (len || 1), ny: (b.x - a.x) / (len || 1), line });
            break;
          }
          done += len;
        }
      }
    });
    return out;
  }

  /** Half the width. Brushing against a bush is fine. */
  private need(def: VehicleDef): number {
    return def.size.width / 2 + 0.05;
  }

  roomAt(def: VehicleDef, x: number, y: number): number {
    return this.w.inside(x, y) ? this.measure(def).room[this.w.index(x, y)]! : 0;
  }

  fits(def: VehicleDef, x: number, y: number): boolean {
    return this.roomAt(def, x, y) >= this.need(def);
  }

  /** The nearest place where it can stand. region: only on this connected piece of ground. 'large' = not in a closed field. */
  free(def: VehicleDef, p: Vec2, reach = 40, blocks: Blocker[] = [], region: number | 'large' | 'any' = 'any'): Vec2 | null {
    const m = this.measure(def);
    const need = this.need(def);
    const enough = Math.max(...m.sizes) * 0.4;
    const ok = (x: number, y: number) => this.w.inside(x, y) && x > 2 && y > 2 && x < this.w.W - 2 && y < this.w.H - 2 && m.room[this.w.index(x, y)]! >= need &&
      (region === 'any' || (region === 'large' ? m.sizes[m.region[this.w.index(x, y)]!]! >= enough : m.region[this.w.index(x, y)] === region)) &&
      !blocks.some((b) => Math.hypot(b.x - x, b.y - y) < b.r);
    const at = { x: clamp(p.x, 2.5, this.w.W - 2.5), y: clamp(p.y, 2.5, this.w.H - 2.5) };
    if (ok(at.x, at.y)) return at;
    for (let r = 1; r <= reach; r++) {
      const n = Math.max(8, Math.ceil(r * 5));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const x = at.x + Math.sin(a) * r;
        const y = at.y + Math.cos(a) * r;
        if (ok(x, y)) return { x, y };
      }
    }
    return null;
  }

  private straight(m: Measured, need: number, a: Vec2, b: Vec2, blocks: Blocker[]): number {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const n = Math.max(1, Math.ceil(d));
    let sum = 0;
    for (let k = 0; k <= n; k++) {
      const x = a.x + ((b.x - a.x) * k) / n;
      const y = a.y + ((b.y - a.y) * k) / n;
      if (!this.w.inside(x, y)) return Infinity;
      const i = this.w.index(x, y);
      if (m.room[i]! < need) return Infinity;
      for (const q of blocks) if (Math.hypot(q.x - x, q.y - y) < q.r) return Infinity;
      sum += m.cost[i]!;
    }
    return (sum / (n + 1)) * d;
  }

  /** A way for this vehicle, or null. danger: known danger per 8 m, avoided. */
  find(def: VehicleDef, start: Vec2, goal: Vec2, blocks: Blocker[] = [], danger?: { grid: Float32Array; cols: number; weight: number }): Vec2[] | null {
    const m = this.measure(def);
    const need = this.need(def);
    const w = this.w;
    const others = blocks.filter((b) => Math.hypot(b.x - start.x, b.y - start.y) > 0.5);
    // Every field with its own gate is a world of its own. Aim for the nearest point that can really be reached.
    let here = m.region[w.index(start.x, start.y)]!;
    if (!here) {
      const out = this.free(def, start, 6);
      if (out) here = m.region[w.index(out.x, out.y)]!;
    }
    const end = this.free(def, goal, 45, others, here || 'any');
    if (!end) return null;
    const { cols, rows } = this;
    const cell = (p: Vec2) => clamp(Math.floor(p.y / STEP), 0, rows - 1) * cols + clamp(Math.floor(p.x / STEP), 0, cols - 1);
    const s = cell(start);
    const g = cell(end);
    const round = ++this.round;
    const heap: [number, number][] = [];
    const push = (i: number, k: number) => {
      heap.push([i, k]);
      let at = heap.length - 1;
      while (at > 0) {
        const up = (at - 1) >> 1;
        if (heap[up]![1] <= heap[at]![1]) break;
        [heap[up], heap[at]] = [heap[at]!, heap[up]!];
        at = up;
      }
    };
    const pop = (): number => {
      const out = heap[0]![0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let at = 0;
        for (;;) {
          let c = at * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1]![1] < heap[c]![1]) c++;
          if (heap[c]![1] >= heap[at]![1]) break;
          [heap[c], heap[at]] = [heap[at]!, heap[c]!];
          at = c;
        }
      }
      return out;
    };
    this.cost[s] = 0;
    this.from[s] = -1;
    this.mark[s] = round;
    push(s, 0);
    const gx = g % cols;
    const gy = (g / cols) | 0;
    let found = s === g;
    while (heap.length && !found) {
      const i = pop();
      if (i === g) {
        found = true;
        break;
      }
      const x = i % cols;
      const y = (i / cols) | 0;
      const base = this.cost[i]!;
      const outside = m.room[w.index((x + 0.5) * STEP, (y + 0.5) * STEP)]! < need;
      for (const [dx, dy] of NEAR) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 1 || ny < 1 || nx >= cols - 1 || ny >= rows - 1) continue;
        const j = ny * cols + nx;
        const px = (nx + 0.5) * STEP;
        const py = (ny + 0.5) * STEP;
        const room = this.roomHere(m, px, py);
        // From a tight spot it may work its way out, but never into a tighter one.
        if (room < need && !(outside && room >= this.roomHere(m, (x + 0.5) * STEP, (y + 0.5) * STEP) - 0.01)) continue;
        if (others.some((b) => Math.hypot(b.x - px, b.y - py) < b.r)) continue;
        let c = m.cost[w.index(px, py)]! || 3;
        if (room < need + 1.2) c *= 1.35;
        if (danger) c *= 1 + danger.weight * danger.grid[((py / 8) | 0) * danger.cols + ((px / 8) | 0)]!;
        const total = Math.fround(base + c * STEP * (dx && dy ? 1.4142 : 1));
        if (this.mark[j] === round && this.cost[j]! <= total) continue;
        this.mark[j] = round;
        this.cost[j] = total;
        this.from[j] = i;
        const ax = Math.abs(nx - gx);
        const ay = Math.abs(ny - gy);
        push(j, total + 0.55 * STEP * (ax > ay ? ax + 0.414 * ay : ay + 0.414 * ax));
      }
    }
    if (!found) return null;
    let cells: Vec2[] = [];
    for (let i = g; i !== -1; i = this.from[i]!) cells.push({ x: ((i % cols) + 0.5) * STEP, y: (((i / cols) | 0) + 0.5) * STEP });
    cells.reverse();
    cells[0] = { x: start.x, y: start.y };
    cells[cells.length - 1] = end;
    const through = this.throughGates(m, cells);
    cells = through.cells;
    // Straighten where the vehicle fits and nothing is lost.
    const along = [0];
    for (let i = 1; i < cells.length; i++) along.push(along[i - 1]! + Math.min(1e4, this.straight(m, 0, cells[i - 1]!, cells[i]!, [])));
    const out = [cells[0]!];
    let i = 0;
    while (i < cells.length - 1) {
      let best = i + 1;
      for (let j = i + 2; j < cells.length && j < i + 40; j++) {
        if (through.keep.has(cells[j - 1]!)) break;
        if (this.straight(m, need, cells[i]!, cells[j]!, others) <= (along[j]! - along[i]!) * 1.05 + 0.5) best = j;
        else if (j - best > 5) break;
      }
      out.push(cells[best]!);
      i = best;
    }
    return out;
  }

  /** Replaces the steps around a gate by a straight line through its middle. These points are kept when the way is straightened. */
  private throughGates(m: Measured, cells: Vec2[]): { cells: Vec2[]; keep: Set<Vec2> } {
    const keep = new Set<Vec2>();
    let out = cells;
    for (const g of m.gates) {
      const across = (p: Vec2) => (p.x - g.x) * g.nx + (p.y - g.y) * g.ny;
      const beside = (p: Vec2) => Math.abs((p.x - g.x) * g.ny - (p.y - g.y) * g.nx);
      const k = out.findIndex((p, i) => i > 0 && Math.sign(across(p)) !== Math.sign(across(out[i - 1]!)) && beside(p) < 2.6 && Math.hypot(p.x - g.x, p.y - g.y) < 6);
      if (k < 1) continue;
      let lo = k - 1;
      let hi = k;
      while (lo > 0 && Math.abs(across(out[lo]!)) < 3.6 && beside(out[lo]!) < 3.5) lo--;
      while (hi < out.length - 1 && Math.abs(across(out[hi]!)) < 3.6 && beside(out[hi]!) < 3.5) hi++;
      const s = Math.sign(across(out[lo]!)) || -Math.sign(across(out[hi]!)) || 1;
      const a = { x: g.x + g.nx * s * 3, y: g.y + g.ny * s * 3 };
      const b = { x: g.x - g.nx * s * 3, y: g.y - g.ny * s * 3 };
      keep.add(a);
      keep.add(b);
      out = [...out.slice(0, lo + 1), a, b, ...out.slice(hi)];
    }
    return { cells: out, keep };
  }

  /** The most room within the two metre square, because gates rarely lie exactly on the grid. */
  private roomHere(m: Measured, x: number, y: number): number {
    const w = this.w;
    return Math.max(m.room[w.index(x - 0.5, y - 0.5)]!, m.room[w.index(x + 0.5, y - 0.5)]!, m.room[w.index(x - 0.5, y + 0.5)]!, m.room[w.index(x + 0.5, y + 0.5)]!);
  }
}
