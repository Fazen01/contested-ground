import type { BattleMap, Prop, Vec2 } from '../../shared/index.ts';
import { SURFACES, clamp } from '../../shared/index.ts';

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

/** Height of the earth banks below hedges, on a half-metre grid, so that men lie on the bank and not inside it. Also of trees that serve as a bridge. */
export class Banks {
  private w: number;
  private h: number;
  private data: Uint16Array;
  private map: BattleMap;
  constructor(map: BattleMap) {
    this.map = map;
    this.w = map.width * 2;
    this.h = map.height * 2;
    this.data = new Uint16Array(this.w * this.h);
    for (const line of map.lines) {
      if (line.kind !== 'bocage') continue;
      const high = Math.min(1.5, line.height * 0.4);
      const half = line.width / 2;
      for (const p of walk(line.points, 0.4)) {
        if (line.gaps.some((g) => p.along > g.from - 0.3 && p.along < g.to + 0.3)) continue;
        for (let y = Math.floor((p.y - half) * 2); y <= (p.y + half) * 2; y++) {
          for (let x = Math.floor((p.x - half) * 2); x <= (p.x + half) * 2; x++) {
            if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
            const d = Math.abs((x / 2 + 0.25 - p.x) * -p.dy + (y / 2 + 0.25 - p.y) * p.dx) / half;
            const along = Math.abs((x / 2 + 0.25 - p.x) * p.dx + (y / 2 + 0.25 - p.y) * p.dy);
            if (d >= 1 || along > 0.4) continue;
            // The same shape as the bank in buildings/lines.ts.
            const v = high * (d < 0.42 ? 1 - 0.24 * d : d < 0.78 ? 0.9 - (d - 0.42) * 1.33 : 0.42 * (1 - (d - 0.78) / 0.22)) * 100;
            const i = y * this.w + x;
            if (v > this.data[i]!) this.data[i] = v;
          }
        }
      }
    }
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
