import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { mapgen } from '../../src/mapgen/index.ts';

it('every real map has its notes and its test', () => {
  for (const id of mapgen.mapIds().filter((m) => m !== 'testfield')) {
    expect(existsSync(`maps/${id}/NOTES.md`), `maps/${id}/NOTES.md`).toBe(true);
    expect(existsSync(`tests/maps/${id}.test.ts`), `tests/maps/${id}.test.ts`).toBe(true);
  }
});

// Hedges and farms, a town with a river, Ukrainian homesteads in the snow: all map tools together.
it.each(['cavigny', 'ponthebert', 'novobuda'])('%s is the same every time', { timeout: 30_000 }, async (id) => {
  const [one, two] = [await mapgen.loadMap(id), await mapgen.loadMap(id)];
  expect(two.trees).toEqual(one.trees);
  expect(two.lines).toEqual(one.lines);
  expect(two.buildings).toEqual(one.buildings);
  expect(two.props).toEqual(one.props);
  expect(two.before).toEqual(one.before);
  expect(Buffer.compare(Buffer.from(two.surface), Buffer.from(one.surface))).toBe(0);
});
