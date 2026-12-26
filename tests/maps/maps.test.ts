import { describe, expect, it } from 'vitest';
import { check } from '../../src/mapgen/check.ts';
import { composeAll } from '../../src/mapgen/compose.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';

/** The list in docs/PLAN.md section 6, as far as a machine can judge it. */
describe('real maps', () => {
  const ids = mapgen.mapIds().filter((id) => id !== 'testfield');
  it.each(ids)('%s passes the checker', { timeout: 30_000 }, async (id) => {
    const { plan } = (await import(`../../maps/${id}/map.ts`)) as { plan: MapPlan };
    const report = check(plan, composeAll(plan));
    expect(report.faults).toEqual([]);
    expect(report.numbers['long views nobody planned']).toBeLessThan(6);
  });
  it.each(ids)('%s is the same every time', async (id) => {
    const [a, b] = [await mapgen.loadMap(id), await mapgen.loadMap(id)];
    expect(a.trees).toEqual(b.trees);
    expect(a.lines).toEqual(b.lines);
    expect(Buffer.compare(a.surface, b.surface)).toBe(0);
  });
});
