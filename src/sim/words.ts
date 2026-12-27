import type { Side, Vec2 } from '../shared/index.ts';
import { dist, headingTo } from '../shared/index.ts';
import { likelySpot } from './see.ts';
import type { Known, State, Team } from './state.ts';

/** How men say what they know. A report that names the gun and the direction is worth more than "under fire". */

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = (heading: number): string => WAYS[((Math.round(heading / (Math.PI / 4)) % 8) + 8) % 8]!;

const NAMES: Record<Known['guess'], string> = { machineGun: 'a machine gun', tank: 'a tank', vehicle: 'a vehicle', gun: 'a gun', infantry: 'riflemen', mortar: 'a mortar', unknown: 'somebody' };
const WEIGHT: Record<Known['guess'], number> = { machineGun: 3, tank: 4, gun: 4, vehicle: 2, infantry: 1, unknown: 0.8, mortar: 0 };

/** Who keeps this team down, as far as the men can tell: "a machine gun in the house to the north", "shells", "fire from the west". */
export function whoFires(b: State, t: Team): string {
  if (t.shelled.length && b.tick - t.shelled[t.shelled.length - 1]! < 40) return 'shells';
  let best: Known | null = null;
  let top = 0;
  for (const k of b.known[t.side]) {
    if (k.lastSign < 0 || k.unc > 25 || b.tick - k.lastFire > 120) continue;
    const d = dist(k, t.centre);
    const from = t.fireFrom ? Math.cos(headingTo(t.centre, k) - headingTo(t.centre, t.fireFrom)) : 1;
    const v = from < 0.7 || d > 450 ? 0 : (WEIGHT[k.guess] * from) / (d + 60);
    if (v > top) {
      top = v;
      best = k;
    }
  }
  if (!best) return t.fireFrom && b.tick - t.lastFire < 150 ? `fire from the ${compass(headingTo(t.centre, t.fireFrom as Vec2))}` : 'somebody we cannot see';
  const way = compass(headingTo(t.centre, best));
  return `${NAMES[best.guess]} ${likelySpot(b, best, t.centre).house >= 0 ? 'in the house ' : ''}to the ${way}`;
}

export const big = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "The church" in the middle of a sentence. */
export const inText = (place: string): string => place.replace(/^The /, 'the ');

/** "rifle team", but "BAR team", "Sherman tank" and "Panzer IV" keep their capitals. */
export const lower = (name: string): string => (/^[A-Z][a-z]+( |$)/.test(name) && !/^(Sherman|Stuart|Panther|Panzer|Panzerschreck|Tiger)/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);

/** "American", "Soviet" or "German", whoever fights on that side today. */
export const nationOf = (b: State, side: Side): string => ({ us: 'American', su: 'Soviet', de: 'German' })[b.teams.find((t) => t.side === side)?.tpl.nation ?? (side === 'allied' ? 'us' : 'de')];
