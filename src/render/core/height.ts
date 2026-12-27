import type { BattleMap, LineFeature, Prop, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';
import { hash01, noise01 } from './noise.ts';

const softened = new WeakMap<object, ArrayLike<number>>();
/** River banks run in steps from square to square. They are rounded off here, or their shadows on the water would look like a saw. */
function shores(map: BattleMap): ArrayLike<number> {
  const g = map.ground;
  const known = softened.get(g);
  if (known) return known;
  const kind = (names: string[]) => new Set(names.map((n) => (SURFACES as readonly string[]).indexOf(n)));
  const water = kind(['shallowWater', 'deepWater']);
  const firm = kind(['dirtRoad', 'pavedRoad', 'track', 'courtyard', 'rubble']);
  const near: number[] = [];
  for (let r = 1; r + 1 < g.rows; r++) for (let c = 1; c + 1 < g.cols; c++) {
    let wet = false;
    let hard = false;
    for (let dy = -3; dy < 3; dy++) for (let dx = -3; dx < 3; dx++) {
      const x = clamp(Math.floor(c * g.cell) + dx, 0, map.width - 1);
      const y = clamp(Math.floor(r * g.cell) + dy, 0, map.height - 1);
      const s = map.surface[y * map.width + x]!;
      wet ||= water.has(s);
      hard ||= firm.has(s);
    }
    if (wet && !hard) near.push(r * g.cols + c);
  }
  let h: ArrayLike<number> = g.h;
  for (let pass = 0; pass < 2 && near.length; pass++) {
    const next = Float32Array.from(h);
    for (const i of near) {
      next[i] = (h[i]! * 4 + (h[i - 1]! + h[i + 1]! + h[i - g.cols]! + h[i + g.cols]!) * 2 + h[i - g.cols - 1]! + h[i - g.cols + 1]! + h[i + g.cols - 1]! + h[i + g.cols + 1]!) / 16;
    }
    h = next;
  }
  softened.set(g, h);
  return h;
}

/** Ground height, the same way the rules read it: straight lines between the corners of the grid. */
export function groundHeight(map: BattleMap, x: number, y: number): number {
  const g = map.ground;
  const cx = clamp(x / g.cell, 0, g.cols - 1.0001);
  const cy = clamp(y / g.cell, 0, g.rows - 1.0001);
  const c = Math.floor(cx);
  const r = Math.floor(cy);
  const fx = cx - c;
  const fy = cy - r;
  const i = r * g.cols + c;
  const h = shores(map);
  const a = h[i]!;
  const b = h[i + 1] ?? a;
  const d = h[i + g.cols] ?? a;
  const e = h[i + g.cols + 1] ?? b;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
}

const floors = new WeakMap<object, number>();
/** The ground floor of a house: level, and never below the ground that it stands on, so that no grass looks through the boards on a slope. */
export function floorHeight(map: BattleMap, outline: Vec2[]): number {
  const known = floors.get(outline);
  if (known !== undefined) return known;
  const low = Math.min(...outline.map((p) => groundHeight(map, p.x, p.y)));
  let high = Math.max(...outline.map((p) => groundHeight(map, p.x, p.y)));
  const [xs, ys] = [outline.map((p) => p.x), outline.map((p) => p.y)];
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += 1) for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) {
    let inside = false;
    outline.forEach((p, k) => {
      const q = outline[(k + 1) % outline.length]!;
      if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) inside = !inside;
    });
    if (inside) high = Math.max(high, groundHeight(map, x, y));
  }
  const floor = Math.min(high, low + 2.2);
  floors.set(outline, floor);
  return floor;
}

/** A line cut into even steps, with the distance along it. */
export function walk(points: Vec2[], step: number): { x: number; y: number; along: number; dx: number; dy: number }[] {
  const out: { x: number; y: number; along: number; dx: number; dy: number }[] = [];
  let along = 0;
  let next = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1e-6) continue;
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    while (next <= along + length) {
      const t = next - along;
      out.push({ x: a.x + dx * t, y: a.y + dy * t, along: next, dx, dy });
      next += step;
    }
    along += length;
  }
  return out;
}
export const lineLength = (points: Vec2[]): number =>
  points.reduce((n, p, i) => (i ? n + Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y) : 0), 0);

