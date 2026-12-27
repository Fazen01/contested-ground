import { beforeAll, describe, expect, it } from 'vitest';
import { driveAll, follow, openGround } from '../../maps/tools/driving.ts';
import type { Ground } from '../../maps/tools/driving.ts';
import { check } from '../../src/mapgen/check.ts';
import { composeAll } from '../../src/mapgen/compose.ts';
import type { MapPlan } from '../../src/mapgen/plan.ts';
import { SURFACES } from '../../src/shared/index.ts';

/**
 * The list in docs/PLAN.md section 6, as far as a machine can judge it. One test file per map, so that they run side by side. Building a map takes seconds, so each is built once and
 * everything is asked of that one. That maps are the same every time is tested in all.test.ts.
 */
export function meetsTheStandard(plan: MapPlan): void {
  describe(plan.name, () => {
    const made = composeAll(plan);
    let ground: Ground;
    beforeAll(async () => {
      ground = await openGround(plan.id, made.map);
    }, 30_000);
    it('is complete', () => {
      const m = made.map;
      expect(m.id).toBe(plan.id);
      expect(m.surface.length).toBe(m.width * m.height);
      expect(m.ground.h.length).toBe(m.ground.cols * m.ground.rows);
      expect(Math.max(...new Set(m.surface))).toBeLessThan(SURFACES.length);
      expect(new Set(m.zones.map((z) => z.role))).toEqual(new Set(['attacker', 'defender']));
      expect(m.places.length).toBeGreaterThan(0);
      expect(m.views.map((v) => v.name)).toEqual(expect.arrayContaining(['far', 'normal', 'close']));
    });
    it('passes the checker', { timeout: 30_000 }, () => {
      const report = check(plan, made);
      expect(report.faults).toEqual([]);
      expect(report.numbers['long views nobody planned']).toBeLessThan(6);
    });
    it('lets a Panther drive every road, by the real battle rules', { timeout: 30_000 }, () => {
      expect(driveAll(ground, ['panther'])).toEqual([]);
    });
    // `vehicles: true` promises that a tank gets through, `false` that none does (it may still go around, further than 5 m aside).
    it('keeps its word about tanks', { timeout: 30_000 }, () => {
      const open = follow(ground, 'sherman', 20, (says) => says === true).filter((w) => !w.all);
      const closed = follow(ground, 'sherman', 5, (says) => says === false).filter((w) => w.all);
      expect([...open, ...closed]).toEqual([]);
    });
  });
}
