import { describe, expect, it } from 'vitest';
import { driveAll, follow } from '../../maps/tools/driving.ts';
import { check } from '../../src/mapgen/check.ts';
import { compose, composeAll } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';

/** The list in docs/PLAN.md section 6, as far as a machine can judge it. One test file per map, so that they run side by side. */
export function meetsTheStandard(plan: MapPlan): void {
  describe(plan.name, () => {
    const made = composeAll(plan);
    it('passes the checker', { timeout: 30_000 }, () => {
      const report = check(plan, made);
      expect(report.faults).toEqual([]);
      expect(report.numbers['long views nobody planned']).toBeLessThan(6);
    });
    it('lets a Panther drive every road, by the real battle rules', { timeout: 30_000 }, async () => {
      expect(await driveAll(plan.id, ['panther'])).toEqual([]);
    });
    // `vehicles: true` promises that a tank gets through, `false` that none does (it may still go around, further than 5 m aside).
    it('keeps its word about tanks', { timeout: 30_000 }, async () => {
      const open = (await follow(plan.id, 'sherman', 20)).filter((w) => w.plan === true && !w.all);
      const closed = (await follow(plan.id, 'sherman', 5)).filter((w) => w.plan === false && w.all);
      expect([...open, ...closed]).toEqual([]);
    });
    it('is the same every time', { timeout: 30_000 }, () => {
      const again = compose(plan);
      expect(again.trees).toEqual(made.map.trees);
      expect(again.lines).toEqual(made.map.lines);
      expect(again.before).toEqual(made.map.before);
      expect(Buffer.compare(again.surface, made.map.surface)).toBe(0);
    });
  });
}