/** A tree that has fallen over a river. It lies from bank to bank, along the heading of the prop: roots at -12 m, the first branches at +7 m. */
export function fallenTrunk(map: BattleMap, p: Prop): { at: (z: number, x?: number) => Vec2; top: (z: number) => number; thick: (z: number) => number } {
  const [s, c] = [Math.sin(p.heading), Math.cos(p.heading)];
  const at = (z: number, x = 0): Vec2 => ({ x: p.at.x + z * s + x * c, y: p.at.y + z * c - x * s });
  const ground = (z: number) => { const q = at(z); return groundHeight(map, q.x, q.y); };
  const [a, b] = [ground(-12) + 0.5, ground(13) + 0.5];
  return { at, top: (z) => a + ((b - a) * (z + 12)) / 25, thick: (z) => 0.39 - (clamp(z, -12, 11) + 12) * 0.0085 };
}

/** The parts of a line between its gaps, and the piece of a line between two places on it. */
export function solidParts(line: LineFeature): { points: Vec2[]; from: number }[] {
  const total = lineLength(line.points);
  const cuts = [...line.gaps].sort((a, b) => a.from - b.from);
  const parts: { points: Vec2[]; from: number }[] = [];
  let from = 0;
  for (const g of [...cuts, { from: total, to: total }]) {
    if (g.from - from > 0.2) parts.push({ points: slice(line.points, from, g.from), from });
    from = Math.max(from, g.to);
  }
  return parts;
}
export function slice(points: Vec2[], from: number, to: number): Vec2[] {
  const out: Vec2[] = [];
  let along = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > 1e-6 && along + l > from && along < to) {
      const t0 = Math.max(0, (from - along) / l);
      const t1 = Math.min(1, (to - along) / l);
      if (!out.length) out.push({ x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0 });
      out.push({ x: a.x + (b.x - a.x) * t1, y: a.y + (b.y - a.y) * t1 });
    }
    along += l;
  }
  return out;
}

/** One step along an earth bank: seven places across it, metres to the side and metres above the ground. */
interface BankStep { x: number; y: number; dx: number; dy: number; out: number[]; rise: number[] }
const ACROSS = [-1, -0.78, -0.42, 0, 0.42, 0.78, 1];
const LIFT = [-0.35, 0.42, 0.9, 1, 0.9, 0.42, -0.35];
/** The lumpy shape of the bank below a hedge. The picture of it and the feet of the men on it both come from here, or some would sink in and others float. */
export function bankShape(line: LineFeature, points: Vec2[], from: number): BankStep[] {
  const luck = hash01(Math.round(line.points[0]!.x * 10), Math.round(line.points[0]!.y * 10), 71);
  const steps = walk(points, 1.1);
  const end = points[points.length - 1]!;
  const last = steps[steps.length - 1];
  if (last) steps.push({ ...last, x: end.x, y: end.y, along: last.along + 1 });
  const high = Math.min(1.5, line.height * 0.4);
  return steps.map((p, i) => {
    const edge = Math.min(1, Math.min(i, steps.length - 1 - i) * 0.75 + 0.02);
    const wild = ACROSS.map((_, k) => noise01((from + p.along) * 0.55 + k * 7 + luck * 50, k * 3 + luck * 9, 2) - 0.5);
    return {
      x: p.x, y: p.y, dx: p.dx, dy: p.dy,
      out: ACROSS.map((s, k) => s * (line.width / 2) * 0.96 * (1 + wild[k]! * 0.22) * (0.55 + 0.45 * edge)),
      rise: LIFT.map((v, k) => high * v * edge * (1 + wild[k]! * 0.5) - (1 - edge) * 0.1),
    };
  });
}

