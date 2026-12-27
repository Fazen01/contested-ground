import type { BattleMap, Vec2 } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { bounds, layers, nearest, toEdge, vecs } from './geometry.ts';
import type { P } from './geometry.ts';
import type { GroundPlan } from './plan.ts';

export type Ground = BattleMap['ground'];

const CELL = 2;

/** Cubic blend through four values, so that slopes have no visible corners. */
function cubic(a: number, b: number, c: number, d: number, t: number): number {
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

export function buildGround(plan: GroundPlan, width: number, height: number, seed: number): Ground {
  const cols = width / CELL + 1;
  const rows = height / CELL + 1;
  const h = new Float32Array(cols * rows);
  const src = plan.heights;
  const base = plan.base ?? 0;
  const val = (r: number, c: number): number => {
    const row = src[clamp(r, 0, src.length - 1)]!;
    return row[clamp(c, 0, row.length - 1)]! - base;
  };
  const folds = (plan.folds ?? []).map((f) => ({ line: vecs(f.path), depth: f.depth, width: f.width, opens: f.opens ?? 0, total: 0, box: bounds(vecs(f.path), f.width + 1) }));
  for (const f of folds) f.total = nearest(f.line, f.line[f.line.length - 1]!).along;
  const rough = plan.rough ?? 0.25;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * CELL;
      const y = r * CELL;
      const gx = x / plan.step;
      const gy = y / plan.step;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const line = (k: number): number => cubic(val(iy + k, ix - 1), val(iy + k, ix), val(iy + k, ix + 1), val(iy + k, ix + 2), gx - ix);
      let z = cubic(line(-1), line(0), line(1), line(2), gy - iy);
      for (const f of folds) {
        if (x < f.box.x0 || x > f.box.x1 || y < f.box.y0 || y > f.box.y1) continue;
        const n = nearest(f.line, { x, y });
        const open = f.opens ? Math.min(1, n.along / f.opens) : 1;
        const width = f.width * (0.5 + 0.5 * open);
        if (n.d < width) {
          // Soft at the sides and at both ends.
          const ends = clamp(Math.min(n.along, f.total - n.along) / (f.width * 1.2), 0, 1);
          const s = 0.5 + 0.5 * Math.cos((Math.PI * n.d) / width);
          z -= f.depth * s * (0.15 + 0.85 * ends) * (0.35 + 0.65 * open);
        }
      }
      z += layers(x / 34, y / 34, seed + 11, 3) * rough;
      h[r * cols + c] = z;
    }
  }
  return { cell: CELL, cols, rows, h };
}

/**
 * A gully as rain cuts it (balka, yar), for `ground.folds`: a winding bed, and arms that are shallower. Arms are written from their upper end to the bed. Never build one
 * as a ditch: that looks like a slot cut with a knife. Rows of bushes along one side make it readable from above. With `opens` it begins as a shallow furrow
 * and is a real gully only after this many metres. Write the bed from its upper end then, with bends of different lengths, or it looks like a flash of lightning.
 */
export function balka(bed: P[], depth: number, width: number, arms: P[][] = [], opens = 0): NonNullable<GroundPlan['folds']> {
  return [{ path: bed, depth, width, opens }, ...arms.map((path) => ({ path, depth: depth * 0.62, width: width * 0.68, opens: opens * 0.4 }))];
}

export function heightAt(g: Ground, x: number, y: number): number {
  const cx = clamp(x / g.cell, 0, g.cols - 1.001);
  const cy = clamp(y / g.cell, 0, g.rows - 1.001);
  const c = Math.floor(cx);
  const r = Math.floor(cy);
  const fx = cx - c;
  const fy = cy - r;
  const i = r * g.cols + c;
  return (g.h[i]! * (1 - fx) + g.h[i + 1]! * fx) * (1 - fy) + (g.h[i + g.cols]! * (1 - fx) + g.h[i + g.cols + 1]! * fx) * fy;
}

/**
 * Levels the ground under a building or yard and blends it into the slope around. `natural` is the ground before anybody built on it. `room` says how much of that is allowed at a
 * place, 0 to 1: nobody digs up the road for his yard, or two houses on a slope would turn the street between them into a cliff.
 */
export function level(g: Ground, shape: readonly Vec2[], soft: number, natural: Ground, room: (x: number, y: number) => number = () => 1): void {
  const mid = shape.reduce((s, p) => ({ x: s.x + p.x / shape.length, y: s.y + p.y / shape.length }), { x: 0, y: 0 });
  const target = shape.reduce((s, p) => s + heightAt(natural, p.x, p.y), heightAt(natural, mid.x, mid.y)) / (shape.length + 1);
  const reach = Math.max(...shape.map((p) => Math.hypot(p.x - mid.x, p.y - mid.y))) + soft;
  for (let r = Math.max(0, Math.floor((mid.y - reach) / g.cell)); r <= Math.min(g.rows - 1, Math.ceil((mid.y + reach) / g.cell)); r++) {
    for (let c = Math.max(0, Math.floor((mid.x - reach) / g.cell)); c <= Math.min(g.cols - 1, Math.ceil((mid.x + reach) / g.cell)); c++) {
      const d = toEdge(shape, { x: c * g.cell, y: r * g.cell }) - 1;
      if (d >= soft) continue;
      const k = (d <= 0 ? 1 : 0.5 + 0.5 * Math.cos((Math.PI * d) / soft)) * room(c * g.cell, r * g.cell);
      const i = r * g.cols + c;
      g.h[i] = g.h[i]! + (target - g.h[i]!) * k;
    }
  }
}

/** Cuts a river into the ground: water at one level, banks that rise to the fields. `beyond` gives the metres from the water's edge, negative in it. */
export function carveRiver(g: Ground, beyond: (x: number, y: number) => number, water: number, bank: number): void {
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const d = beyond(c * g.cell, r * g.cell);
      if (d > 45) continue;
      const i = r * g.cols + c;
      if (d <= 0.5) g.h[i] = water;
      // Steep at the water, rounded at the top.
      else if (d < bank) g.h[i] = water + 0.25 + (Math.max(g.h[i]!, water + 0.6) - water - 0.25) * Math.sin((d / bank) * (Math.PI / 2)) ** 0.8;
      else if (g.h[i]! < water + 0.6) g.h[i] = water + 0.6;
    }
  }
}

/** Raises a deck between two points. */
export function raiseDeck(g: Ground, a: Vec2, b: Vec2, width: number, ends: [number, number], rise: number): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  for (let r = 0; r < g.rows; r++) {
    for (let c = 0; c < g.cols; c++) {
      const p = { x: c * g.cell, y: r * g.cell };
      const n = nearest([a, b], p);
      if (n.d > width / 2 + 1.5 || n.along <= 0.01 || n.along >= len - 0.01) continue;
      const t = n.along / len;
      g.h[r * g.cols + c] = ends[0] + (ends[1] - ends[0]) * t + rise * Math.sin(Math.PI * t);
    }
  }
}
