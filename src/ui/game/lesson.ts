import { mapgen } from '../../mapgen/index.ts';
import { raise } from './forces.ts';
import type { BattlePlan } from './run.ts';

/**
 * The first battle: two teams, one hedge, and a German squad that stays where it is. Tried with five seeds each:
 * going around wins 4 of 5 times in 4 to 7 minutes, sitting at the first hedge wins too, but takes longer.
 */
export async function lessonPlan(): Promise<BattlePlan> {
  const map = await mapgen.loadMap('testfield');
  const [bar, rifles] = raise(['usBar', 'usRifle'], 'o', 44) as [ReturnType<typeof raise>[number], ReturnType<typeof raise>[number]];
  const [foe] = raise(['deGrenadier'], 'e', 9) as [ReturnType<typeof raise>[number]];
  return {
    title: 'The first hedge', player: 'allied', lesson: true, platoons: { [bar.id]: 0, [rifles.id]: 0 },
    setup: {
      seed: 11, map, startHour: 7, weather: 'clear', minutes: 25, attacker: 'allied',
      forces: {
        allied: { teams: [bar, rifles], reserves: [], support: [], morale: 0.95, placement: { [bar.id]: { at: { x: 48, y: 30 }, facing: 0 }, [rifles.id]: { at: { x: 72, y: 26 }, facing: 0 } } },
        axis: { teams: [foe], reserves: [], support: [], morale: 0.9, digIn: 0.6, placement: { [foe.id]: { at: { x: 40, y: 134 }, facing: Math.PI } } },
      },
    },
    briefing: { ground: '', goal: '', enemy: '' },
    firstOrders: [{ side: 'axis', order: { type: 'team', teams: [foe.id], order: 'ambush', facing: Math.PI, openFireAt: 78 } }],
  };
}
