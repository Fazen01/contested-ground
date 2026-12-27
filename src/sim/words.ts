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
  if (b.tick - t.lastBurst < 40) return 'shells';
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
  // One rifle, and nobody to be seen behind it. Every soldier had the same word for that.
  if (best.guess === 'infantry' && best.level !== 'seen' && best.level !== 'identified' && best.unc < 30) {
    const rifles = best.team.men.filter((m) => b.tick - m.lastShot < 400);
    if (rifles.length === 1 && (rifles[0]!.weapon.kind === 'sniper' || rifles[0]!.weapon.kind === 'rifle')) return `a sniper to the ${way}`;
  }
  return `${NAMES[best.guess]} ${likelySpot(b, best, t.centre).house >= 0 ? 'in the house ' : ''}to the ${way}`;
}

/** Why they lie there, and what would help. Against shells neither smoke nor covering fire does. */
export function pinnedBy(b: State, t: Team, haveSmoke: boolean): string {
  const who = whoFires(b, t);
  return `Pinned down by ${who}! ${who === 'shells' ? 'Somebody over there can see us' : haveSmoke ? 'Need covering fire' : 'Need smoke or covering fire'}`;
}

/** As the men call it: "the BAR", "the MG 42". */
export const gunName = (name: string): string => name.replace(/ (on (bi|tri)pod|M1918A2)$/, '');

export const big = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** "The church" in the middle of a sentence. */
export const inText = (place: string): string => place.replace(/^The /, 'the ');

/** "rifle team", but "BAR team", "Sherman tank" and "Panzer IV" keep their capitals. */
export const lower = (name: string): string => (/^[A-Z][a-z]+([ -]|$)/.test(name) && !/^(Sherman|Stuart|Panther|Panzer|Panzerschreck|Tiger)/.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);

/** "American", "Soviet" or "German", whoever fights on that side today. */
export const nationOf = (b: State, side: Side): string => ({ us: 'American', su: 'Soviet', de: 'German' })[b.teams.find((t) => t.side === side)?.tpl.nation ?? (side === 'allied' ? 'us' : 'de')];

/**
 * The same news in other words, so that a long battle does not sound like a machine. Each of them must still fit the voice that goes with the first
 * (src/audio/lines.ts, tests/sim/words.test.ts).
 */
const OTHERWISE: [RegExp, string[]][] = [
  [/^(.+) is hit\. (.+) takes over$/, ['$1 is hit. $2 has the team now', '$1 is hit. We listen to $2 now']],
  [/^Shells! Taking cover$/, ['Incoming! Taking cover', 'Shells, right on top of us! Taking cover']],
  [/^Nothing (?:moves|stirs) there any more\. Holding fire$/, ['It is quiet over there now. Holding fire', 'We must have got them, or they have gone. Holding fire']],
  [/^We are back in position$/, ['Back in position', 'Everybody who can walk is back in position']],
  [/^Ambush! Open fire$/, ['Now! Open fire', 'Let them have it! Open fire']],
  [/^A machine gun (.+)! Taking cover$/, ['A machine gun opens up $1! Taking cover', 'A machine gun $1, right at us! Taking cover']],
  [/^A tank (to the .+)! Taking cover$/, ['A tank $1, and it has seen us! Taking cover', 'A tank $1! It is firing at us! Taking cover']],
  [/^Riflemen to the (.+)! Taking cover$/, ['Rifle fire from the $1! Taking cover', 'They are shooting at us from the $1! Taking cover']],
  [/^Riflemen in the house (.+)! Taking cover$/, ['They are shooting out of the house $1! Taking cover']],
  [/^We take our wounded man along$/, ['He is not staying here. We take him along', 'Careful with him. He comes along']],
  [/^Firing blind\. Nobody sees where they land$/, ['Firing blind. Somebody has to tell us where they land']],
  [/^On target\. Firing for effect$/, ['That is the spot. Firing for effect', 'Right on it. Firing for effect']],
  [/^That is our own fire! It goes right past our ears$/, ['Careful back there! That is our own fire', 'That is our own fire! Aim higher, or stop']],
  [/^They have the range! Somebody must be watching us\. Out of here$/, ['The next ones will hit us. Somebody must be watching us. Out of here', 'They see every step we make. Out of here']],
  [/^They have the range! Out of here$/, ['The next ones will hit us. Out of here', 'We cannot stay in this. Out of here']],
  [/^Going in!$/, ['Everybody up! We go in', 'Come on! Going in!']],
  [/^Only (\d+) of us left\. We are getting out of here$/, ['We are down to $1 men. We are getting out of here']],
  [/^("\S+") Somebody (to the .+) calls for help\. We have hit one$/, ['$1 Somebody cries out $2. We have hit one']],
  [/^Found more ammunition$/, ['Found more ammunition on those who do not need it']],
];

/** Which of these matters a sentence is about, or -1 when there is only one way to say it. */
export const matterOf = (text: string): number => OTHERWISE.findIndex(([re]) => re.test(text));
/** Turn 0 is the plain way. */
export function otherWords(text: string, matter: number, turn: number): string {
  const [re, ways] = OTHERWISE[matter]!;
  const i = turn % (ways.length + 1);
  return i === 0 ? text : text.replace(re, ways[i - 1]!);
}
