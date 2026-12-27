import type { Rng, Vec2 } from '../shared/index.ts';
import { boxesOf } from './buildings.ts';
import { length, nearest, pointAt, slice, toEdge, vec, vecs } from './geometry.ts';
import type { P } from './geometry.ts';
import { SOLID } from './plan.ts';
import type { BuildingPlan, LinePlan, MapPlan } from './plan.ts';

/** Do two rectangles overlap? They do not if any side of either one parts them. */
export function touch(a: Vec2[], b: Vec2[]): boolean {
  // Most pairs lie far apart: compare the circles around them first, or a town takes seconds.
  const [a0, a2, b0, b2] = [a[0]!, a[2]!, b[0]!, b[2]!];
  const reach = Math.hypot(a0.x - a2.x, a0.y - a2.y) + Math.hypot(b0.x - b2.x, b0.y - b2.y);
  if (Math.hypot(a0.x + a2.x - b0.x - b2.x, a0.y + a2.y - b0.y - b2.y) > reach) return false;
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

/** The first free piece of a yard wall or fence that somebody has drawn through a house. Nothing, if hardly any is left. */
export function beforeHouses(l: LinePlan, houses: Vec2[][]): LinePlan[] {
  const line = vecs(l.points);
  const long = length(line);
  const hit = (d: number): boolean => {
    const q = pointAt(line, d).at;
    const spot = [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]].map(([x, y]) => ({ x: q.x + x!, y: q.y + y! }));
    return houses.some((o) => touch(spot, o));
  };
  let from = 0;
  while (from < long && hit(from)) from += 0.5;
  let to = from;
  while (to < long && !hit(Math.min(long, to + 0.5))) to = Math.min(long, to + 0.5);
  if (to - from < 2.5) return [];
  return [from === 0 && to === long ? l : { ...l, points: slice(line, from, to).map((q): P => [+q.x.toFixed(1), +q.y.toFixed(1)]) }];
}

/** How somebody once built on his plot: along the street, with the gable to it, behind a small yard, or as a farm with a barn across. */
type Way = 'along' | 'gable' | 'yard' | 'farm';

/**
 * Turns streets into houses, plot walls and gardens. The result is a plan like one written by hand. No two plots are alike, because no two owners were: houses stand a little
 * askew, some turn the gable to the street or keep a yard in front, a third have a wing or a lean-to at the back, and small sheds stand at the end of the garden.
 * Where the houses stand wall to wall (a town), the fronts stay in line and the disorder is behind them.
 */
