import type { Rng, Vec2 } from '../shared/index.ts';
import { length, nearest, pointAt, rectangle, vec, vecs } from './geometry.ts';
import type { P } from './geometry.ts';
import type { BuildingPlan, LinePlan, MapPlan } from './plan.ts';

/** Do two rectangles overlap? They do not if any side of either one parts them. */
export function touch(a: Vec2[], b: Vec2[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < 2; i++) {
      const p = shape[i]!;
      const q = shape[i + 1]!;
      const nx = q.y - p.y;
      const ny = p.x - q.x;
      const range = (o: Vec2[]): [number, number] => {
        const v = o.map((k) => k.x * nx + k.y * ny);
        return [Math.min(...v), Math.max(...v)];
      };
      const [a0, a1] = range(a);
      const [b0, b1] = range(b);
      const slack = 0.05 * Math.hypot(nx, ny);
      if (a1 <= b0 + slack || b1 <= a0 + slack) return false;
    }
  }
  return true;
}

/** Turns streets into houses, plot walls and gardens. The result is a plan like one written by hand. */
export function buildStreets(plan: MapPlan, rng: Rng): MapPlan {
  if (!plan.streets?.length) return plan;
  const buildings: BuildingPlan[] = [...plan.buildings];
  const lines: LinePlan[] = [...plan.lines];
  const patches = [...(plan.patches ?? [])];
  const lawns: typeof patches = [];
  const p = (x: number, y: number): P => [+x.toFixed(1), +y.toFixed(1)];
  for (const s of plan.streets) {
    const line = vecs(s.line);
    const total = length(line);
    const r = rng.fork(s.id);
    const side = s.side === 'left' ? 1 : -1;
    let along = r.range(...s.between) / 2;
    let n = 0;
    while (along < total - s.front[0]) {
      const front = Math.min(r.range(...s.front), total - along);
      const mid = pointAt(line, along + front / 2);
      const back = { x: -mid.dir.y * side, y: mid.dir.x * side };
      const deep = r.range(...s.deep);
      const setback = r.range(0, 0.7);
      const gone = r.chance(s.empty ?? 0);
      // In a shelled street most gaps are heaps of rubble. The others are yard entrances.
      const heap = gone && s.damage[1] > 0.8 && r.chance(0.6);
      const house = !gone || heap;
      const at = { x: mid.at.x + back.x * (deep / 2 + setback), y: mid.at.y + back.y * (deep / 2 + setback) };
      // Heading of the front: away from the plot, towards the street.
      const look = (Math.atan2(-back.x, -back.y) * 180) / Math.PI;
      const mine = rectangle(at, front, deep, (look * Math.PI) / 180);
      const crowded = buildings.some((b) => touch(mine, rectangle(vec(b.at), b.size[0], b.size[1], (b.front * Math.PI) / 180)));
      if (crowded && house) {
        // On the inside of a bend the corners would run into each other: move on a little.
        along += 1.5;
        continue;
      }
      if (house) {
        n++;
        const size = r.next();
        buildings.push({
          id: `${s.id}${n}`, kind: heap ? 'ruin' : s.kinds ? r.pick(s.kinds) : 'house', at: p(at.x, at.y), size: [+front.toFixed(1), +deep.toFixed(1)], front: +look.toFixed(1),
          storeys: heap ? 1 : size > 0.8 ? 3 : size > 0.2 ? 2 : 1, damage: heap ? 0.95 : +r.range(...s.damage).toFixed(2), roof: r.chance(0.75) ? 'slate' : 'tile',
        });
      }
      if (s.plot) {
        const out = (a: number, d: number): P => {
          const q = pointAt(line, a);
          return p(q.at.x - q.dir.y * side * d, q.at.y + q.dir.x * side * d);
        };
        const d0 = deep + setback + 1.2;
        const d1 = s.plot * r.range(0.8, 1.1);
        const a0 = along;
        const a1 = along + front;
        if (d1 - d0 > 7) {
          lawns.push({ outline: [out(a0 - 3, d0 - 2), out(a1 + 3, d0 - 2), out(a1 + 3, d1 + 1.5), out(a0 - 3, d1 + 1.5)], surface: 'grass', soft: 0.6, overCrops: true });
          // A yard behind the door, the garden after it.
          const cut = d0 + Math.min(6, (d1 - d0) * 0.35);
          patches.push({ outline: [out(a0 + 0.8, d0), out(a1 - 0.8, d0), out(a1 - 0.8, cut), out(a0 + 0.8, cut)], surface: 'courtyard', soft: 0.6 });
          if (r.chance(0.75)) patches.push({ outline: [out(a0 + 1, cut + 1), out(a1 - 1, cut + 1), out(a1 - 1, d1 - 1), out(a0 + 1, d1 - 1)], surface: 'garden', soft: 0.4 });
          const kind = r.chance(0.65) ? 'stoneWall' : 'hedge';
          // On the inside of a bend the walls run towards each other: stop before they meet.
          let end = d0 + 0.6;
          const gap = (d: number): number => {
            const u = out(a0 - 1, d);
            const v = out(a1 + 0.3, d);
            return Math.hypot(u[0] - v[0], u[1] - v[1]);
          };
          while (end < d1 && gap(end) > 4.5) end += 1;
          // Neither may a wall run into the one its neighbour has built: no gardener would dig in such a wedge.
          const others = lines.filter((l) => l.id?.startsWith(`${s.id}-side`)).map((l) => vecs(l.points));
          while (end - d0 > 1 && others.some((o) => nearest(o, vec(out(a1 + 0.3, end))).d < 4)) end -= 1;
          if (end - d0 < 5) {
            along += front + r.range(...s.between);
            continue;
          }
          lines.push({ id: `${s.id}-side${lines.length}`, kind, straight: true, loose: true, points: [out(a1 + 0.3, d0 + 0.6), out(a1 + 0.3, Math.min(end, d1))], height: +r.range(1.1, 1.9).toFixed(1), trees: 0 });
        }
      }
      along += front + r.range(...s.between);
    }
    if (s.plot) {
      const count = Math.max(2, Math.round(total / 18) + 1);
      const pts = Array.from({ length: count }, (_, i) => {
        const q = pointAt(line, (total * i) / (count - 1));
        const d = s.plot! + 1.5;
        return p(q.at.x - q.dir.y * side * d, q.at.y + q.dir.x * side * d);
      });
      lines.push({ id: `${s.id}-back`, kind: 'hedge', points: pts, height: 1.8, trees: 2 });
    }
  }
  return { ...plan, buildings, lines, patches: [...lawns, ...patches] };
}
