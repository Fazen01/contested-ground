import type { BattleMap } from '../../shared/index.ts';
import { SURFACES } from '../../shared/index.ts';
import { hash01 } from '../core/noise.ts';
import { walk } from '../core/height.ts';

const BARRIERS = new Set(['bocage', 'hedge', 'stoneWall', 'fence', 'ditch', 'sunkenLane', 'stream', 'railway']);

export interface Field { id: number; code: number; area: number; angle: number; tone: number; extra: number; cx: number; cy: number }

/**
 * Finds every field: connected ground of one surface, closed by hedges, walls, ditches or another surface. Each gets its own tone and
 * the direction its farmer worked it in (along its longest side). Result: per square metre code, direction, tone, second random.
 */
export function findFields(map: BattleMap): { cells: Uint8Array; fields: Field[]; label: Int32Array } {
  const { width: w, height: h, surface } = map;
  const wall = new Uint8Array(w * h);
  for (const line of map.lines) {
    if (!BARRIERS.has(line.kind)) continue;
    const r = Math.max(0.8, line.width * 0.4);
    for (const p of walk(line.points, 0.5)) {
      for (let y = Math.floor(p.y - r); y <= p.y + r; y++) {
        for (let x = Math.floor(p.x - r); x <= p.x + r; x++) if (x >= 0 && y >= 0 && x < w && y < h) wall[y * w + x] = 1;
      }
    }
  }
  const label = new Int32Array(w * h).fill(-1);
  const fields: Field[] = [];
  const queue = new Int32Array(w * h);
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1 || wall[start]) continue;
    const code = surface[start]!;
    const id = fields.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    label[start] = id;
    const rim: number[] = [];
    let sx = 0;
    let sy = 0;
    while (head < tail) {
      const i = queue[head++]!;
      const x = i % w;
      const y = (i - x) / w;
      sx += x;
      sy += y;
      let edge = false;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) { edge = true; continue; }
        const j = ny * w + nx;
        if (wall[j] || surface[j] !== code) { edge = true; continue; }
        if (label[j] === -1) {
          label[j] = id;
          queue[tail++] = j;
        }
      }
      if (edge) rim.push(x, y);
    }
    fields.push({
      id, code, area: tail, angle: tail > 40 ? longSide(rim) : 0, cx: sx / tail, cy: sy / tail,
      tone: hash01(Math.round(sx / tail), Math.round(sy / tail), map.seed), extra: hash01(Math.round(sx / tail), Math.round(sy / tail), map.seed + 9),
    });
  }
  // Ground under hedges belongs to the nearest field.
  let front: number[] = [];
  for (let i = 0; i < w * h; i++) if (label[i]! >= 0) front.push(i);
  while (front.length) {
    const next: number[] = [];
    for (const i of front) {
      const x = i % w;
      const y = (i - x) / w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (label[j] !== -1) continue;
        label[j] = label[i]!;
        next.push(j);
      }
    }
    front = next;
  }
  const cells = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const f = fields[label[i]!];
    cells[i * 4] = Math.min(surface[i]!, SURFACES.length - 1);
    cells[i * 4 + 1] = Math.round((((f?.angle ?? 0) / Math.PI + 2) % 1) * 255);
    cells[i * 4 + 2] = Math.round((f?.tone ?? 0.5) * 255);
    cells[i * 4 + 3] = Math.round((f?.extra ?? 0.5) * 255);
  }
  return { cells, fields, label };
}

/** Angle (from east, counter-clockwise) of the longer side of the smallest box around the points. */
function longSide(rim: number[]): number {
  let best = Infinity;
  let angle = 0;
  const step = Math.max(2, Math.floor(rim.length / 800) * 2);
  for (let k = 0; k < 45; k++) {
    const a = (k / 45) * (Math.PI / 2);
    const c = Math.cos(a);
    const s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < rim.length; i += step) {
      const u = rim[i]! * c + rim[i + 1]! * s;
      const v = -rim[i]! * s + rim[i + 1]! * c;
      if (u < u0) u0 = u;
      if (u > u1) u1 = u;
      if (v < v0) v0 = v;
      if (v > v1) v1 = v;
    }
    const area = (u1 - u0) * (v1 - v0);
    if (area < best) {
      best = area;
      angle = u1 - u0 >= v1 - v0 ? a : a + Math.PI / 2;
    }
  }
  return angle;
}
