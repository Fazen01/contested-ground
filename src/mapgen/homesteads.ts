import type { Rng, Vec2 } from '../shared/index.ts';
import { length, nearest, pointAt, rectangle, toEdge, vec, vecs } from './geometry.ts';
import type { P } from './geometry.ts';
import type { BuildingPlan, LinePlan, MapPlan } from './plan.ts';
import { beforeHouses, touch } from './village.ts';

/**
 * Homesteads as they stood along village streets in Ukraine: a low clay house under thatch, set back from the street or with its gable to it,
 * a yard with a barn and a shed of its own, a wattle fence with one gate, a few fruit trees and a long garden behind. The result is a plan like
 * one written by hand. A homestead that would stand on a road, in water or in another house is left out.
 */
export function buildHomesteads(plan: MapPlan, rng: Rng): MapPlan {
  if (!plan.homesteads?.length) return plan;
  const buildings: BuildingPlan[] = [...plan.buildings];
  const lines: LinePlan[] = [...plan.lines];
  const patches = [...(plan.patches ?? [])];
  const trees = [...(plan.trees ?? [])];
  const props = [...(plan.props ?? [])];
  const roads = plan.roads.map((r) => ({ line: vecs(r.points), room: r.width / 2 + 1.9 }));
  const waters = plan.lines.filter((l) => l.kind === 'stream').map((l) => ({ line: vecs(l.points), room: (l.width ?? 1.6) / 2 + 2 }));
  const ponds = patches.filter((k) => k.surface === 'shallowWater' || k.surface === 'deepWater' || k.surface === 'ice' || k.surface === 'marsh' || k.surface === 'reeds').map((k) => vecs(k.outline));
  const boxes = (b: BuildingPlan): Vec2[] => rectangle(vec(b.at), b.size[0], b.size[1], (b.front * Math.PI) / 180);
  const free = (shape: Vec2[]): boolean =>
    shape.flatMap((c, i) => [c, { x: (c.x + shape[(i + 1) % 4]!.x) / 2, y: (c.y + shape[(i + 1) % 4]!.y) / 2 }]).every((c) => c.x > 2 && c.y > 2 && c.x < plan.width - 2 && c.y < plan.height - 2 && [...roads, ...waters].every((r) => nearest(r.line, c).d > r.room) && ponds.every((o) => toEdge(o, c) > 3)) &&
    !buildings.some((b) => touch(shape, boxes(b)));
  const p = (v: Vec2): P => [+v.x.toFixed(1), +v.y.toFixed(1)];

  for (const h of plan.homesteads) {
    const line = vecs(h.line);
    const total = length(line);
    const r = rng.fork(h.id);
    const side = h.side === 'left' ? 1 : -1;
    let along = r.range(0, 6);
    let n = 0;
    while (along < total - h.plot[0] * 0.7) {
      // Large and small, as they were divided among brothers.
      const wide = Math.min(r.range(...h.plot) * r.range(0.84, 1.2), total - along);
      const start = along;
      along += wide + r.range(0, 3);
      if (r.chance(h.empty ?? 0)) continue;
      n++;
      const id = `${h.id}${n}`;
      const mid = pointAt(line, start + wide / 2);
      const back = { x: -mid.dir.y * side, y: mid.dir.x * side };
      /** u along the street from the middle of the plot, v away from it. */
      const at = (u: number, v: number): Vec2 => ({ x: mid.at.x + mid.dir.x * u + back.x * v, y: mid.at.y + mid.dir.y * u + back.y * v });
      const street = (Math.atan2(-back.x, -back.y) * 180) / Math.PI;
      const hand = r.chance(0.5) ? 1 : -1;
      const build = (key: string, b: Omit<BuildingPlan, 'id' | 'damage'>): boolean => {
        const made: BuildingPlan = { id: `${id}${key}`, damage: +Math.min(0.97, r.range(...h.damage)).toFixed(2), ...b };
        if (!free(boxes(made))) return false;
        buildings.push(made);
        return true;
      };
      // The house. Its long side looks at the street, or its gable does and the door opens into the yard.
      const gable = r.chance(0.45);
      const [long, deep] = [+Math.min(wide - 9, r.range(8.6, 14.4)).toFixed(1), +r.range(5.3, 6.5).toFixed(1)];
      const setback = r.range(4.8, 10);
      // Nobody measured when it was built.
      const askew = r.range(-7, 7);
      const u0 = hand * (wide / 2 - (gable ? deep / 2 : long / 2) - r.range(2.5, 4.5));
      const house = build('', { kind: 'house', at: p(at(u0, setback + (gable ? long : deep) / 2)), size: [long, deep], front: +((gable ? street + (hand * side > 0 ? 90 : -90) : street) + askew).toFixed(1), storeys: 1, walls: 'clay', roof: r.chance(0.88) ? 'thatch' : 'tin' });
      if (!house) continue;
      if (r.chance(0.36)) {
        // A lean-to for the cow or the firewood, against one end of the house.
        const own = buildings.at(-1)!;
        const a = (own.front * Math.PI) / 180;
        const d = +r.range(2.2, 3.4).toFixed(1);
        const u = (r.chance(0.5) ? 1 : -1) * (long / 2 + 0.22 + d / 2);
        build('lean', { kind: 'shed', at: p({ x: own.at[0] + u * Math.cos(a), y: own.at[1] - u * Math.sin(a) }), size: [+(deep * r.range(0.62, 0.92)).toFixed(1), d], front: +(own.front - Math.sign(u) * 90 + 180).toFixed(1), walls: r.chance(0.5) ? 'clay' : 'timber', roof: 'thatch' });
      }
      // The barn closes the yard at the back, the shed stands beside it.
      const barnV = setback + r.range(17, 23);
      const across = { kind: 'barn' as const, size: [+r.range(7.5, 13).toFixed(1), +r.range(4.8, 6.2).toFixed(1)] as [number, number], walls: r.chance(0.5) ? 'clay' as const : 'timber' as const, roof: 'thatch' as const };
      // Or it stands along the side of the yard and looks across it.
      const along2 = r.chance(0.32) && build('barn', { ...across, at: p(at(-hand * (wide / 2 - across.size[1] / 2 - 1.4), setback + r.range(9, 14))), front: +(street + (hand * side > 0 ? -90 : 90) + r.range(-6, 6)).toFixed(1) });
      if (!along2) build('barn', { ...across, at: p(at(-u0 * r.range(0.2, 0.7), barnV)), front: +(street + r.range(-8, 8)).toFixed(1) });
      if (r.chance(0.65)) build('shed', { kind: 'shed', at: p(at(-hand * (wide / 2 - 4), setback + r.range(4, 10))), size: [3.6, 3], front: +(street + (r.chance(0.5) ? 90 : 0)).toFixed(1), walls: 'timber', roof: 'thatch' });
      patches.push({ outline: [p(at(-wide * 0.36, setback + 1)), p(at(wide * 0.36, setback + 1)), p(at(wide * 0.34, barnV - 1)), p(at(-wide * 0.34, barnV - 1))], surface: 'courtyard', soft: 3.5 });
      patches.push({ outline: [p(at(-wide * 0.42, barnV + 5)), p(at(wide * 0.42, barnV + 5)), p(at(wide * 0.42, h.deep - 2)), p(at(-wide * 0.42, h.deep - 2))], surface: r.chance(0.6) ? 'garden' : 'ploughed', soft: 1.5 });
      // Wattle along the street with one gate, and on one side as far as the barn.
      const gate = -hand * r.range(0.05, 0.25) * wide;
      const fence = (key: string, a: [number, number], b: [number, number]): void => {
        lines.push({ id: `${id}${key}`, kind: 'fence', loose: true, points: [p(at(...a)), p(at((a[0] + b[0]) / 2 + r.range(-0.3, 0.3), (a[1] + b[1]) / 2 + r.range(-0.3, 0.3))), p(at(...b))], height: 1.2, trees: 0 });
      };
      if (r.chance(0.85)) {
        fence('front1', [-wide / 2 + 0.4, 2.2], [gate - 1.8, 2.2]);
        fence('front2', [gate + 1.8, 2.2], [wide / 2 - 0.4, 2.2]);
      }
      if (r.chance(0.75)) fence('side', [wide / 2 - 0.2, 3], [wide / 2 - 0.2, r.chance(0.5) ? barnV : h.deep * 0.8]);
      // Cherry, plum and apple, in no particular order.
      for (let k = 0; k < r.int(3, 9); k++) {
        const t = at(r.range(-0.44, 0.44) * wide, r.range(barnV + 5, Math.max(barnV + 8, h.deep - 2)));
        const size = r.next();
        trees.push({ at: p(t), kind: 'apple', crown: +(1.3 + size * 1.3).toFixed(1), height: +(2.8 + size * 2).toFixed(1) });
      }
      if (r.chance(0.3)) trees.push({ at: p(at(-hand * r.range(0.2, 0.4) * wide, 3.4)), kind: r.pick(['poplar', 'willow', 'elm'] as const), crown: +r.range(1.4, 2.6).toFixed(1), height: +r.range(8, 14).toFixed(1) });
      const put = (kind: string, u: number, v: number, chance: number): void => {
        const q = at(u, v);
        if (r.chance(chance) && buildings.every((b) => toEdge(boxes(b), q) > 2.4)) props.push([kind, ...p(q), Math.round(r.range(0, 360))]);
      };
      put('haystack', hand * wide * r.range(0.1, 0.35), barnV + r.range(6, 9), 0.6);
      put('well', -hand * wide * 0.12, setback + r.range(5, 9), 0.3);
      put('woodpile', u0 - hand * 7, setback + r.range(8, 13), 0.4);
      put('dungHeap', -hand * wide * 0.3, barnV - r.range(5, 8), 0.4);
      put('cart', -hand * wide * 0.2, setback + r.range(9, 13), 0.18);
    }
  }
  // A barn of the next homestead may have come to stand where the straw of this one was.
  const written = plan.props?.length ?? 0;
  const clear = props.filter(([, x, y], i) => i < written || buildings.every((b) => toEdge(boxes(b), { x, y }) > 1.6));
  // The same for its fences.
  const houses = buildings.map((b) => boxes(b));
  const fences = lines.flatMap((l, i) => (i < plan.lines.length ? [l] : beforeHouses(l, houses)));
  return { ...plan, buildings, lines: fences, patches, trees, props: clear };
}
