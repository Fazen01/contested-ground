import { mapgen } from '../../mapgen/index.ts';
import { raise } from './forces.ts';
import type { BattlePlan } from './run.ts';

/**
 * The first battle: two teams, one hedge, and four Germans who stay where they are. Whoever does what the notes say must succeed, so it was tried with 60 seeds (27 December): fire and going around wins 60 of 60 in
 * about 4 minutes with 2 men hit, fire and then straight across the field 23 of 30 with 3.3. With five Germans the right way failed in one of five, because covering fire presses men down less surely than it did at first.
 * The Germans must not stand behind a gate: the gates of both hedges are in line, and then they are seen in the first second. Try again when the battle rules change.
 */
export async function lessonPlan(): Promise<BattlePlan> {
  const map = await mapgen.loadMap('testfield');
  const [bar, rifles] = raise(['usBar', 'usRifle'], 'o', 44) as [ReturnType<typeof raise>[number], ReturnType<typeof raise>[number]];
  const [foe] = raise(['deRifle'], 'e', 9) as [ReturnType<typeof raise>[number]];
  foe.soldiers.length = 4;
  return {
    title: 'The first hedge', player: 'allied', lesson: true, platoons: { [bar.id]: 0, [rifles.id]: 0 },
    setup: {
      seed: 11, map, startHour: 7, weather: 'clear', minutes: 25, attacker: 'allied',
      forces: {
        allied: { teams: [bar, rifles], reserves: [], support: [], morale: 0.95, placement: { [bar.id]: { at: { x: 48, y: 30 }, facing: 0 }, [rifles.id]: { at: { x: 72, y: 26 }, facing: 0 } } },
        axis: { teams: [foe], reserves: [], support: [], morale: 1, digIn: 0.9, placement: { [foe.id]: { at: { x: 70, y: 134 }, facing: Math.PI } } },
      },
    },
    briefing: { ground: '', goal: '', enemy: '' },
    firstOrders: [{ side: 'axis', order: { type: 'team', teams: [foe.id], order: 'ambush', facing: Math.PI, openFireAt: 78 } }],
  };
}
