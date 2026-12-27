import type { Vec2 } from '../shared/index.ts';
import { headingTo } from '../shared/index.ts';
import type { Appraisal } from './sites.ts';
import { startAreas } from './sites.ts';
import type { Terrain } from './terrain.ts';

/** The ways enemy vehicles can take from each of their start areas, as lists of cells. The second way avoids the first. */
export function tankWays(t: Terrain, g: Appraisal): number[][] {
  const goal = driveable(t, g);
  if (goal < 0) return [];
  const out: number[][] = [];
  const used = new Set<number>();
  for (let n = 0; n < 2; n++) {
    const f = t.wheels().reach([goal], (i) => (used.has(i) ? 3 : 1));
    for (const area of startAreas(t, 'attacker')) {
      let from = -1;
      for (const i of area) if (Number.isFinite(f.cost[i]!) && (from < 0 || f.cost[i]! < f.cost[from]!)) from = i;
      const way = from < 0 ? null : f.way(from).reverse();
      if (!way || way.length < 12) continue;
      out.push(way);
      for (const c of way) used.add(c);
    }
  }
  return out;
}
/** As close to the goal as their tanks can come. A river without a bridge stops them, but they will shoot from its bank. */
export function driveable(t: Terrain, g: Appraisal, type?: string): number {
  const { price } = t.wheels(type);
  const f = t.wheels(type).reach(startAreas(t, 'attacker').flat().filter((i) => Number.isFinite(price[i]!)));
  const goal = t.index(g.places[0]!.at);
  let best = -1;
  for (let i = 0; i < t.size; i++) if (Number.isFinite(f.cost[i]!) && (best < 0 || t.gap(i, goal) < t.gap(best, goal))) best = i;
  return best;
}

/**
 * Where a tank or a gun waits for tanks: it sees a short piece of their way from the side, and only that piece sees it.
 * Whoever sits at the end of a long road wins the first shot and loses the second.
 */
export function traps(t: Terrain, g: Appraisal, hidden: Float32Array, allowed: (i: number) => boolean): { worth: Float32Array; facing: Float32Array } {
  const sum = new Float32Array(t.size);
  const count = new Float32Array(t.size);
  const aims = new Float32Array(t.size);
  const close = new Float32Array(t.size);
  const sx = new Float32Array(t.size);
  const sy = new Float32Array(t.size);
  const ways = tankWays(t, g);
  ways.forEach((way, n) => {
    const weight = n === 0 ? 1 : 0.6;
    for (let k = Math.floor(way.length * 0.2); k < way.length - 3; k += 3) {
      const here = t.centre(way[k]!);
      const next = t.centre(way[Math.min(way.length - 1, k + 3)]!);
      const course = headingTo(here, next);
      const v = t.viewFrom(way[k]!);
      t.around(here, 230, (i, d) => {
        if (v[i]! < 70) return;
        count[i] = count[i]! + 1;
        // Beside the road, but not so close that their infantry walks into it.
        if (d < 50) close[i] = Math.max(close[i]!, 50 - d);
        if (d < 40) return;
        const p = t.centre(i);
        const side = Math.abs(Math.sin(headingTo(here, p) - course));
        sum[i] = sum[i]! + weight * (v[i]! / 255) * (0.25 + 0.75 * side) * Math.min(1, 1.6 - d / 150);
        aims[i] = aims[i]! + 1;
        sx[i] = sx[i]! + here.x;
        sy[i] = sy[i]! + here.y;
      });
    }
  });
  const worth = new Float32Array(t.size).fill(-Infinity);
  const facing = new Float32Array(t.size);
  for (let i = 0; i < t.size; i++) {
    if (aims[i]! < 2 || !allowed(i)) continue;
    const depth = g.toGoal.cost[i]!;
    const p = t.centre(i);
    if (p.x < 15 || p.y < 15 || p.x > t.map.width - 15 || p.y > t.map.height - 15) continue;
    facing[i] = headingTo(p, { x: sx[i]! / aims[i]!, y: sy[i]! / aims[i]! });
    // Not turned away from the enemy: those who come behind would drive into his back.
    const back = Math.max(0, Math.cos(facing[i]! - g.axis)) * 0.5;
    worth[i] = Math.min(1, sum[i]! / 3.5) - 0.06 * Math.max(0, count[i]! - 6) - 0.025 * close[i]! - 0.9 * hidden[i]! + 0.35 * t.hide[i]! + 0.25 * t.cover[i]! - Math.max(0, depth - 120) * 0.006 - back;
  }
  return { worth, facing };
}

/**
 * Share of the places from which a tank could shoot into the village that a gun sees from each square. A gun that only looks at the bridge has to watch while two tanks stand on the slope
 * beside it for ten minutes and nothing touches them.
 */
export function overlook(t: Terrain, g: Appraisal): Float32Array {
  const out = new Float32Array(t.size);
  const { price } = t.wheels();
  const f = t.wheels().reach(startAreas(t, 'attacker').flat().filter((i) => Number.isFinite(price[i]!)));
  const goal = t.index(g.places[0]!.at);
  const v = t.viewFrom(goal, 3);
  const all: number[] = [];
  for (let i = 0; i < t.size; i++) if (v[i]! > 60 && Number.isFinite(f.cost[i]!) && t.gap(i, goal) > 90 && t.gap(i, goal) < 480) all.push(i);
  const stands: number[] = [];
  for (const i of all.sort((a, b) => v[b]! - v[a]! || a - b)) if (stands.length < 18 && stands.every((q) => t.gap(q, i) > 45)) stands.push(i);
  for (const s of stands) {
    const w = t.viewFrom(s, 2);
    for (let i = 0; i < t.size; i++) if (w[i]! > 70) out[i] = out[i]! + 1 / stands.length;
  }
  return out;
}