/** Height of the earth banks below hedges, on a half-metre grid, so that men lie on the bank and not inside it. Also of trees that serve as a bridge. */
export class Banks {
  private w: number;
  private h: number;
  private data: Uint16Array;
  private map: BattleMap;
  private opened = 0;
  constructor(map: BattleMap) {
    this.map = map;
    this.w = map.width * 2;
    this.h = map.height * 2;
    this.data = new Uint16Array(this.w * this.h);
    for (const line of map.lines) if (line.kind === 'bocage') this.raise(line, line.gaps);
    for (const p of map.props) {
      if ((p.kind as string) !== 'fallenTree') continue;
      const trunk = fallenTrunk(map, p);
      for (let z = -11.5; z <= 11.5; z += 0.25) for (let x = -1.2; x <= 1.2; x += 0.25) {
        const q = trunk.at(z, x);
        const [i, j] = [Math.floor(q.x * 2), Math.floor(q.y * 2)];
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        this.data[j * this.w + i] = Math.max(0, trunk.top(z) - groundHeight(map, i / 2 + 0.25, j / 2 + 0.25)) * 100;
      }
    }
  }
  private raise(line: LineFeature, gaps: LineFeature['gaps']): void {
    for (const part of solidParts({ ...line, gaps })) {
      const steps = bankShape(line, part.points, part.from);
      for (let n = 0; n + 1 < steps.length; n++) {
        const [p, q] = [steps[n]!, steps[n + 1]!];
        const long = Math.hypot(q.x - p.x, q.y - p.y);
        if (long < 1e-3) continue;
        const [dx, dy] = [(q.x - p.x) / long, (q.y - p.y) / long];
        this.cells(Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y), line.width * 0.6, (x, y, i) => {
          const t = ((x - p.x) * dx + (y - p.y) * dy) / long;
          if (t < -0.25 || t > 1.25) return;
          const u = clamp(t, 0, 1);
          const side = (x - p.x) * -dy + (y - p.y) * dx;
          for (let k = 0; k + 1 < p.out.length; k++) {
            const [a, b] = [p.out[k]! + (q.out[k]! - p.out[k]!) * u, p.out[k + 1]! + (q.out[k + 1]! - p.out[k + 1]!) * u];
            if (side < a || side > b) continue;
            const [ra, rb] = [p.rise[k]! + (q.rise[k]! - p.rise[k]!) * u, p.rise[k + 1]! + (q.rise[k + 1]! - p.rise[k + 1]!) * u];
            const v = (ra + ((rb - ra) * (side - a)) / Math.max(b - a, 1e-3)) * 100;
            if (v > this.data[i]!) this.data[i] = v;
          }
        });
      }
    }
  }
  /** Every cell in a box with some room around it. */
  private cells(x0: number, y0: number, x1: number, y1: number, room: number, each: (x: number, y: number, i: number) => void): void {
    for (let y = Math.max(0, Math.floor((y0 - room) * 2)); y <= Math.min(this.h - 1, (y1 + room) * 2); y++) {
      for (let x = Math.max(0, Math.floor((x0 - room) * 2)); x <= Math.min(this.w - 1, (x1 + room) * 2); x++) each(x / 2 + 0.25, y / 2 + 0.25, y * this.w + x);
    }
  }
  /** Banks that a tank, a charge or the dozer has opened since the last time: there one walks on the ground. */
  open(gaps: { lineId: string; from: number; to: number }[]): void {
    if (gaps.length === this.opened) return;
    const fresh = gaps.slice(this.opened);
    this.opened = gaps.length;
    for (const line of this.map.lines) {
      const mine = fresh.filter((g) => g.lineId === line.id);
      if (line.kind !== 'bocage' || !mine.length) continue;
      for (const g of mine) {
        for (const p of walk(slice(line.points, g.from - 2.5, g.to + 2.5), 0.4)) this.cells(p.x, p.y, p.x, p.y, line.width * 0.6, (x, y, i) => { if (Math.hypot(x - p.x, y - p.y) < line.width * 0.6) this.data[i] = 0; });
      }
      this.raise(line, [...line.gaps, ...gaps.filter((g) => g.lineId === line.id).map((g) => ({ from: g.from, to: g.to, kind: 'hole' as const }))]);
    }
  }
  /** Where a man puts his feet. */
  at(x: number, y: number): number {
    const cx = clamp(x * 2 - 0.5, 0, this.w - 1.01);
    const cy = clamp(y * 2 - 0.5, 0, this.h - 1.01);
    const i = Math.floor(cx);
    const j = Math.floor(cy);
    const fx = cx - i;
    const fy = cy - j;
    const k = j * this.w + i;
    const d = this.data;
    const bank = (d[k]! * (1 - fx) + d[k + 1]! * fx) * (1 - fy) + (d[k + this.w]! * (1 - fx) + d[k + this.w + 1]! * fx) * fy;
    return groundHeight(this.map, x, y) + bank / 100;
  }
}
