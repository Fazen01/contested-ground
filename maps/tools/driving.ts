import { mapgen } from '../../src/mapgen/index.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import type { VehicleDef } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';

interface Spot { x: number; y: number }
/** The part of the battle rules that finds ways for vehicles. */
interface Nav {
  fits(d: VehicleDef, x: number, y: number): boolean;
  free(d: VehicleDef, p: Spot, reach: number): Spot | null;
  find(d: VehicleDef, a: Spot, b: Spot): Spot[] | null;
}

/** Drives along every road that is meant for vehicles, by the real battle rules. Says where one does not fit and which roads are cut off. */
export async function driveAll(id: string, kinds: string[]): Promise<string[]> {
  const map = await mapgen.loadMap(id);
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  const nav = (sim.createBattle(quickSetup(map, 1, 1)) as unknown as { state: { roads: Nav } }).state.roads;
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
export async function reaches(id: string, kind: string, from: Spot, points: Spot[]): Promise<Spot[]> {
  const map = await mapgen.loadMap(id);
  const nav = (sim.createBattle(quickSetup(map, 1, 1)) as unknown as { state: { roads: Nav } }).state.roads;
  const def = sim.vehicles[kind]!;
  const start = nav.free(def, from, 3);
  if (!start) throw new Error(`${kind} does not fit at the start`);
  return points.filter((p) => {
    if (!nav.fits(def, p.x, p.y)) return false;
    const end = nav.find(def, start, p)?.at(-1);
    return end !== undefined && Math.hypot(end.x - p.x, end.y - p.y) < 3;
  });
}
