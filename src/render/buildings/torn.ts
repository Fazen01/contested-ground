import type { BattleMap, MapScars, Rng, Vec2 } from '../../shared/index.ts';
import { createRng } from '../../shared/index.ts';
import { groundHeight, walk } from '../core/height.ts';
import { slice, solidParts } from '../ground/bake.ts';
import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';

/** From this radius on a crater leaves nothing standing in it. */
export const BIG = 2.2;
/** Craters big enough to tear the leaves of a hedge beside them. */
export const SMALL = 0.7;

/**
 * What is left where a shell, a charge or a tank has opened a hedge: broken stems and roots at both ends, branches thrown outwards, twigs below a hedge that a
 * smaller shell has only thinned, and trees that lie beside the hole where they stood.
 */
export function buildTorn(map: BattleMap, scars: MapScars): Shape {
  const shape = new Shape();
  const at = (p: Vec2, up: number): P => [p.x, groundHeight(map, p.x, p.y) + up, -p.y];
  const go = (p: Vec2, a: number, d: number): Vec2 => ({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d });
  /** A branch that lies on the ground, with a few side twigs. */
  const branch = (from: Vec2, a: number, long: number, thick: number, rng: Rng) => {
    let p = from;
    let way = a;
    for (let k = 0; k < 3; k++) {
      const q = go(p, way, long / 3);
      const up = thick + rng.range(0, 0.16);
      shape.bar(at(p, k ? up : thick), at(q, thick + rng.range(0, 0.2)), thick * (1 - k * 0.28), STUFF.bark);
      if (long > 0.7) for (const s of [-1, 1]) if (rng.chance(0.7)) shape.bar(at(q, thick), at(go(q, way + s * rng.range(0.4, 1.0), long * rng.range(0.14, 0.3)), rng.range(0.03, 0.3)), thick * 0.42, STUFF.bark);
      p = q;
      way += rng.range(-0.35, 0.35);
    }
  };
  const lines = new Map(map.lines.map((l) => [l.id, l]));
  for (const g of scars.gaps) {
    const line = lines.get(g.lineId);
    if (!line || line.kind !== 'bocage' && line.kind !== 'hedge') continue;
    const rng = createRng(map.seed).fork(`torn ${g.lineId} ${Math.round(g.from * 2)}`);
    const wild = line.kind === 'bocage';
    const bank = wild ? Math.min(1.5, line.height * 0.4) : 0.05;
    const part = slice(line.points, g.from, g.to);
    if (part.length < 2) continue;
    for (const [end, next] of [[part[0]!, part[1]!], [part[part.length - 1]!, part[part.length - 2]!]] as const) {
      // Into the gap.
      const a = Math.atan2(next.y - end.y, next.x - end.x);
      for (let k = 0; k < (wild ? 9 : 4); k++) {
        // Stems, broken off at different heights and leaning away from the blast. Bare wood shows at the break.
        const foot = go(go(end, a, rng.range(-0.7, 0.35)), a + Math.PI / 2, rng.range(-0.36, 0.36) * line.width);
        const high = rng.range(0.25, 1.5) * (wild ? 1 : 0.6);
        const top = go(foot, a + Math.PI + rng.range(-0.9, 0.9), high * rng.range(0.1, 0.6));
        const thick = rng.range(0.018, 0.055);
        shape.bar(at(foot, bank * 0.45), at(top, bank * 0.6 + high), thick, STUFF.bark);
        shape.bar(at(top, bank * 0.6 + high), at(go(top, rng.range(0, 6.3), 0.03), bank * 0.6 + high + rng.range(0.05, 0.16)), thick * 0.6, STUFF.rail);
      }
      // Roots hang out of the bank.
      if (wild) for (let k = 0; k < 11; k++) {
        const foot = go(go(end, a, rng.range(0.0, 0.5)), a + Math.PI / 2, rng.range(-0.42, 0.42) * line.width);
        const tip = go(foot, a + rng.range(-0.6, 0.6), rng.range(0.3, 0.95));
        shape.bar(at(foot, bank * rng.range(0.25, 0.75)), at(tip, rng.range(0.02, 0.3)), rng.range(0.008, 0.022), STUFF.bark);
      }
    }
    // Thrown outwards, to both sides.
    const middle = part[Math.floor(part.length / 2)]!;
    const along = Math.atan2(part[part.length - 1]!.y - part[0]!.y, part[part.length - 1]!.x - part[0]!.x);
    const half = (g.to - g.from) / 2;
    for (let k = 0; k < Math.round((wild ? 5 : 2) + half * 2); k++) {
      const a = along + (rng.chance(0.5) ? 1 : -1) * (Math.PI / 2 + rng.range(-0.85, 0.85));
      branch(go(go(middle, along, rng.range(-1, 1) * half), a, rng.range(1.2, 2.2 + half)), a + rng.range(-0.7, 0.7), rng.range(0.5, 2.3), rng.range(0.012, 0.045), rng);
    }
  }
  // Twigs below hedges that were only thinned.
  for (const c of scars.craters) {
    if (c.radius < SMALL || c.radius >= BIG || !beside(map, c)) continue;
    const rng = createRng(map.seed).fork(`twigs ${Math.round(c.at.x * 2)} ${Math.round(c.at.y * 2)}`);
    for (let k = 0; k < 4; k++) branch(go(c.at, rng.range(0, 6.3), c.radius * rng.range(0.9, 1.7)), rng.range(0, 6.3), rng.range(0.3, 1.0), rng.range(0.008, 0.02), rng);
  }
  // Trees that stood in a big hole lie beside it, their roots towards it.
  for (const { tree, crater } of felled(map, scars)) {
    if (tree.kind === 'stump' || tree.kind === 'bush') continue;
    const rng = createRng(map.seed).fork(`felled ${tree.at.x.toFixed(1)} ${tree.at.y.toFixed(1)}`);
    const a = Math.hypot(tree.at.x - crater.at.x, tree.at.y - crater.at.y) > 0.3 ? Math.atan2(tree.at.y - crater.at.y, tree.at.x - crater.at.x) : rng.range(0, 6.3);
    const thick = Math.min(0.34, 0.05 + tree.height * 0.018);
    const long = Math.min(tree.height * 0.7, 9);
    const foot = go(crater.at, a, crater.radius * 0.8);
    const tip = go(foot, a + rng.range(-0.2, 0.2), long);
    const mid = go(foot, a, long * 0.45);
    shape.bar(at(foot, thick * 0.8), at(mid, thick + 0.12), thick, STUFF.bark);
    shape.bar(at(mid, thick + 0.12), at(tip, 0.4), thick * 0.62, STUFF.bark);
    for (let k = 0; k < 9; k++) { const b = rng.range(0, 6.3); shape.bar(at(foot, thick), at(go(foot, a + Math.PI + Math.cos(b) * 0.9, rng.range(0.3, 0.9)), thick + Math.sin(b) * 0.7 + 0.2), rng.range(0.02, 0.06), STUFF.bark); }
    for (let k = 0; k < 9; k++) {
      const t = rng.range(0.4, 1);
      const p = { x: foot.x + (tip.x - foot.x) * t, y: foot.y + (tip.y - foot.y) * t };
      branch(p, a + rng.range(0.4, 1.2) * (k % 2 ? 1 : -1), long * rng.range(0.14, 0.34), thick * 0.22, rng);
    }
  }
  return shape;
}

