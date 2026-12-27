import type { BattleMap, MapModule } from '../shared/index.ts';

/** Every folder in maps/ with a map.ts that exports build(). Listed by hand so that Node can load it too. */
const MAPS: Record<string, () => Promise<{ build(): BattleMap | Promise<BattleMap> }>> = {
  hill192: () => import('../../maps/hill192/map.ts'),
  fromond: () => import('../../maps/fromond/map.ts'),
  georges: () => import('../../maps/georges/map.ts'),
  ponthebert: () => import('../../maps/ponthebert/map.ts'),
  dezert: () => import('../../maps/dezert/map.ts'),
  madeleine: () => import('../../maps/madeleine/map.ts'),
  hautsvents: () => import('../../maps/hautsvents/map.ts'),
  martinville: () => import('../../maps/martinville/map.ts'),
  villiers: () => import('../../maps/villiers/map.ts'),
  cavigny: () => import('../../maps/cavigny/map.ts'),
  daye: () => import('../../maps/daye/map.ts'),
  hill122: () => import('../../maps/hill122/map.ts'),
  dollee: () => import('../../maps/dollee/map.ts'),
  stlo: () => import('../../maps/stlo/map.ts'),
  novobuda: () => import('../../maps/novobuda/map.ts'),
  hill239: () => import('../../maps/hill239/map.ts'),
  tikich: () => import('../../maps/tikich/map.ts'),
  shanderovka: () => import('../../maps/shanderovka/map.ts'),
  pochapintsy: () => import('../../maps/pochapintsy/map.ts'),
  khilki: () => import('../../maps/khilki/map.ts'),
  komarovka: () => import('../../maps/komarovka/map.ts'),
  zhurzhintsy: () => import('../../maps/zhurzhintsy/map.ts'),
  airfield: () => import('../../maps/airfield/map.ts'),
  lysyanka: () => import('../../maps/lysyanka/map.ts'),
  testfield: () => import('../../maps/testfield/map.ts'),
};

/** Maps that are not ready for the lists yet. They can still be loaded by name (`map=<id>` in the address). */
const WAITING = new Set<string>(['airfield', 'lysyanka']);

export const mapgen: MapModule = {
  mapIds: () => Object.keys(MAPS).filter((id) => !WAITING.has(id)),
  async loadMap(id) {
    const load = MAPS[id];
    if (!load) throw new Error(`Unknown map: ${id}`);
    return (await load()).build();
  },
};
