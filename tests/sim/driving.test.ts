import { describe, expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';
import { createRng } from '../../src/shared/index.ts';
import type { Vec2 } from '../../src/shared/index.ts';
import { duel } from './duel.ts';

describe('driving', () => {
  it.each(mapgen.mapIds())('no vehicle gets stuck on %s', async (id) => {
    const map = await mapgen.loadMap(id);
    const rng = createRng(11);
    const tanks = { us: ['usSherman', 'usStuart'], de: ['dePanther', 'deStug3'] };
    for (let round = 0; round < 2; round++) {
      const spot = (): Vec2 => ({ x: rng.range(10, map.width - 10), y: rng.range(10, map.height - 10) });
      const { battle, b } = duel({ ...map, places: [], zones: [] }, round + 1, tanks.us.map((t) => [t, spot()]), []);
      const { battle: other, b: c } = duel({ ...map, places: [], zones: [] }, round + 1, [], tanks.de.map((t) => [t, spot()]));
      for (const [game, s, side] of [[battle, b, 'allied'], [other, c, 'axis']] as const) {
        s.setup.minutes = 999;
        for (const v of s.vehicles) {
          let ok = false;
          // A corner of the map may be closed off. That is a matter for the map, so another goal is tried.
          for (let k = 0; k < 6 && !ok; k++) ok = game.order(side, { type: 'team', teams: [v.team.id], order: 'fast', path: [spot()] }).ok;
          expect(ok, `${v.def.id} finds no way anywhere on ${id}`).toBe(true);
        }
        const goals = s.vehicles.map((v) => v.way[v.way.length - 1]!);
        let ticks = 0;
        while (s.vehicles.some((v) => v.way.length) && ticks++ < 9000) {
          s.result = null;
          game.step();
        }
        s.vehicles.forEach((v, i) => expect(Math.hypot(v.x - goals[i]!.x, v.y - goals[i]!.y), `${v.def.id} on ${id}, round ${round}, stopped at ${v.x.toFixed(0)},${v.y.toFixed(0)}`).toBeLessThan(6));
      }
    }
  }, 60000);

});
