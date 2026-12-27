/**
 * Plays a battle by hand. You give one side its orders, the computer leads the others. Usage:
 *   node maps/tools/hand.ts <map> <seed> <allied|axis> <until minute> <orders.mjs> [--from 7] [--truth]
 * The file has a list of [minute, order] as its default export, in the order of the minutes (orders: `Order` in src/shared/battle.ts):
 *   export default [
 *     [0, { type: 'place', team: 'de3', at: { x: 330, y: 128 } }],
 *     [4.2, { type: 'team', teams: ['de4'], order: 'fast', path: [{ x: 397, y: 149 }, { x: 446, y: 172 }] }],
 *   ];
 * Look at what your side knows, add orders, run it again: the same file gives the same battle. --from hides the messages before that minute, --truth also tells where the others are.
 * A map with all ways walked lies beside the file afterwards.
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ai } from '../../src/ai/index.ts';
import { matchFor } from '../../src/campaign/forces.ts';
import { minutesFor } from '../../src/campaign/index.ts';
import { mapgen } from '../../src/mapgen/index.ts';
import { createRng } from '../../src/shared/index.ts';
import type { Order, Side, TeamView } from '../../src/shared/index.ts';
import { quickSetup, sim } from '../../src/sim/index.ts';
import { Sheet } from '../../tests/ai/picture.ts';

const args = process.argv.slice(2);
const [id = 'hill192', seedText = '1', me = 'allied', until = '5', file = ''] = args as [string, string, Side, string, string];
const from = args.includes('--from') ? Number(args[args.indexOf('--from') + 1]) : 0;
const seed = Number(seedText);
const foe: Side = me === 'axis' ? 'allied' : 'axis';
const map = await mapgen.loadMap(id);
const setup = quickSetup(map, seed, 4);
const match = matchFor(id, createRng(seed));
Object.assign(setup, {
  minutes: minutesFor(map), startHour: match.hour ?? setup.startHour, weather: match.weather ?? setup.weather, attacker: match.attacker, forces: match.forces,
});
// The computer chooses where its teams stand. Without this they would all be lined up at the front edge of their zone.
if (ai.deploy) setup.forces[foe].placement = ai.deploy(foe, setup, setup.forces[foe].teams, sim.templates, createRng(seed * 100 + (foe === 'allied' ? 0 : 1)));
const battle = sim.createBattle(setup);
const officer = ai.createCommander(foe, setup, createRng(seed * 10 + (foe === 'allied' ? 0 : 1)));
const orders = ((await import(pathToFileURL(resolve(file)).href)) as { default: [number, Order][] }).default;
const sheet = new Sheet(map);
const standing = (t: TeamView): number => t.soldiers.filter((s) => s.health === 'fit' || s.health === 'wounded').length;
const spot = (p: { x: number; y: number }): string => `${Math.round(p.x)},${Math.round(p.y)}`;
const say = (minute: number, words: string): void => { if (minute >= from) console.log(`${minute.toFixed(1).padStart(5)} ${words}`); };
const hit: string[] = [];
let next = 0;
while (!battle.result() && battle.tick < Number(until) * 600) {
  const now = battle.tick / 600;
  while (next < orders.length && orders[next]![0] <= now) {
    const order = orders[next++]![1];
    const reply = battle.order(me, order);
    const what = order.type === 'team' ? `${order.teams.join(' ')} ${order.order}` : order.type === 'place' ? `place ${order.team}` : order.type;
    if (!reply.ok) console.log(`${now.toFixed(1).padStart(5)} REFUSED ${what}: ${reply.reason}`);
    else if (reply.warnings.length) say(now, `warning, ${what}: ${reply.warnings.join('; ')}`);
  }
  if (battle.tick % 10 === 0) for (const o of officer.think(battle.view(foe))) battle.order(foe, o);
  if (battle.tick % 20 === 0) sheet.take(battle);
  battle.step();
  for (const e of battle.events(me)) {
    const minute = e.tick / 600;
    if (e.type === 'shout' && e.side === me && e.importance >= 2 && !e.quiet) say(minute, `${e.team}: ${e.text}`);
    if (e.type === 'casualty' && e.side === me) hit.push(`${e.team} ${minute.toFixed(1)}`);
    if (e.type === 'placeTaken') say(minute, `${e.place} is taken by ${e.by}`);
    if (e.type === 'vehicleHit') say(minute, `${e.vehicle}: ${e.result}`);
  }
}
const view = battle.view(me);
const end = battle.result();
console.log(`--- ${(battle.tick / 600).toFixed(1)} min, morale ${view.ownMorale.toFixed(2)}, the enemy is ${view.enemyMood}. ${end ? `${end.summary} Won by: ${end.winner}` : 'Still going on'}`);
for (const t of view.own) {
  console.log(`${t.id.padEnd(6)} ${t.template.padEnd(14)} ${spot(t.at).padEnd(8)} men ${standing(t)}/${t.soldiers.length} ammo ${t.ammo.toFixed(1)} ${t.order.padEnd(8)} ${t.status.text}`);
}
console.log(`Known of them: ${view.contacts.map((c) => `${c.guess} at ${spot(c.at)} (${c.level})`).join('; ') || 'nothing'}`);
console.log(`Places: ${view.places.map((p) => `${p.id} ${p.holder}`).join(', ')}. Hit so far: ${hit.join(', ') || 'nobody'}`);
if (args.includes('--truth')) console.log(`In truth: ${battle.view(foe).own.map((t) => `${t.template} at ${spot(t.at)} ${standing(t)}/${t.soldiers.length}`).join('; ')}`);
await sheet.save(resolve(file).replace(/\.m?js$/, '.png'), `${id}, seed ${seed}, by hand, ${(battle.tick / 600).toFixed(1)} min`);
