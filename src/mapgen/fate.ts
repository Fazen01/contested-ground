import type { Rng } from '../shared/index.ts';
import { clamp } from '../shared/index.ts';
import { noise2 } from './geometry.ts';
import type { BuildingPlan, MapPlan } from './plan.ts';

/**
 * What the shells and the fire have left of each house. The plan says how badly the place was hit (`harm`), and here that is dealt out as it happens in a war: shells fall close together,
 * a fire jumps to the next roof, and three plots further on somebody has lost ten tiles. A house is nearly whole, or a shell has gone through it, or it is burnt out, or it is a heap. Hardly
 * anything lies in between. What the plan has made nearly whole or a ruin on purpose stays so.
 */
export function dealDamage(plan: MapPlan, rng: Rng, written: number): MapPlan {
  if (!plan.harm) return plan;
  const { wrecked, hit } = plan.harm;
  const r = rng.fork('fate');
  const seed = plan.seed + 733;
  const free: { i: number; score: number }[] = [];
  let ruins = 0;
  let houses = 0;
  plan.buildings.forEach((b, i) => {
    if (/lean$/.test(b.id ?? '') || b.kind === 'bunker') return;
    houses++;
    const damage = b.damage ?? 0;
    if (damage >= 0.8 && (i < written || b.kind === 'ruin')) ruins++;
    else if (i >= written || (damage >= 0.42 && !b.alone)) {
      const [x, y] = b.at;
      const near = Math.max(0, ...(plan.shelled ?? []).map((s) => 1 - Math.hypot(s.at[0] - x, s.at[1] - y) / (s.radius * 1.3)));
      free.push({ i, score: damage * 0.55 + near * 0.35 + 0.6 * noise2(x / 24, y / 24, seed) + 0.2 * r.fork(b.id ?? `${i}`).next() });
    }
  });
  free.sort((a, b) => b.score - a.score || a.i - b.i);
  const down = clamp(Math.round(houses * wrecked) - ruins, 0, free.length);
  const holed = clamp(Math.round(houses * hit), 0, free.length - down);
  const buildings = [...plan.buildings];
  free.forEach(({ i }, rank) => {
    const b = buildings[i]!;
    const own = r.fork(`house ${b.id ?? i}`);
    if (rank < down) {
      // Fires run in groups too.
      const burnt = b.walls !== 'concrete' && noise2(b.at[0] / 30, b.at[1] / 30, seed + 1) + own.range(-0.35, 0.35) > -0.18;
      buildings[i] = { ...b, damage: +(burnt ? own.range(0.81, 0.88) : own.range(0.9, 0.97)).toFixed(2), ...(burnt ? { burnt: true } : {}) };
    } else if (rank < down + holed) buildings[i] = { ...b, damage: +own.range(0.44, 0.6).toFixed(2) };
    else {
      const calm = 1 - (rank - down - holed) / Math.max(1, free.length - down - holed);
      buildings[i] = { ...b, damage: +clamp(0.02 + 0.34 * calm ** 1.6 * own.range(0.6, 1.15), 0, 0.4).toFixed(2) };
    }
  });
  // What leans on a house shares its fate.
  const known = new Map(buildings.map((b) => [b.id, b]));
  const after = buildings.map((b): BuildingPlan => {
    const house = /lean$/.test(b.id ?? '') ? known.get(b.id!.slice(0, -4)) : undefined;
    if (!house) return b;
    const d = house.damage ?? 0;
    return { ...b, damage: +(d >= 0.8 ? r.fork(b.id!).range(0.9, 0.97) : d * r.fork(b.id!).range(0.3, 1)).toFixed(2), ...(house.burnt ? { burnt: true } : {}) };
  });
  return { ...plan, buildings: after };
}
