import { describe, expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';
import { createRng } from '../../src/shared/index.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { runVehicles } from '../../src/sim/vehicles.ts';
import { duel } from './duel.ts';
import { loadMap } from './maps.ts';

/**
 * Vehicles on every map, each to a place drawn by lot. Split over several files, because Vitest runs files side by side.
 * Only the driving is run. The widest tank and one that cannot turn on the spot drive in the normal check. All kinds, three times each: DRIVE_ALL=1.
 */
export function drive(part: number, of: number): void {
  const all = !!process.env['DRIVE_ALL'];
  const kinds = all ? ['usSherman', 'usStuart', 'dePanther', 'deStug3'] : ['usSherman', 'dePanther'];
  describe('driving', () => {
    it.each(mapgen.mapIds().filter((_, i) => i % of === part))('no vehicle gets stuck on %s', async (id) => {
      const map = await loadMap(id);
      const rng = createRng(11);
      const spot = (): Vec2 => ({ x: rng.range(10, map.width - 10), y: rng.range(10, map.height - 10) });
      const { battle, b } = duel({ ...map, places: [], zones: [] }, 1, kinds.map((t) => [t, spot()]), []);
      for (let round = 0; round < (all ? 3 : 1); round++) {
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
}
