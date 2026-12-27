import type { BattleMap, Vec2 } from '../../src/shared/index.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';

/** What the map tools need of the real battle rules. The simpler sight in src/mapgen/sight.ts ignores leaves and says "seen" far too often. */
interface World {
  ground(x: number, y: number): number;
  houseAt(x: number, y: number): number;
  clear(x: number, y: number, z: number, tx: number, ty: number, tz: number, from: number, to: number): number;
}
/** One pair of eyes: z is the height above the sea, house the number of the building it looks out of, or -1. */
export interface Eye { x: number; y: number; z: number; house: number }
export interface Eyes {
  map: BattleMap;
  world: World;
  /**
   * A point with the height of the eyes ("330,62,1.5"), a house by its id, or all houses around a point ("houses:300,330,50"). From a house everybody looks who can stand at one of
   * its windows and doors, as in src/sim/slots.ts. No upper floor is used in a house that is badly hit.
   */
  from(post: string): Eye[];
  /** Does he see the head of somebody `man` metres tall? 1.6 standing, 1 on his knees, 0.3 lying. */
  sees(eye: Eye, at: Vec2, man: number): boolean;
}

export async function openEyes(id: string): Promise<Eyes> {
  const map = await mapgen.loadMap(id);
  const world = (sim.createBattle(quickSetup(map, 1, 1)) as unknown as { state: { world: World } }).state.world;
  const windows = (k: number): Eye[] => {
    const b = map.buildings[k]!;
    return b.openings.filter((o) => o.storey === 0 || b.damage <= 0.45).map((o) => {
      const p = b.outline[o.edge]!;
      const q = b.outline[(o.edge + 1) % b.outline.length]!;
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const [dx, dy] = [(q.x - p.x) / len, (q.y - p.y) / len];
      const at = { x: p.x + dx * o.at - dy * 0.55, y: p.y + dy * o.at + dx * 0.55 };
      return { ...at, z: world.ground(at.x, at.y) + o.storey * b.storeyHeight + 1.5, house: k };
    });
  };
  return {
    map,
    world,
    from(post) {
      if (/^[\d.]/.test(post)) {
        const [x = 0, y = 0, up = 1.5] = post.split(',').map(Number);
        return [{ x, y, z: world.ground(x, y) + up, house: world.houseAt(x, y) }];
      }
      const [x = 0, y = 0, r = 0] = post.startsWith('houses:') ? post.slice(7).split(',').map(Number) : [];
      const chosen = map.buildings.flatMap((b, k) => ((post.startsWith('houses:') ? b.outline.some((p) => Math.hypot(p.x - x, p.y - y) < r) : b.id === post) ? [k] : []));
      if (!chosen.length) throw new Error(`${id}: no house ${post}`);
      return chosen.flatMap(windows);
    },
    sees: (e, at, man) => world.clear(e.x, e.y, e.z, at.x, at.y, world.ground(at.x, at.y) + man, e.house, world.houseAt(at.x, at.y)) > 0.3,
  };
}
