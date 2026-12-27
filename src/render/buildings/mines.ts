import type { BattleMap, SideView, Vec2 } from '../../shared/index.ts';
import { groundHeight } from '../core/height.ts';
import { hash01 } from '../core/noise.ts';
import type { P } from './shape.ts';
import { STUFF, Shape } from './shape.ts';

export type Mines = NonNullable<SideView['mines']>;

/** Where the single mines of one patch lie. */
export function mineSpots(m: Mines[number]): Vec2[] {
  const seed = Math.round(m.at.x * 7.3 + m.at.y * 13.1);
  return Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + hash01(seed, i, 1) * 0.7;
    const r = i === 6 ? 0.3 : m.radius * (0.55 + hash01(seed, i, 2) * 0.3);
    return { x: m.at.x + Math.cos(a) * r, y: m.at.y + Math.sin(a) * r };
  });
}

/** Minefields one side knows about: lids in patches of dug earth. Those of the enemy get white tape and a board with a skull, as the engineers do it. */
export function buildMines(map: BattleMap, mines: Mines): Shape {
  const shape = new Shape();
  const at = (x: number, y: number, h: number): P => [x, groundHeight(map, x, y) + h, -y];
  for (const m of mines) {
    for (const p of mineSpots(m)) {
      const o = at(p.x, p.y, 0.0);
      // Two crossed boxes look round enough for something as large as a plate.
      for (const t of [0, Math.PI / 4]) shape.box(o[0], o[1], o[2], 0.125, 0.045, 0.125, t, STUFF.iron);
      shape.box(o[0], o[1] + 0.045, o[2], 0.045, 0.02, 0.045, 0.4, STUFF.iron);
    }
  }
  for (const own of [true, false]) {
    const group = mines.filter((m) => m.own === own);
    const reach = (m: Mines[number]) => m.radius + 0.7;
    const inside = (x: number, y: number, but: Mines[number]) => group.some((o) => o !== but && Math.hypot(o.at.x - x, o.at.y - y) < reach(o) - 0.02);
    let sinceBoard = 9;
    for (const m of group) {
      // The tape runs around patches that touch as if they were one.
      const n = 14;
      const seed = Math.round(m.at.x * 3.1 + m.at.y * 5.7);
      const ring = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const r = reach(m) + (hash01(seed, i, 4) - 0.5) * 0.35;
        return { x: m.at.x + Math.cos(a) * r, y: m.at.y + Math.sin(a) * r, a };
      });
      const open = ring.map((p) => !inside(p.x, p.y, m));
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % n]!;
        if (!open[i]) return;
        if (i % 2 === 0) shape.bar(at(p.x, p.y, -0.1), at(p.x, p.y, 0.62), 0.022, STUFF.wood);
        if (own || !open[(i + 1) % n]) return;
        const mid = at((p.x + q.x) / 2, (p.y + q.y) / 2, 0.42);
        shape.bar(at(p.x, p.y, 0.56), mid, 0.026, STUFF.cloth, 0.25);
        shape.bar(mid, at(q.x, q.y, 0.56), 0.026, STUFF.cloth, 0.25);
      });
      // A board now and then, leaning back so that it can be read from above too.
      const k = open.findIndex((v, i) => v && i % 2 === 0);
      if (k < 0 || ++sinceBoard < 4) continue;
      sinceBoard = 0;
      const p = ring[k]!;
      const [c, s] = [Math.cos(p.a), Math.sin(p.a)];
      const lean = (u: number, v: number, lift: number): P => at(p.x - s * u + c * v * 0.8, p.y + c * u + s * v * 0.8, 0.72 - v * 0.62 + lift);
      const slab = (u0: number, u1: number, v0: number, v1: number, lift: number, stuff: 13 | 22) => shape.quad(lean(u0, v1, lift), lean(u1, v1, lift), lean(u1, v0, lift), lean(u0, v0, lift), stuff);
      slab(-0.34, 0.34, -0.24, 0.24, 0, STUFF.cloth);
      // Skull and bones, as rough as painted in a hurry.
      slab(-0.11, 0.11, -0.19, -0.01, 0.012, STUFF.dark);
      slab(-0.065, 0.065, -0.01, 0.055, 0.012, STUFF.dark);
      for (const u of [-0.075, 0.018]) slab(u, u + 0.057, -0.12, -0.055, 0.02, STUFF.cloth);
      slab(-0.24, 0.24, 0.10, 0.135, 0.012, STUFF.dark);
      slab(-0.2, 0.2, 0.165, 0.2, 0.012, STUFF.dark);
    }
  }
  return shape;
}
