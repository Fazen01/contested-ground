import type { SoldierRecord } from '../../shared/index.ts';

/** What his sergeant would write about a man. Whole sentences, for the notebook hand. */
export function character(s: SoldierRecord): string {
  const trait = (v: number, low: string, mid: string, high: string) => (v < 0.4 ? low : v > 0.66 ? high : mid);
  const leads = s.role === 'leader' || s.role === 'vehicleCommander';
  return [
    trait(s.traits.nerve, 'Easily shaken.', 'Keeps his head most of the time.', 'Does not scare easily.'),
    trait(s.traits.aim, 'A poor shot.', 'Shoots well enough.', 'An excellent shot.'),
    trait(s.traits.fitness, 'Tires quickly.', 'Fit.', 'Can run all day.'),
    leads ? trait(s.traits.leadership, 'Not yet used to giving orders.', 'His men follow him.', 'His men would follow him anywhere.') : trait(s.traits.initiative, 'Waits to be told.', '', 'Acts without being told.'),
  ].filter(Boolean).join(' ');
}
