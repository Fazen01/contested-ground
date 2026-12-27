import type { SoldierRecord } from '../../shared/index.ts';
import { characterOf } from '../../sim/index.ts';

const leads = (s: SoldierRecord): boolean => s.role === 'leader' || s.role === 'vehicleCommander';
/** What kind of leader somebody is, when it is worth a word. It decides how his team behaves under fire. */
export function leaderKind(s: SoldierRecord | undefined): { word: 'bold' | 'careful'; says: string } | null {
  if (!s || !leads(s)) return null;
  const kind = characterOf(s);
  return kind === 'bold' ? { word: kind, says: 'Goes on when others lie down, and it costs men.' } : kind === 'careful' ? { word: kind, says: 'Brings his men back, but does not hurry.' } : null;
}

/** What his sergeant would write about a man. Whole sentences, for the notebook hand. */
export function character(s: SoldierRecord): string {
  const trait = (v: number, low: string, mid: string, high: string) => (v < 0.4 ? low : v > 0.66 ? high : mid);
  const kind = leaderKind(s);
  // Of a leader one wants to know first how he leads. What is ordinary about him can stay out then.
  const plain = kind ? '' : null;
  return [
    kind?.says,
    trait(s.traits.nerve, 'Easily shaken.', plain ?? 'Keeps his head most of the time.', 'Does not scare easily.'),
    trait(s.traits.aim, 'A poor shot.', plain ?? 'Shoots well enough.', 'An excellent shot.'),
    trait(s.traits.fitness, 'Tires quickly.', plain ?? 'Fit.', 'Can run all day.'),
    leads(s) ? trait(s.traits.leadership, 'Not yet used to giving orders.', 'His men follow him.', 'His men would follow him anywhere.') : trait(s.traits.initiative, 'Waits to be told.', '', 'Acts without being told.'),
  ].filter(Boolean).join(' ');
}
