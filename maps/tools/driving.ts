import { mapgen } from '../../src/mapgen/index.ts';
import { length, nearest, pointAt, vecs } from '../../src/mapgen/geometry.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { BattleMap, VehicleDef } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';

interface Spot { x: number; y: number }
/** The part of the battle rules that finds ways for vehicles. */
interface Nav {
  fits(d: VehicleDef, x: number, y: number): boolean;
  free(d: VehicleDef, p: Spot, reach: number): Spot | null;
  find(d: VehicleDef, a: Spot, b: Spot): Spot[] | null;
}

/** A map with the drivers' view of it. Making both takes seconds, so open it once and ask everything. */
export interface Ground { map: BattleMap; plan: MapPlan; nav: Nav }

export async function openGround(id: string, made?: BattleMap): Promise<Ground> {
  const map = made ?? (await mapgen.loadMap(id));
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  return { map, plan, nav: (sim.createBattle(quickSetup(map, 1, 1)) as unknown as { state: { roads: Nav } }).state.roads };
}

/** Drives along every road that is meant for vehicles, by the real battle rules. Says where one does not fit and which roads are cut off. */
export function driveAll({ map, plan, nav }: Ground, kinds: string[]): string[] {
  const out: string[] = [];
  const say = (p: Spot): string => `${p.x.toFixed(0)},${p.y.toFixed(0)}`;
  for (const kind of kinds) {
    const def = sim.vehicles[kind]!;
    plan.roads.forEach((road, n) => {
      if (road.vehicles === false) return;
      const line = map.roads![n]!.points;
      const stops: Spot[] = [];
      let first: Spot | null = null;
      let last: Spot | null = null;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let s = 0; s < len; s++) {
          const p = { x: a.x + ((b.x - a.x) * s) / len, y: a.y + ((b.y - a.y) * s) / len };
          if (p.x < 5 || p.y < 5 || p.x > map.width - 5 || p.y > map.height - 5) continue;
          const spot = nav.fits(def, p.x, p.y) ? p : nav.free(def, p, 2);
          if (spot) {
            first ??= spot;
            last = spot;
          } else if (!stops.length || Math.hypot(p.x - stops.at(-1)!.x, p.y - stops.at(-1)!.y) > 8) stops.push(p);
        }
      }
      if (stops.length) out.push(`${kind} does not fit on ${road.id} at ${stops.slice(0, 6).map(say).join('  ')}`);
      if (!first || !last) return;
      const end = nav.find(def, first, last)?.at(-1);
      if (!end || Math.hypot(end.x - last.x, end.y - last.y) > 6) out.push(`${kind} finds no way along ${road.id} from ${say(first)} to ${say(last)}${end ? `, stops at ${say(end)}` : ''}`);
    });
  }
  return out;
}

/** Which of these points a vehicle can reach from a start, by the real battle rules. For streets that are meant to be closed. */
export function reaches({ nav }: Ground, kind: string, from: Spot, points: Spot[]): Spot[] {
  const def = sim.vehicles[kind]!;
  const start = nav.free(def, from, 3);
  if (!start) throw new Error(`${kind} does not fit at the start`);
  return points.filter((p) => {
    if (!nav.fits(def, p.x, p.y)) return false;
    const end = nav.find(def, start, p)?.at(-1);
    return end !== undefined && Math.hypot(end.x - p.x, end.y - p.y) < 3;
  });
}

export interface Followed { name: string; plan?: boolean; total: number; far: number; stops: Spot; all: boolean }

/** How far a vehicle can follow each way to attack that the plan describes, by the real battle rules, without going further aside than `reach` metres. */
export function follow({ map, plan, nav }: Ground, kind: string, reach: number, which: (vehicles: boolean | undefined) => boolean = () => true): Followed[] {
  const def = sim.vehicles[kind]!;
  const W = map.width;
  return plan.approaches.filter((way) => which(way.vehicles)).map((way) => {
    const line = vecs(way.path);
    const total = length(line);
    // Everything near the way that the vehicle can stand on, filled from its beginning.
    const seen = new Uint8Array(W * map.height);
    const queue: number[] = [];
    const visit = (x: number, y: number, room: number): void => {
      if (x < 2 || y < 2 || x >= W - 2 || y >= map.height - 2 || seen[y * W + x]) return;
      seen[y * W + x] = 1;
      if (nearest(line, { x: x + 0.5, y: y + 0.5 }).d < room && nav.fits(def, x + 0.5, y + 0.5)) queue.push(y * W + x);
    };
    const start = pointAt(line, 0).at;
    for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) visit(Math.floor(start.x) + dx, Math.floor(start.y) + dy, 20);
    let far = 0;
    let stops: Spot = start;
    for (let k = 0; k < queue.length; k++) {
      const x = queue[k]! % W;
      const y = Math.floor(queue[k]! / W);
      const n = nearest(line, { x: x + 0.5, y: y + 0.5 });
      if (n.along > far) [far, stops] = [n.along, { x, y }];
      visit(x - 1, y, reach);
      visit(x + 1, y, reach);
      visit(x, y - 1, reach);
      visit(x, y + 1, reach);
    }
    return { name: way.name, total: Math.round(total), far: Math.round(far), stops, all: far > total - 12, ...(way.vehicles === undefined ? {} : { plan: way.vehicles }) };
  });
}
