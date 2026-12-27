import type { BattleMap, Vec2 } from '../../shared/index.ts';
import { clamp } from '../../shared/index.ts';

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
  const a = g.h[i]!;
  const b = g.h[i + 1] ?? a;
  const d = g.h[i + g.cols] ?? a;
  const e = g.h[i + g.cols + 1] ?? b;
  return (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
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

/** Height of the earth banks below hedges, on a half-metre grid, so that men lie on the bank and not inside it. */
export class Banks {
  private w: number;
  private h: number;
  private data: Uint8Array;
  private map: BattleMap;
  constructor(map: BattleMap) {
    this.map = map;
    this.w = map.width * 2;
    this.h = map.height * 2;
    this.data = new Uint8Array(this.w * this.h);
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
