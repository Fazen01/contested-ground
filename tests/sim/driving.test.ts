import { describe, expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';
import { createRng } from '../../src/shared/index.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { runVehicles } from '../../src/sim/vehicles.ts';
import { duel } from './duel.ts';

/** Four kinds of vehicle together on every map, each to three places drawn by lot. Only the driving is run, so it stays quick. */
describe('driving', () => {
  it.each(mapgen.mapIds())('no vehicle gets stuck on %s', async (id) => {
    const map = await mapgen.loadMap(id);
    const rng = createRng(11);
    const spot = (): Vec2 => ({ x: rng.range(10, map.width - 10), y: rng.range(10, map.height - 10) });
    const { battle, b } = duel({ ...map, places: [], zones: [] }, 1, ['usSherman', 'usStuart', 'dePanther', 'deStug3'].map((t) => [t, spot()]), []);
    for (let round = 0; round < 2; round++) {
      for (const v of b.vehicles) {
        let ok = false;
        // A corner of the map may be closed off. That is a matter for the map, so another goal is tried.
        for (let k = 0; k < 6 && !ok; k++) ok = battle.order('allied', { type: 'team', teams: [v.team.id], order: 'fast', path: [spot()] }).ok;
        expect(ok, `${v.def.id} finds no way anywhere on ${id}`).toBe(true);
      }
      const goals = b.vehicles.map((v) => v.way[v.way.length - 1]!);
      for (let n = 0; n < 9000 && b.vehicles.some((v) => v.way.length); n++) {
        b.tick++;
        runVehicles(b);
      }
      b.vehicles.forEach((v, i) => {
        const left = Math.hypot(v.x - goals[i]!.x, v.y - goals[i]!.y);
        expect(left, `${v.def.id} on ${id}, round ${round}, stopped at ${v.x.toFixed(0)},${v.y.toFixed(0)}`).toBeLessThan(12);
      });
    }
  });
});
