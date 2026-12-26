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
