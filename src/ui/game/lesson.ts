import { mapgen } from '../../mapgen/index.ts';
import { raise } from './forces.ts';
import type { BattlePlan } from './run.ts';

/**
 * The first battle: two teams, one hedge, and five Germans who stay where they are. What it teaches must also work, so it was tried
 * with eight seeds each: going around wins 8 of 8 in 4 to 6 minutes, staying at the first hedge 8 of 8 but often much slower, running
 * straight across the field only 5 of 8. The Germans must not stand behind a gate: the gates of both hedges are in line, and then they
 * are seen in the first second. Try again when the battle rules change.
 */
export async function lessonPlan(): Promise<BattlePlan> {
  const map = await mapgen.loadMap('testfield');
  const [bar, rifles] = raise(['usBar', 'usRifle'], 'o', 44) as [ReturnType<typeof raise>[number], ReturnType<typeof raise>[number]];
  const [foe] = raise(['deRifle'], 'e', 9) as [ReturnType<typeof raise>[number]];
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