/** Where hedges stand, on a grid of 2 m: worked out once for a map. */
const HEDGES = new WeakMap<BattleMap, { cells: Uint8Array; wide: number }>();
/** Whether this crater lies so close to a hedge that the hedge has felt it. */
export function beside(map: BattleMap, c: MapScars['craters'][number]): boolean {
  let g = HEDGES.get(map);
  if (!g) {
    const wide = Math.ceil(map.width / 2) + 1;
    g = { cells: new Uint8Array(wide * (Math.ceil(map.height / 2) + 1)), wide };
    for (const line of map.lines) if (line.kind === 'bocage' || line.kind === 'hedge') for (const part of solidParts(line)) for (const p of walk(part.points, 1)) g.cells[Math.floor(p.y / 2) * wide + Math.floor(p.x / 2)] = 1;
    HEDGES.set(map, g);
  }
  const r = Math.ceil((c.radius * 1.5 + 0.9) / 2);
  const [x, y] = [Math.floor(c.at.x / 2), Math.floor(c.at.y / 2)];
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (x + i >= 0 && x + i < g.wide && g.cells[(y + j) * g.wide + x + i]) return true;
  return false;
}

/** Trees that stood where a big shell has dug its hole. */
export function felled(map: BattleMap, scars: MapScars): { tree: BattleMap['trees'][number]; crater: MapScars['craters'][number] }[] {
  const big = scars.craters.filter((c) => c.radius >= BIG);
  if (!big.length) return [];
  return map.trees.flatMap((tree) => {
    const crater = big.find((c) => Math.hypot(c.at.x - tree.at.x, c.at.y - tree.at.y) < c.radius * 0.95);
    return crater ? [{ tree, crater }] : [];
  });
}
