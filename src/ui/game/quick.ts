import type { Side, TeamRecord, Weather } from '../../shared/index.ts';
import { minutesFor } from '../../campaign/index.ts';
import { mapgen } from '../../mapgen/index.ts';
import { pointsFor, raise, suggestForce, supportFor } from './forces.ts';
import { enemyText, placeText } from './places.ts';
import type { BattlePlan } from './run.ts';
import { other } from './words.ts';

/** What the player chose for a quick battle. Small and plain, so that it can be kept and repeated. */
export interface QuickChoice { map: string; player: Side; attack: boolean; hour: number; weather: Weather; points: number; style: string; seed: number;
  /** What the enemy has compared with a fair fight. */
  odds: number }

const KEY = 'contested-ground.quick2';
export function lastChoice(): QuickChoice {
  const ids = mapgen.mapIds();
  const base: QuickChoice = { map: ids.find((i) => i !== 'testfield') ?? ids[0]!, player: 'allied', attack: true, hour: 6.25, weather: 'clear', points: 200, style: '', seed: 0, odds: 1 };
  try {
    const c = { ...base, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<QuickChoice>) };
    return ids.includes(c.map) ? c : { ...c, map: base.map };
  } catch {
    return base;
  }
}
export function keepChoice(c: QuickChoice): void {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* Not important. */ }
}

/** `against`: who stands on the other side. Left out = what officers would send there. */
export async function quickPlan(c: QuickChoice, teams: TeamRecord[], against?: TeamRecord[]): Promise<BattlePlan> {
  const map = await mapgen.loadMap(c.map);
  const text = placeText(c.map, map.name);
  const foe = other(c.player);
  const attacker = c.attack ? c.player : foe;
  const enemy = against ?? raise(suggestForce(c.map, foe, !c.attack, Math.round(pointsFor(c.map, c.points, !c.attack) * (c.odds ?? 1))), 'e', c.seed + 77);
  const force = (side: Side, t: TeamRecord[]) => ({ teams: t, reserves: [], support: supportFor(c.map, side, attacker === side, c.points), morale: 0.8, digIn: attacker === side ? 0 : 0.5 });
  return {
    title: text.title, player: c.player, style: c.style || undefined,
    setup: {
      seed: c.seed, map, startHour: c.hour, weather: c.weather, minutes: minutesFor(map), attacker,
      forces: { allied: force('allied', c.player === 'allied' ? teams : enemy), axis: force('axis', c.player === 'axis' ? teams : enemy) },
    },
    briefing: { ground: text.ground, goal: (c.attack ? text.attack : text.defend)[c.player], enemy: enemyText(text, c.player, c.attack) },
  };
}