export function buildStreets(plan: MapPlan, rng: Rng): MapPlan {
  if (!plan.streets?.length) return plan;
  const buildings: BuildingPlan[] = [...plan.buildings];
  const taken: Vec2[][] = plan.buildings.flatMap((b) => boxesOf(b));
  const lines: LinePlan[] = [...plan.lines];
  const patches = [...(plan.patches ?? [])];
  const lawns: typeof patches = [];
  const roads = plan.roads.map((r) => ({ line: vecs(r.points), room: r.width / 2 + 0.7 }));
  const ways = plan.approaches.map((a) => vecs(a.path));
  const given = plan.lines.map((l) => ({ line: vecs(l.points), room: (l.width ?? 1.6) / 2 + 0.8 }));
  const p = (x: number, y: number): P => [+x.toFixed(1), +y.toFixed(1)];
  const crowded = (b: BuildingPlan): boolean => boxesOf(b, 0.1).some((mine) => taken.some((o) => touch(mine, o)));
  /** Corners and middles of the walls. */
  const rim = (boxes: Vec2[][]): Vec2[] => boxes.flatMap((o) => o.flatMap((q, i) => [q, { x: (q.x + o[(i + 1) % 4]!.x) / 2, y: (q.y + o[(i + 1) % 4]!.y) / 2 }]));
  const onRoad = (b: BuildingPlan): boolean => rim(boxesOf(b)).some((q) => roads.some((k) => nearest(k.line, q).d < k.room - 0.6));
  /** Sheds, barns and wings only go where nothing else is: no road, no way to attack, no hedge that somebody has drawn. */
  const spare = (b: BuildingPlan, boxes = boxesOf(b)): boolean =>
    !crowded(b) && rim(boxes).every((q) =>
      q.x > 2 && q.y > 2 && q.x < plan.width - 2 && q.y < plan.height - 2 && [...roads, ...given].every((r) => nearest(r.line, q).d > r.room) && ways.every((w) => nearest(w, q).d > 2));
  const build = (b: BuildingPlan): void => {
    buildings.push(b);
    taken.push(...boxesOf(b));
  };
  /** What is built behind the houses of a town, after all fronts stand. */
  const behind: (() => void)[] = [];
  for (const s of plan.streets) {
    const line = vecs(s.line);
    const total = length(line);
    const r = rng.fork(s.id);
    const side = s.side === 'left' ? 1 : -1;
    const town = s.between[1] < 1.2;
    const before = buildings.length;
    const room = s.plot ?? 0;
    let along = r.range(...s.between) / 2;
    let n = 0;
    while (along < total - s.front[0]) {
      const wide = Math.min(r.range(...s.front), total - along);
      const start = pointAt(line, along + wide / 2);
      const back = { x: -start.dir.y * side, y: start.dir.x * side };
      /** u along the street from the middle of the plot, v away from it. */
      const at = (u: number, v: number): P => p(start.at.x + start.dir.x * u + back.x * v, start.at.y + start.dir.y * u + back.y * v);
      const facing = (x: number, y: number): number => (Math.atan2(x, y) * 180) / Math.PI;
      const street = facing(-back.x, -back.y);
      const gone = r.chance(s.empty ?? 0);
      // In a shelled street most gaps are heaps of rubble. The others are yard entrances.
      const heap = gone && s.damage[1] > 0.8 && r.chance(0.6);
      const luck = r.next();
      const way: Way = town || heap || room < 18 || wide < 8 ? 'along' : luck < 0.2 ? 'gable' : luck < 0.36 && room >= 22 ? 'yard' : luck < 0.5 && room >= 22 && wide >= 10 ? 'farm' : 'along';
      const hand = r.chance(0.5) ? 1 : -1;
      const deep = +(r.range(...s.deep) * (town ? r.range(0.92, 1.12) : r.range(0.88, 1.1))).toFixed(1);
      const setback = way === 'yard' ? r.range(4.5, 7) : town ? r.range(0, 0.5) : 0.25 + 1.4 * r.next() ** 2;
      const askew = town ? 0 : r.range(-3.5, 3.5);
      // One house is hardly scratched and the next one is gone: shells do not spread their damage evenly.
      const t = r.next();
      const spread = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
      const damage = heap ? 0.95 : +(s.damage[0] + (s.damage[1] - s.damage[0]) * spread).toFixed(2);
      const size = r.next();
      const storeys = heap ? 1 : town ? (size > 0.8 ? 3 : size > 0.2 ? 2 : 1) : size > 0.93 ? 3 : size > 0.27 ? 2 : 1;
      const kind = heap ? 'ruin' : s.kinds ? r.pick(s.kinds) : 'house';
      const roof = r.chance(0.75) ? 'slate' : 'tile';
      // A small house leaves room for a gate beside it.
      const long = way === 'gable' ? +Math.min(13, deep * r.range(1.35, 1.7)).toFixed(1) : +(town || heap || wide < 9.5 || !r.chance(0.3) ? wide : wide * r.range(0.68, 0.82)).toFixed(1);
      const slim = Math.min(deep, 7.2, wide - 2.4);
      const off = way === 'gable' ? hand * (wide / 2 - slim / 2) : hand * (wide - long) / 2;
      const house: BuildingPlan = way === 'gable'
        ? { id: `${s.id}${n + 1}`, kind, at: at(off, setback + long / 2), size: [long, +slim.toFixed(1)], front: +(facing(-hand * start.dir.x, -hand * start.dir.y) + askew).toFixed(1), storeys, damage, roof }
        : { id: `${s.id}${n + 1}`, kind, at: at(off, setback + deep / 2), size: [long, deep], front: +(street + askew).toFixed(1), storeys, damage, roof };
      const built = !gone || heap;
      if (built && (crowded(house) || onRoad(house))) {
        // On the inside of a bend the corners would run into each other, at a corner into the next street: move on a little.
        along += 1.5;
        continue;
      }
      if (built) {
        n++;
        const wing = { end: r.chance(0.5) ? 'left' as const : 'right' as const, long: +Math.min(long * 0.45, r.range(3.6, 5)).toFixed(1), deep: +r.range(2.6, town ? 5 : 4.6).toFixed(1) };
        const winged = { ...house, wing };
        const grown = way !== 'gable' && !heap && damage < 0.9 && long >= 8 && r.chance(town ? 0.45 : 0.3) && spare(winged, boxesOf(winged).slice(1));
        build(grown ? winged : house);
        /** Something small on this plot, if there is room. */
        const small = (key: string, b: Omit<BuildingPlan, 'id' | 'damage'>): boolean => {
          const made: BuildingPlan = { id: `${s.id}${n}${key}`, damage: +Math.min(0.95, damage * r.range(0.5, 1.3)).toFixed(2), ...b };
          if (!spare(made)) return false;
          build(made);
          return true;
        };
        const end = setback + (way === 'gable' ? long : deep);
        if (s.courts) {
          const [name, own, reach, first] = [`${s.id}${n}`, rng.fork(`${s.id} court ${n}`), s.courts, end + (grown ? wing.deep : 0) + 0.3];
          const inner = facing(-hand * start.dir.x, -hand * start.dir.y);
          behind.push(() => {
            const add = (key: string, b: Omit<BuildingPlan, 'id' | 'damage'>): boolean => {
              const made: BuildingPlan = { id: `${name}${key}`, damage: +own.range(...s.damage).toFixed(2), ...b };
              if (!spare(made)) return false;
              build(made);
              return true;
            };
            // Stables, workshops, rooms for the apprentices: a wing along the wall of the neighbour, as long as the court allows.
            const slope = own.range(-4, 4);
            const d = +own.range(4.4, 6.2).toFixed(1);
            let l = own.range(0.42, 0.88) * reach;
            while (l > 5.5 && own.chance(0.82) && !add('w', { kind: own.pick(['house', 'house', 'shed', 'barn']), at: at(hand * (wide / 2 - d / 2 - 0.1), first + l / 2), size: [+l.toFixed(1), d], front: +(inner + slope).toFixed(1), storeys: own.chance(0.4) ? 2 : 1, roof: own.chance(0.6) ? 'slate' : 'tile' })) l -= 2.5;
            // Something across at the far end, seldom exactly square to the rest.
            if (own.chance(0.4)) {
              const [w, t] = [+own.range(5, 8.5).toFixed(1), +own.range(4, 5.4).toFixed(1)];
              add('x', { kind: own.pick(['shed', 'shed', 'barn']), at: at(-hand * own.range(-0.5, 1.5), first + reach * own.range(0.75, 1.05)), size: [w, t], front: +(street + own.range(-12, 12)).toFixed(1), storeys: 1 });
            }
            if (own.chance(0.26)) lines.push({ id: `${name}-court`, kind: 'stoneWall', straight: true, loose: true, points: [at(-hand * wide / 2, end + 0.8), at(-hand * wide / 2 + own.range(-1, 1), end + reach * own.range(0.45, 0.9))], height: +own.range(1.2, 2.1).toFixed(1), trees: 0 });
          });
        }
        if (!heap && !town && way !== 'gable' && r.chance(0.34)) {
          // A lean-to against the back wall, at the end where no wing is.
          const [l, d] = [+r.range(2.8, 4.4).toFixed(1), +r.range(2.1, 2.8).toFixed(1)];
          const free = grown ? (wing.end === 'left' ? -1 : 1) : hand;
          // Placed from the house, which stands askew itself.
          const h = (house.front * Math.PI) / 180;
          const [u, v] = [free * (long / 2 - l / 2 - 0.4), -(deep / 2 + 0.22 + d / 2)];
          small('lean', { kind: 'shed', at: p(house.at[0] + u * Math.cos(h) + v * Math.sin(h), house.at[1] - u * Math.sin(h) + v * Math.cos(h)), size: [l, d], front: +(house.front + 180).toFixed(1), storeys: 1 });
        }
        if (way === 'farm' && !heap) {
          const [l, d] = [+r.range(8.5, 12).toFixed(1), +r.range(5.6, 6.6).toFixed(1)];
          small('barn', { kind: 'barn', at: at(hand * (wide / 2 - d / 2 - 0.2), end + 2.2 + l / 2), size: [l, d], front: +(facing(-hand * start.dir.x, -hand * start.dir.y) + askew).toFixed(1), storeys: 1 });
        } else if (room >= 17 && !heap && r.chance(0.5)) {
          // Wood, tools, a goat: the shed at the end of the garden.
          const [l, d] = [+r.range(2.8, 5).toFixed(1), +r.range(2.3, 3.1).toFixed(1)];
          small('shed', { kind: 'shed', at: at(-hand * (wide / 2 - l / 2 - 0.9), room * r.range(0.74, 0.86) - d / 2), size: [l, d], front: +(street + r.range(-6, 6)).toFixed(1), storeys: 1 });
        }
      }
      if (s.plot) {
        const out = (a: number, d: number): P => {
          const q = pointAt(line, a);
          return p(q.at.x - q.dir.y * side * d, q.at.y + q.dir.x * side * d);
        };
        const d0 = (way === 'yard' ? setback : 1) + deep + 1.2;
        const d1 = s.plot * r.range(0.8, 1.1);
        const a0 = along;
        const a1 = along + wide;
        if (built && !heap && way === 'yard' && setback > 3) {
          // A low wall along the street, with a gate, and behind it a yard with stones or a few beds.
          const gate = a0 + wide * r.range(0.3, 0.7);
          const half = r.range(0.7, 1.4);
          const height = +r.range(0.9, 1.5).toFixed(1);
          if (gate - half - a0 > 1.5) lines.push({ id: `${s.id}-front${lines.length}`, kind: 'stoneWall', straight: true, loose: true, points: [out(a0 + 0.3, 0.6), out(gate - half, 0.6)], height, trees: 0 });
          if (a1 - gate - half > 1.5) lines.push({ id: `${s.id}-front${lines.length}`, kind: 'stoneWall', straight: true, loose: true, points: [out(gate + half, 0.6), out(a1 - 0.3, 0.6)], height, trees: 0 });
          patches.push({ outline: [out(a0 + 0.6, 1), out(a1 - 0.6, 1), out(a1 - 0.6, setback - 0.3), out(a0 + 0.6, setback - 0.3)], surface: r.chance(0.6) ? 'courtyard' : 'garden', soft: 0.5 });
        }
        if (d1 - d0 > 7) {
          lawns.push({ outline: [out(a0 - 3, d0 - 2), out(a1 + 3, d0 - 2), out(a1 + 3, d1 + 1.5), out(a0 - 3, d1 + 1.5)], surface: 'grass', soft: 0.6, overCrops: true });
          // A yard behind the door, the garden after it. A farm has a yard as long as its barn.
          const cut = d0 + (way === 'farm' ? Math.min(13, (d1 - d0) * 0.72) : Math.min(r.range(4, 8), (d1 - d0) * 0.4));
          const near = way === 'gable' ? setback + 0.4 : d0;
          patches.push({ outline: [out(a0 + 0.8, near), out(a1 - 0.8, near), out(a1 - 0.8, cut), out(a0 + 0.8, cut)], surface: 'courtyard', soft: 0.6 });
          if (r.chance(0.75) && d1 - cut > 5) patches.push({ outline: [out(a0 + 1, cut + 1), out(a1 - 1, cut + 1), out(a1 - 1, d1 - 1), out(a0 + 1, d1 - 1)], surface: 'garden', soft: 0.4 });
          const wall = r.chance(0.65) ? 'stoneWall' : 'hedge';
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
            along += wide + r.range(...s.between);
            continue;
          }
          lines.push({ id: `${s.id}-side${lines.length}`, kind: wall, straight: true, loose: true, points: [out(a1 + 0.3, d0 + 0.6), out(a1 + 0.3, Math.min(end, d1))], height: +r.range(1.1, 1.9).toFixed(1), trees: 0 });
        }
      }
      along += wide + r.range(...s.between);
    }
    for (let i = before; i < buildings.length; i++) {
      const [b, own] = [buildings[i]!, rng.fork(`stuff ${s.id} ${i - before}`)];
      const small = b.kind === 'shed' || b.kind === 'barn';
      buildings[i] = {
        ...b, ...(s.walls && b.kind !== 'ruin' ? { walls: small && own.chance(0.6) ? 'timber' as const : own.pick(s.walls) } : {}), ...(s.roofs ? { roof: own.pick(s.roofs) } : {}),
        ...(s.single !== undefined ? { storeys: small || own.chance(s.single) ? 1 : 2 } : {}),
      };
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
  for (const work of behind) work();
  // A yard wall ends where a house stands, also at one that was built later.
  const drawn = lines.slice(plan.lines.length).flatMap((l) => (l.straight ? beforeHouses(l, taken) : [l]));
  return { ...plan, buildings, lines: [...plan.lines, ...drawn], patches: [...lawns, ...patches] };
}

/**
 * What a farm collects in two hundred years. The plan names house and barn, here come the cart shed that leans on the barn, the wing behind the house, the bakehouse and the
 * pigsty at the edge of the yard. Only where nothing else is: no road, hedge, way to attack or thing that somebody has placed. `alone: true` in a building plan keeps one as it is.
 */
export function growFarms(plan: MapPlan, rng: Rng, written: number): MapPlan {
  const buildings = [...plan.buildings];
  const taken = buildings.map((b) => boxesOf(b, 0.1));
  const added: BuildingPlan[] = [];
  const gardens: NonNullable<MapPlan['patches']> = [];
  const patches = (plan.patches ?? []).filter((o) => o.surface !== 'grass').map((o) => ({ shape: vecs(o.outline) }));
  const roads = plan.roads.map((r) => ({ line: vecs(r.points), room: r.width / 2 + 1 }));
  const lines = plan.lines.map((l) => ({ line: vecs(l.points), room: (l.width ?? (l.kind === 'bocage' || !l.kind ? 3 : 1)) / 2 + 0.7 }));
  const ways = plan.approaches.map((a) => vecs(a.path));
  const things = [...(plan.props ?? []).map(([kind, x, y]) => ({ x, y, room: (SOLID[kind]?.radius ?? 0.5) + 0.5 })), ...(plan.trees ?? []).map((t) => ({ x: t.at[0], y: t.at[1], room: 1.2 })), ...(plan.dugIn ?? []).map((d) => ({ x: d.at[0], y: d.at[1], room: d.long / 2 + 2 }))];
  const free = (boxes: Vec2[][], self: number): boolean =>
    boxes.every((o) => taken.every((t, i) => i === self || !t.some((k) => touch(o, k))) && added.every((b) => !boxesOf(b, 0.1).some((k) => touch(o, k)))) &&
    boxes.flatMap((o) => o.flatMap((q, i) => [q, { x: (q.x + o[(i + 1) % 4]!.x) / 2, y: (q.y + o[(i + 1) % 4]!.y) / 2 }])).every((q) =>
      q.x > 3 && q.y > 3 && q.x < plan.width - 3 && q.y < plan.height - 3 && [...roads, ...lines].every((k) => nearest(k.line, q).d > k.room) && ways.every((w) => nearest(w, q).d > 2.4) &&
      things.every((k) => Math.hypot(k.x - q.x, k.y - q.y) > k.room));
  const p = (x: number, y: number): P => [+x.toFixed(1), +y.toFixed(1)];
  for (let i = 0; i < written; i++) {
    const b = buildings[i]!;
    const farm = b.kind === 'farmhouse' || b.kind === 'manor';
    if (b.alone || b.wing || (b.damage ?? 0) > 0.85 || b.size[0] < 9 || !(farm || b.kind === 'barn' || (b.kind === 'house' && b.size[0] >= 11))) continue;
    const r = rng.fork(`farm ${b.id ?? i}`);
    const [long, deep] = b.size;
    const h = (b.front * Math.PI) / 180;
    /** From the middle of the house: u along it, v towards its front. */
    const at = (u: number, v: number): P => p(b.at[0] + u * Math.cos(h) + v * Math.sin(h), b.at[1] - u * Math.sin(h) + v * Math.cos(h));
    const add = (key: string, made: Omit<BuildingPlan, 'id' | 'damage'>): boolean => {
      const one: BuildingPlan = { id: `${b.id ?? `b${i + 1}`}${key}`, damage: +Math.min(0.95, (b.damage ?? 0) * r.range(0.4, 1.3)).toFixed(2), ...made };
      if (!free(boxesOf(one), -1)) return false;
      added.push(one);
      return true;
    };
    if (b.kind !== 'barn') {
      const winged: BuildingPlan = { ...b, wing: { end: r.chance(0.5) ? 'left' : 'right', long: +Math.min(long * 0.4, r.range(4.2, 5.8)).toFixed(1), deep: +r.range(3.2, 6).toFixed(1) } };
      if (r.chance(0.4) && free(boxesOf(winged).slice(1), i)) {
        buildings[i] = winged;
        taken[i] = boxesOf(winged, 0.1);
      }
    }
    // Wood, carts, a goat: a low shed against the end wall or the back.
    if (r.chance(b.kind === 'barn' ? 0.6 : 0.5)) {
      const d = +r.range(2.4, 3.4).toFixed(1);
      const hand = r.chance(0.5) ? 1 : -1;
      const end = (side: number): boolean => add('lean', { kind: 'shed', at: at(side * (long / 2 + 0.22 + d / 2), r.range(-0.6, 0.6)), size: [+(deep * r.range(0.6, 0.9)).toFixed(1), d], front: +(b.front - side * 90 + 180).toFixed(1), storeys: 1 });
      const l = +(long * r.range(0.32, 0.55)).toFixed(1);
      const behind = (): boolean => !buildings[i]!.wing && add('lean', { kind: 'shed', at: at(hand * (long / 2 - l / 2 - 0.5), -(deep / 2 + 0.22 + d / 2)), size: [l, d], front: +(b.front + 180).toFixed(1), storeys: 1 });
      if (r.chance(0.5)) void (behind() || end(hand) || end(-hand));
      else void (end(hand) || end(-hand) || behind());
    }
    if (farm) {
      // The farm is what stands around the yard. Without a barn it is only a house.
      const group = buildings.filter((o, k) => k < written && o !== buildings[i] && ['barn', 'shed', 'farmhouse', 'house'].includes(o.kind) && Math.hypot(o.at[0] - b.at[0], o.at[1] - b.at[1]) < 48);
      if (!group.some((o) => o.kind === 'barn')) continue;
      const yard = [b, ...group].reduce((c, o) => ({ x: c.x + o.at[0] / (group.length + 1), y: c.y + o.at[1] / (group.length + 1) }), { x: 0, y: 0 });
      for (const [key, chance] of [['bake', 0.8], ['sty', 0.45]] as const) {
        if (!r.chance(chance)) continue;
        // At the edge, close to a wall or behind another house, never in the middle of the yard where the carts turn.
        let best: { score: number; shed: Omit<BuildingPlan, 'id' | 'damage'> } | null = null;
        for (let k = 0; k < 30; k++) {
          const [a, far] = [r.range(0, Math.PI * 2), r.range(9, 25)];
          const spot = { x: yard.x + Math.sin(a) * far, y: yard.y + Math.cos(a) * far };
          const shed = { kind: 'shed' as const, at: p(spot.x, spot.y), size: [+r.range(3.6, 5.6).toFixed(1), +r.range(2.9, 3.8).toFixed(1)] as [number, number], front: +((a * 180) / Math.PI + 180 + r.range(-14, 14)).toFixed(1), storeys: 1, walls: 'stone' as const };
          if (!free(boxesOf(shed), -1)) continue;
          const score = Math.min(...lines.map((l) => nearest(l.line, spot).d), ...taken.flat().map((o) => nearest([...o, o[0]!], spot).d)) - far * 0.12;
          if (!best || score < best.score) best = { score, shed };
        }
        if (best) add(key, best.shed);
      }
      // Cabbage, leeks and beans, close to the kitchen door.
      for (let k = 0; k < 40; k++) {
        const [w, d] = [r.range(8, 14), r.range(6, 9.5)];
        const [u, v] = [r.range(-1, 1) * (long / 2 + 13), (r.chance(0.5) ? 1 : -1) * (deep / 2 + d / 2 + r.range(1.4, 9))];
        const bed = boxesOf({ at: at(u, v), size: [w, d], front: b.front + r.range(-4, 4) });
        const rim = bed[0]!.flatMap((q, i2) => [q, { x: (q.x + bed[0]![(i2 + 1) % 4]!.x) / 2, y: (q.y + bed[0]![(i2 + 1) % 4]!.y) / 2 }]);
        if (!free(bed, -1) || patches.some((o) => rim.some((q) => toEdge(o.shape, q) < 0.8) || toEdge(o.shape, vec(at(u, v))) < 0.8)) continue;
        gardens.push({ outline: bed[0]!.map((q) => p(q.x, q.y)), surface: 'garden', soft: 0.5 });
        break;
      }
    }
  }
  return { ...plan, buildings: [...buildings, ...added], patches: [...(plan.patches ?? []), ...gardens] };
}
