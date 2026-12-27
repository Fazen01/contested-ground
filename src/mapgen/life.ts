import type { Building, Prop, Rng, Tree, Vec2 } from '../shared/index.ts';
import { dist, nearest, pointAt, toEdge } from './geometry.ts';
import type { FieldUse } from './plan.ts';
import { SOLID } from './plan.ts';

/**
 * Signs of life that nobody described: hay where it was cut, a trough by the gate, a dung heap in the yard, washing behind the house, and dead
 * cattle where the shells fell. Everything keeps out of the way of roads, gates and described ways. The same map always gets the same things.
 */
export interface Country {
  width: number;
  height: number;
  fields: { id: number; use: FieldUse; cells: number[]; centre: Vec2; axis: number }[];
  /** Which field every square metre belongs to, 0 = none. */
  owner: Int32Array;
  buildings: Building[];
  /** Yard walls and hedges count as things to lean something against, and their openings must stay free. */
  lines: { points: Vec2[]; gaps: { from: number; to: number; kind: string }[] }[];
  roads: { line: Vec2[]; width: number }[];
  ways: Vec2[][];
  trees: Tree[];
  /** What was placed by hand. */
  props: Prop[];
  /** True where a thing can stand: no hedge, wall, ditch, water or road. */
  open(p: Vec2): boolean;
  /** 0 = untouched, 1 = shelled for weeks. */
  battered(p: Vec2): number;
}

const LONG: Record<string, number> = { washingLine: 3, ladder: 1.6, bench: 1, footbridge: 4, barge: 8 };

