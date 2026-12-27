/**
 * Can every tank really drive every road, by the real battle rules? Usage:
 *   node maps/tools/drive.ts <map>... [--vehicle stug3]
 * Walks along each road that is meant for vehicles and says where one does not fit, and where a road is cut off from the rest.
 */
import type { MapPlan } from '../../src/mapgen/plan.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import type { VehicleDef } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';

interface Nav {
  fits(d: VehicleDef, x: number, y: number): boolean;
  free(d: VehicleDef, p: { x: number; y: number }, reach: number): { x: number; y: number } | null;
  find(d: VehicleDef, a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number }[] | null;
}
const args = process.argv.slice(2);
const at = args.indexOf('--vehicle');
const kinds = at >= 0 ? [args[at + 1]!] : ['panther', 'sherman'];
const maps = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1));
for (const id of maps) {
  const map = await mapgen.loadMap(id);
  const { plan } = (await import(`../${id}/map.ts`)) as { plan: MapPlan };
  const nav = (sim.createBattle(quickSetup(map, 1, 1)) as unknown as { state: { roads: Nav } }).state.roads;
  let bad = 0;
  for (const kind of kinds) {
    const def = sim.vehicles[kind]!;
    plan.roads.forEach((road, n) => {
      if (road.vehicles === false) return;
      const line = map.roads![n]!.points;
      const stops: string[] = [];
      let open: { x: number; y: number } | null = null;
      let last: { x: number; y: number } | null = null;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        for (let s = 0; s < len; s++) {
          const p = { x: a.x + ((b.x - a.x) * s) / len, y: a.y + ((b.y - a.y) * s) / len };
          if (p.x < 5 || p.y < 5 || p.x > map.width - 5 || p.y > map.height - 5) continue;
          const spot = nav.fits(def, p.x, p.y) ? p : nav.free(def, p, 2);
          if (spot) {
            open ??= spot;
            last = spot;
          } else if (!stops.length || Math.hypot(p.x - Number(stops.at(-1)!.split(',')[0]), p.y - Number(stops.at(-1)!.split(',')[1])) > 8) stops.push(`${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        }
      }
      if (stops.length) console.log(`${id}: ${kind} does not fit on ${road.id} at ${stops.slice(0, 6).join('  ')}`);
      if (open && last) {
        const way = nav.find(def, open, last);
        const end = way?.at(-1);
        if (!end || Math.hypot(end.x - last.x, end.y - last.y) > 6) {
          console.log(`${id}: ${kind} finds no way along ${road.id} from ${open.x.toFixed(0)},${open.y.toFixed(0)} to ${last.x.toFixed(0)},${last.y.toFixed(0)}${end ? `, stops at ${end.x.toFixed(0)},${end.y.toFixed(0)}` : ''}`);
          bad++;
        }
      }
      bad += stops.length;
    });
  }
  if (!bad) console.log(`${id}: every road can be driven`);
}