export function signsOfLife(c: Country, root: Rng): Prop[] {
  const out: Prop[] = [];
  const room = (kind: string): number => SOLID[kind]?.radius ?? LONG[kind] ?? 0.5;
  const openings: { at: Vec2; half: number }[] = [];
  for (const l of c.lines) for (const g of l.gaps) openings.push({ at: pointAt(l.points, (g.from + g.to) / 2).at, half: (g.to - g.from) / 2 });
  const fieldOf = (p: Vec2): number => (p.x < 0 || p.y < 0 || p.x >= c.width || p.y >= c.height ? -1 : c.owner[Math.floor(p.y) * c.width + Math.floor(p.x)]!);
  // Things keep apart: a grid of 16 m squares, so that not everything is compared with everything.
  const near = new Map<number, { at: Vec2; r: number }[]>();
  const key = (x: number, y: number): number => Math.floor(y / 16) * 4096 + Math.floor(x / 16);
  const remember = (at: Vec2, r: number): void => {
    const k = key(at.x, at.y);
    near.set(k, [...(near.get(k) ?? []), { at, r }]);
  };
  for (const t of c.trees) if (t.kind !== 'bush') remember(t.at, 0.6);
  for (const p of c.props) remember(p.at, room(p.kind));
  const crowded = (at: Vec2, r: number): boolean => {
    for (let dy = -16; dy <= 16; dy += 16) for (let dx = -16; dx <= 16; dx += 16) {
      if (near.get(key(at.x + dx, at.y + dy))?.some((o) => dist(o.at, at) < o.r + r + 0.5)) return true;
    }
    return false;
  };
  const boxes = c.roads.map((r) => ({ r, x0: Math.min(...r.line.map((p) => p.x)), x1: Math.max(...r.line.map((p) => p.x)), y0: Math.min(...r.line.map((p) => p.y)), y1: Math.max(...r.line.map((p) => p.y)) }));
  const free = (at: Vec2, r: number): boolean =>
    at.x > 4 && at.y > 4 && at.x < c.width - 4 && at.y < c.height - 4 && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => c.open({ x: at.x + dx!, y: at.y + dy! })) && !crowded(at, r) &&
    openings.every((o) => dist(o.at, at) > o.half + r + 2.2) &&
    boxes.every(({ r: road, x0, x1, y0, y1 }) => {
      const need = road.width / 2 + r + 0.9;
      return at.x < x0 - need || at.x > x1 + need || at.y < y0 - need || at.y > y1 + need || nearest(road.line, at).d > need;
    }) &&
    c.ways.every((w) => nearest(w, at).d > r + 2.2) && c.buildings.every((b) => dist(b.outline[0]!, at) > 60 || toEdge(b.outline, at) > r + 0.25);
  const put = (kind: string, at: Vec2, heading: number): boolean => {
    const r = room(kind);
    if (!free(at, r)) return false;
    remember(at, r);
    out.push({ at: { x: +at.x.toFixed(2), y: +at.y.toFixed(2) }, heading: +heading.toFixed(3), kind, ...(SOLID[kind] ? { solid: SOLID[kind] } : {}) });
    return true;
  };

  // ------------------------------------------------------------ fields
  for (const f of c.fields) {
    const rng = root.fork(`life ${Math.round(f.centre.x / 5)} ${Math.round(f.centre.y / 5)}`);
    if (f.cells.length < 500) continue;
    const spot = (): Vec2 => {
      const i = f.cells[rng.int(0, f.cells.length - 1)]!;
      return { x: (i % c.width) + 0.5, y: Math.floor(i / c.width) + 0.5 };
    };
    const inside = (p: Vec2, r: number): boolean => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dy]) => fieldOf({ x: p.x + dx!, y: p.y + dy! }) === f.id);
    const somewhere = (kind: string, margin: number, heading: number): Vec2 | null => {
      for (let k = 0; k < 8; k++) {
        const at = spot();
        if (inside(at, margin) && put(kind, at, heading)) return at;
      }
      return null;
    };
    if (f.use === 'cutHay' && rng.chance(0.7)) {
      // Stacks stand in rows, as the rake left the hay.
      const count = Math.max(2, Math.round(f.cells.length / rng.range(520, 900)));
      const first = somewhere('haystack', 7, rng.range(0, 6));
      if (first) {
        for (let k = 1, made = 1; k < 40 && made < Math.min(7, count); k++) {
          const [a, b] = [rng.int(-3, 3) * rng.range(13, 15), rng.int(-2, 2) * rng.range(15, 18)];
          const at = { x: first.x + Math.cos(f.axis) * a - Math.sin(f.axis) * b, y: first.y + Math.sin(f.axis) * a + Math.cos(f.axis) * b };
          if (inside(at, 6) && put('haystack', at, rng.range(0, 6))) made++;
        }
      }
    }
    const grazed = f.use === 'pasture' || f.use === 'meadow' || f.use === 'orchard' || f.use === 'oldOrchard';
    if (grazed) {
      // Nobody has buried the cattle. They lie in twos and threes, as the shells found them.
      if (rng.chance(0.1 + 0.4 * c.battered(f.centre))) {
        const first = somewhere('deadCow', 4, rng.range(0, 6));
        for (let k = 0; first && k < rng.int(0, 2); k++) {
          const at = { x: first.x + rng.range(-7, 7), y: first.y + rng.range(-7, 7) };
          if (inside(at, 2.5)) put('deadCow', at, rng.range(0, 6));
        }
      }
      if (f.use !== 'orchard' && rng.chance(0.22)) {
        // The trough stands beside the gate, where the cart can reach it.
        const gate = openings.filter((o) => o.half > 1.2).find((o) => [[4, 0], [-4, 0], [0, 4], [0, -4]].some(([dx, dy]) => fieldOf({ x: o.at.x + dx!, y: o.at.y + dy! }) === f.id));
        for (let k = 0; gate && k < 12; k++) {
          const a = rng.range(0, Math.PI * 2);
          const at = { x: gate.at.x + Math.cos(a) * 6.5, y: gate.at.y + Math.sin(a) * 6.5 };
          if (inside(at, 1.6) && put('trough', at, a)) break;
        }
      }
      if (f.use === 'oldOrchard' && rng.chance(0.25)) somewhere('ladder', 3, rng.range(0, 6));
      if (f.use === 'pasture' && rng.chance(0.1)) somewhere('logPile', 3, rng.range(0, 6));
    }
    if ((f.use === 'ploughed' || f.use === 'crops') && rng.chance(0.2)) somewhere('roller', 4, rng.range(0, 6));
  }

  // ------------------------------------------------------------ houses
  for (const b of c.buildings) {
    if (b.kind === 'church' || b.kind === 'bunker' || b.kind === 'ruin' || b.kind === 'shed') continue;
    const rng = root.fork(`home ${b.id}`);
    // Where somebody has placed things by hand, the yard is finished.
    const mid = b.outline.reduce((s, p) => ({ x: s.x + p.x / b.outline.length, y: s.y + p.y / b.outline.length }), { x: 0, y: 0 });
    const done = c.props.filter((p) => dist(p.at, mid) < 24).length;
    const farm = b.kind === 'farmhouse' || b.kind === 'barn' || b.kind === 'manor';
    if (done > (farm ? 3 : 1)) continue;
    /** A place along one side of the house, some metres from the wall. Edge 0 is the front. */
    const beside = (edge: number, out2: number): { at: Vec2; heading: number } => {
      const p = b.outline[edge]!;
      const q = b.outline[(edge + 1) % b.outline.length]!;
      const t = rng.range(0.15, 0.85);
      const len = dist(p, q) || 1;
      const n = { x: (q.y - p.y) / len, y: -(q.x - p.x) / len };
      const at = { x: p.x + (q.x - p.x) * t + n.x * out2, y: p.y + (q.y - p.y) * t + n.y * out2 };
      // Counter-clockwise outline: the outside is on the right hand.
      return { at, heading: Math.atan2(n.x, n.y) };
    };
    const lean = (kind: string, edges: number[], out2: number, turn = 0): void => {
      for (let k = 0; k < 6; k++) {
        const s = beside(rng.pick(edges), out2);
        if (put(kind, s.at, s.heading + turn)) return;
      }
    };
    const doorFree = [1, 2, 3].filter((e) => e < b.outline.length && !b.openings.some((o) => o.edge === e && o.kind === 'door' && o.storey === 0));
    const sides = doorFree.length ? doorFree : [1, 3];
    if (farm) {
      if (b.kind === 'barn') {
        if (rng.chance(0.7)) lean('dungHeap', [0, 1, 3], rng.range(4, 7));
        if (rng.chance(0.45)) lean('cart', [0, 1, 3], rng.range(3, 6), rng.range(0, 6));
        if (rng.chance(0.3)) lean('hayWagon', [0, 2], rng.range(4, 8), rng.range(0, 6));
        if (rng.chance(0.35)) lean('barrel', sides, 0.9);
      } else {
        if (rng.chance(0.8)) lean('well', [0, 1, 3], rng.range(6, 10));
        if (rng.chance(0.6)) lean('woodpile', sides, 1.6);
        if (rng.chance(0.4)) lean('henhouse', [1, 2, 3], rng.range(4, 9), rng.range(0, 6));
        if (rng.chance(0.4)) lean('washingLine', [2, 3], rng.range(5, 8), Math.PI / 2);
        if (rng.chance(0.35)) lean('bench', [0], 1);
      }
      if (rng.chance(0.25)) lean('trough', [0, 1], rng.range(3, 6));
      if (rng.chance(0.2)) lean('ladder', sides, 0.8);
    } else {
      if (rng.chance(0.22)) lean('woodpile', [2], 1.7);
      if (rng.chance(0.28)) lean('barrel', [2, ...sides], 0.8);
      if (rng.chance(0.16) && b.damage < 0.7) lean('washingLine', [2], rng.range(5, 7), Math.PI / 2);
      if (rng.chance(0.1)) lean('henhouse', [2], rng.range(8, 12), rng.range(0, 6));
      if (rng.chance(0.1)) lean('bench', [0], 0.9);
      // The front room lies in the street.
      if (b.damage > 0.45 && rng.chance(0.4)) lean(rng.pick(['planks', 'crate', 'planks', 'barrel']), [0, 2], rng.range(1.4, 3), rng.range(0, 6));
    }
  }
  return out;
}
